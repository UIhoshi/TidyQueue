const test = require('node:test');
const assert = require('node:assert/strict');
const { GoogleSearchAdapter, extractGoogleSearchConversations, isVisible: isGoogleVisible } = require('../src/content/google-search-adapter.js');
const { GmailAdapter, extractGmailConversations, parseGmailRelativeAgeDays } = require('../src/content/gmail-adapter.js');

test('GoogleSearch extracts only unique titled button[data-thread-id] items and ignores normal search results', () => {
  const mkThread = (id, title) => ({
    getAttribute: (name) => (name === 'data-thread-id' ? id : null),
    querySelector: (sel) => (sel === '.Se0jFd' ? { innerText: title, textContent: title } : null),
    innerText: `${title} fallback`,
    textContent: `${title} fallback`
  });
  const buttons = [
    mkThread('A74ua9nHO8HM1e8P0uvxsQ4', 'Bilibili Japan 求人'),
    mkThread('A74ua9nHO8HM1e8P0uvxsQ4', 'Bilibili Japan 求人'),
    mkThread('B88thread2', 'Google Pixel 11'),
    mkThread('C99empty', '   ')
  ];
  const fakeDoc = {
    location: { href: 'https://www.google.com/search?q=12345' },
    querySelectorAll: (sel) => (sel === 'button[data-thread-id]' ? buttons : [])
  };
  assert.deepEqual(extractGoogleSearchConversations(fakeDoc).map(({ id, title }) => ({ id, title })), [
    { id: 'A74ua9nHO8HM1e8P0uvxsQ4', title: 'Bilibili Japan 求人' },
    { id: 'B88thread2', title: 'Google Pixel 11' }
  ]);
});

test('GoogleSearch finds single-row MW5ipb more button, Japanese menu action, and YEPqWe confirmation while excluding cancel', async () => {
  let deleted = false;
  let menuOpen = false;
  let confirmOpen = false;

  const moreBtn = {
    hidden: false,
    getAttribute: () => null,
    closest: (sel) => (sel === '.MW5ipb' ? {} : null),
    click: () => { menuOpen = true; }
  };
  const threadBtn = {
    getAttribute: (name) => (name === 'data-thread-id' ? 't-1' : null),
    querySelector: (sel) => (sel === '.Se0jFd' ? { innerText: 'Bilibili Japan 求人', textContent: 'Bilibili Japan 求人' } : null),
    contains: () => false,
    parentElement: null
  };
  const rowContainer = {
    parentElement: null,
    querySelectorAll: (sel) => (sel === 'button[data-thread-id]' ? [threadBtn] : [threadBtn, moreBtn])
  };
  const listContainer = {
    parentElement: null,
    querySelectorAll: (sel) => (sel === 'button[data-thread-id]' ? [threadBtn, {}] : [])
  };
  rowContainer.parentElement = listContainer;
  threadBtn.parentElement = rowContainer;

  const deleteMenuItem = {
    hidden: false,
    textContent: '削除',
    getAttribute: () => null,
    closest: () => null,
    click: () => { menuOpen = false; confirmOpen = true; }
  };
  const cancelConfirmBtn = {
    hidden: false,
    textContent: 'キャンセル',
    getAttribute: () => null
  };
  const deleteConfirmBtn = {
    hidden: false,
    textContent: '削除',
    getAttribute: () => null,
    click: () => { confirmOpen = false; deleted = true; }
  };
  const menuRoot = {
    hidden: false,
    getAttribute: () => null,
    querySelectorAll: () => (menuOpen ? [deleteMenuItem] : [])
  };
  const confirmDialog = {
    hidden: false,
    getAttribute: () => null,
    querySelectorAll: () => (confirmOpen ? [cancelConfirmBtn, deleteConfirmBtn] : [])
  };

  const fakeDoc = {
    location: { href: 'https://www.google.com/search?q=12345' },
    querySelectorAll: (sel) => {
      if (sel === 'button[data-thread-id]') return deleted ? [] : [threadBtn];
      if (sel.includes('[role="menu"]')) return menuOpen ? [menuRoot] : [];
      if (sel.includes('.YEPqWe')) return confirmOpen ? [confirmDialog] : [];
      return [];
    }
  };
  const adapter = new GoogleSearchAdapter(fakeDoc, {});
  assert.equal(adapter.findActionContainer(threadBtn), rowContainer);
  const result = await adapter.deleteConversation({ id: 't-1', title: 'Bilibili Japan 求人' });
  assert.deepEqual(result, { sidebarUpdated: true });
  assert.equal(deleted, true);
});

test('GoogleSearch isVisible rejects ancestor-hidden or zero-rect nodes and retries settled confirmation', async () => {
  const hiddenAncestor = { hidden: false, getAttribute: (k) => (k === 'aria-hidden' ? 'true' : null), parentElement: null };
  const childOfHidden = { hidden: false, getAttribute: () => null, parentElement: hiddenAncestor };
  const zeroRectNode = { hidden: false, getAttribute: () => null, getBoundingClientRect: () => ({ width: 0, height: 0 }) };
  assert.equal(isGoogleVisible(childOfHidden), false);
  assert.equal(isGoogleVisible(zeroRectNode), false);

  let confirmClicks = 0;
  let confirmOpen = true;
  let deleted = false;
  const confirmBtn = {
    hidden: false,
    textContent: '削除',
    getAttribute: () => null,
    focus: () => { hoveredRow = true; },
    querySelector: () => ({ click: () => {} }),
    click: () => {
      confirmClicks += 1;
      if (confirmClicks >= 2) { confirmOpen = false; deleted = true; }
    }
  };
  const moreBtn = { hidden: false, getAttribute: () => null, closest: () => ({}), click: () => {} };
  const threadBtn = {
    getAttribute: (k) => (k === 'data-thread-id' ? 't-retry' : null),
    querySelector: () => ({ innerText: 'Retry thread', textContent: 'Retry thread' }),
    contains: () => false,
    parentElement: null
  };
  const rowContainer = { parentElement: null, querySelectorAll: (s) => (s === 'button[data-thread-id]' ? [threadBtn] : [threadBtn, moreBtn]) };
  threadBtn.parentElement = rowContainer;
  const deleteMenuItem = { hidden: false, textContent: '削除', getAttribute: () => null, closest: () => null, click: () => {} };
  const menuRoot = { hidden: false, getAttribute: () => null, querySelectorAll: () => [deleteMenuItem] };
  const dialog = { hidden: false, getAttribute: () => null, querySelectorAll: () => [confirmBtn] };
  const fakeDoc = {
    querySelectorAll: (sel) => {
      if (sel === 'button[data-thread-id]') return deleted ? [] : [threadBtn];
      if (sel.includes('[role="menu"]')) return [menuRoot];
      if (sel.includes('.YEPqWe')) return confirmOpen ? [dialog] : [];
      return [];
    }
  };
  const adapter = new GoogleSearchAdapter(fakeDoc, {});
  const res = await adapter.deleteConversation({ id: 't-retry', title: 'Retry thread' });
  assert.deepEqual(res, { sidebarUpdated: true });
  assert.ok(confirmClicks >= 2);
});

test('Gmail extracts only Recents li[role="menuitem"] rows with title+date, ignoring Gems, Settings, and menu items', () => {
  const mkRow = (title, dateText) => ({
    querySelector: (sel) => {
      if (sel === '[jsname="K4r5Ff"]' && title != null) return { innerText: title, textContent: title };
      if (sel === '[jsname="uyy0gb"]' && dateText != null) return { innerText: dateText, textContent: dateText };
      return null;
    }
  });
  const rows = [
    mkRow('右边的，你觉得用什么标题好一些', 'Yesterday'),
    mkRow('帮我把这封邮件键入日程', 'Dec 21, 2026'),
    mkRow('Settings', null),
    mkRow('Delete', null)
  ];
  const fakeDoc = {
    location: { href: 'https://mail.google.com/mail/u/0/#inbox' },
    querySelectorAll: (sel) => (sel === 'li[role="menuitem"]' ? rows : [])
  };
  const now = Date.parse('2026-12-26T00:00:00Z');
  const items = extractGmailConversations(fakeDoc, now);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, '右边的，你觉得用什么标题好一些');
  assert.equal(items[0].ageDays, 1);
  assert.equal(items[1].title, '帮我把这封邮件键入日程');
  assert.equal(items[1].ageDays, 5);
  assert.equal(parseGmailRelativeAgeDays('Today', now), 0);
  assert.equal(parseGmailRelativeAgeDays('2026年12月20日', now), 6);
  assert.equal(parseGmailRelativeAgeDays('not-a-date', now), null);
});

test('Gmail locates CSS-hover-hidden .Acm1Ee More options button inside single-row span wrapper without leaking to ul', async () => {
  let deleted = false;
  let menuOpen = false;
  const moreBtn = {
    hidden: false,
    disabled: false,
    textContent: '',
    getBoundingClientRect: () => ({ width: 0, height: 0 }),
    getAttribute: (name) => (name === 'aria-label' ? 'More options' : null),
    closest: (sel) => (sel === '.Acm1Ee' ? {} : null),
    focus: () => { hoveredRow = true; },
    click: () => { menuOpen = true; }
  };
  const row = {
    parentElement: null,
    focus: () => { hoveredRow = true; },
    querySelector: (sel) => {
      if (sel === '[jsname="K4r5Ff"]') return { innerText: 'Recents item', textContent: 'Recents item' };
      if (sel === '[jsname="uyy0gb"]') return { innerText: 'Yesterday', textContent: 'Yesterday' };
      return null;
    },
    querySelectorAll: () => []
  };
  const rowSpan = {
    parentElement: null,
    querySelectorAll: (sel) => {
      if (sel === 'li[role="menuitem"]') return [row];
      if (sel.includes('button')) return [moreBtn];
      return [];
    }
  };
  const otherRow = {
    querySelector: (sel) => {
      if (sel === '[jsname="K4r5Ff"]') return { innerText: 'Other item', textContent: 'Other item' };
      if (sel === '[jsname="uyy0gb"]') return { innerText: 'Today', textContent: 'Today' };
      return null;
    }
  };
  const ulList = {
    hidden: false,
    parentElement: null,
    getAttribute: () => null,
    querySelectorAll: (sel) => (sel === 'li[role="menuitem"]' ? [row, otherRow] : [])
  };
  row.parentElement = rowSpan;
  rowSpan.parentElement = ulList;

  const deleteMenuItem = {
    hidden: false,
    textContent: 'Delete',
    getAttribute: () => null,
    focus: () => { hoveredRow = true; },
    click: () => { menuOpen = false; deleted = true; }
  };
  const popupMenu = {
    hidden: false,
    getAttribute: () => null,
    querySelectorAll: (sel) => (sel === 'li[role="menuitem"]' ? [] : menuOpen ? [deleteMenuItem] : [])
  };
  const fakeDoc = {
    location: { href: 'https://mail.google.com/mail/u/0/#inbox' },
    querySelectorAll: (sel) => {
      if (sel === 'li[role="menuitem"]') return deleted ? [otherRow] : [row, otherRow];
      if (sel.includes('[role="menu"]')) return menuOpen ? [ulList, popupMenu] : [ulList];
      if (sel.includes('[role="dialog"]')) return [];
      return [];
    }
  };
  const adapter = new GmailAdapter(fakeDoc, {});
  assert.equal(adapter.findActionContainer(row), rowSpan);
  const res = await adapter.deleteConversation(adapter.list()[0]);
  assert.equal(res.sidebarUpdated, true);
  assert.equal(deleted, true);
});

test('Gmail locates shared ORDJMe/nfZaS More options button only when vertically aligned with target row', async () => {
  let deleted = false;
  let menuOpen = false;
  let hoveredRow = false;

  const sharedBtn = {
    hidden: false,
    disabled: false,
    textContent: '',
    getAttribute: (name) => (name === 'aria-label' ? 'More options' : null),
    closest: (sel) => (sel.includes('.Acm1Ee') ? {} : null),
    getBoundingClientRect: () => (hoveredRow ? { top: 200, left: 320, width: 32, height: 48 } : { top: 60, left: 320, width: 32, height: 48 }),
    focus: () => { hoveredRow = true; },
    click: () => { menuOpen = true; }
  };
  const targetRow = {
    parentElement: null,
    focus: () => { hoveredRow = true; },
    scrollIntoView: () => {},
    getBoundingClientRect: () => ({ top: 196, left: 20, width: 300, height: 56 }),
    dispatchEvent: (ev) => { if (ev?.type === 'pointerenter' || ev?.type === 'pointerover' || ev?.type === 'mouseenter' || ev?.type === 'mouseover') hoveredRow = true; },
    closest: (sel) => (sel.includes('.ORDJMe') ? panelRoot : null),
    querySelector: (sel) => {
      if (sel === '[jsname="K4r5Ff"]') return { innerText: 'Target Gmail chat', textContent: 'Target Gmail chat' };
      if (sel === '[jsname="uyy0gb"]') return { innerText: 'Dec 7, 2026', textContent: 'Dec 7, 2026' };
      return null;
    },
    querySelectorAll: () => []
  };
  const otherRow = {
    getBoundingClientRect: () => ({ top: 56, left: 20, width: 300, height: 56 }),
    querySelector: (sel) => {
      if (sel === '[jsname="K4r5Ff"]') return { innerText: 'First Gmail chat', textContent: 'First Gmail chat' };
      if (sel === '[jsname="uyy0gb"]') return { innerText: 'Yesterday', textContent: 'Yesterday' };
      return null;
    }
  };
  const ulList = {
    hidden: false,
    parentElement: null,
    getAttribute: () => null,
    querySelectorAll: (sel) => (sel === 'li[role="menuitem"]' ? [otherRow, targetRow] : [])
  };
  const panelRoot = {
    hidden: false,
    querySelectorAll: (sel) => (sel.includes('mQTMM') ? [sharedBtn] : [])
  };
  targetRow.parentElement = ulList;
  ulList.parentElement = panelRoot;

  const deleteMenuItem = {
    hidden: false,
    textContent: 'Delete',
    getAttribute: () => null,
    focus: () => { hoveredRow = true; },
    click: () => { menuOpen = false; deleted = true; }
  };
  const li8boMenu = {
    hidden: false,
    getAttribute: () => null,
    querySelectorAll: (sel) => (sel === 'li[role="menuitem"]' ? [] : menuOpen ? [deleteMenuItem] : [])
  };
  const fakeDoc = {
    location: { href: 'https://mail.google.com/mail/u/0/#inbox' },
    querySelectorAll: (sel) => {
      if (sel === 'li[role="menuitem"]') return deleted ? [otherRow] : [otherRow, targetRow];
      if (sel.includes('[role="menu"]')) return menuOpen ? [ulList, li8boMenu] : [ulList];
      if (sel.includes('[role="dialog"]')) return [];
      return [];
    }
  };

  const adapter = new GmailAdapter(fakeDoc, {});
  // Misaligned before hover: must return null to avoid clicking wrong row's button
  assert.equal(adapter.findRowActionButton(targetRow), null);
  // After hover aligns shared button to targetRow Y-band, deletion succeeds
  const res = await adapter.deleteConversation(adapter.list()[1]);
  assert.equal(res.sidebarUpdated, true);
  assert.equal(deleted, true);
});
