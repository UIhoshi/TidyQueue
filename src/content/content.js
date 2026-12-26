(function () {
  if (window.top !== window || window.__quickdelApp) return;

  const { t } = globalThis.quickdelI18n;
  const adapter = globalThis.createProviderAdapter();
  const state = {
    open: false,
    scanning: false,
    mode: 'visual',
    density: 3,
    theme: 'auto',
    query: '',
    age: 'all',
    items: [],
    selected: new Set(),
    selectionAnchorId: null,
    focusSearchOnOpen: false
  };
  const systemColorScheme = window.matchMedia('(prefers-color-scheme: dark)');
  let fabDrag = null;
  let suppressFabClick = false;
  let rootHost;
  let shadow;
  let queue;
  let queueSafetyGuard;
  let pendingQueueSnapshot;
  let queueRenderFrame = 0;
  let queueEpoch = 0;
  let lastListSignature = '';
  let activeScanPromise = null;
  let outsideGuardTimer = 0;

  const ICONS = {
    brand: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 14 8 8 14 2 8Z"/><path d="M8 5.2 10.8 8 8 10.8 5.2 8Z"/></svg>',
    chevronUp: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10 8 6l4 4"/></svg>',
    close: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
    refresh: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.4-3.67"/><path d="M13.5 2.5v2.75h-2.75"/></svg>',
    visual: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>',
    list: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 4h10M3 8h10M3 12h10"/></svg>',
    search: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/></svg>',
    warning: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 14.2 13H1.8Z"/><path d="M8 6.4v3.2"/><circle cx="8" cy="11.4" r=".4" fill="currentColor"/></svg>',
    check: '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.2 8.4 6.5 11.7 12.8 4.8"/></svg>',
    arrowRight: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9.5 4.5 13 8l-3.5 3.5"/></svg>'
  };

  function detectProviderName() {
    const host = window.location?.hostname || '';
    if (host === 'chatgpt.com' || host === 'chat.openai.com') return 'ChatGPT';
    if (host === 'gemini.google.com') return 'Gemini';
    if (host === 'copilot.com' || host === 'copilot.microsoft.com') return 'Copilot';
    if (host === 'perplexity.ai' || host === 'www.perplexity.ai') return 'Perplexity';
    if (host === 'kimi.ai' || host === 'www.kimi.ai') return 'Kimi';
    if (host === 'www.google.com' || host === 'www.google.co.jp') return 'Google Search';
    if (host === 'mail.google.com') return 'Gmail';
    return '';
  }

  function createShell() {
    if (rootHost) return;
    rootHost = document.createElement('div');
    rootHost.id = 'quickdel-root';
    rootHost.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none';
    document.documentElement.append(rootHost);
    shadow = rootHost.attachShadow({ mode: 'closed' });
    shadow.innerHTML = `<style>${styles()}</style><div id="quickdel-layer" hidden></div><button id="qd-fab" type="button" aria-label="${escapeHtml(t('openControlCenter'))}">${ICONS.brand}<b>TidyQueue</b><i>${ICONS.chevronUp}</i></button>`;
    shadow.addEventListener('click', handleClick);
    shadow.addEventListener('input', handleInput);
    shadow.addEventListener('keydown', handleKeydown);
    shadow.addEventListener('pointerdown', handlePointerDown);
    shadow.addEventListener('pointermove', handlePointerMove);
    shadow.addEventListener('pointerup', handlePointerUp);
  }

  async function collectConversations() {
    const prepared = await adapter.prepareList?.();
    return prepared ?? adapter.list();
  }

  async function open() {
    if (activeScanPromise) return activeScanPromise;
    createShell();
    state.open = true;
    state.scanning = true;
    state.focusSearchOnOpen = true;
    applyTheme();
    render();
    activeScanPromise = (async () => {
      try {
        const items = await collectConversations();
        globalThis.quickdelSession.refreshBatchState(state, items);
      } finally {
        state.scanning = false;
        activeScanPromise = null;
        if (state.open) render();
      }
    })();
    return activeScanPromise;
  }

  async function rescan() {
    if (activeScanPromise) return activeScanPromise;
    state.scanning = true;
    render();
    activeScanPromise = (async () => {
      try {
        const items = await collectConversations();
        const validIds = new Set(items.map((item) => item.id));
        state.items = items;
        state.selected = new Set([...state.selected].filter((id) => validIds.has(id)));
        if (state.selectionAnchorId && !validIds.has(state.selectionAnchorId)) {
          state.selectionAnchorId = null;
        }
      } finally {
        state.scanning = false;
        activeScanPromise = null;
        if (state.open) render();
      }
    })();
    return activeScanPromise;
  }

  function close() {
    state.open = false;
    if (outsideGuardTimer) { window.clearTimeout(outsideGuardTimer); outsideGuardTimer = 0; }
    queue?.stop();
    queueSafetyGuard?.stop();
    queueEpoch += 1;
    pendingQueueSnapshot = null;
    if (queueRenderFrame) { window.cancelAnimationFrame(queueRenderFrame); queueRenderFrame = 0; }
    render();
  }

  function visibleItems() {
    const query = state.query.trim().toLocaleLowerCase();
    const limit = Number(state.age);
    return state.items.filter((item) => (!query || item.title.toLocaleLowerCase().includes(query)) && (!limit || (Number.isFinite(item.ageDays) && item.ageDays <= limit)));
  }

  function loadNoticeCopy() {
    const hintKind = adapter?.loadHintKind || 'default';
    if (hintKind === 'google-search') {
      return { title: t('sidebarLoadHintTitleGoogleSearch'), body: t('sidebarLoadHintGoogleSearch') };
    }
    if (hintKind === 'gmail') {
      return { title: t('sidebarLoadHintTitleGmail'), body: t('sidebarLoadHintGmail') };
    }
    if (typeof adapter?.prepareList === 'function') {
      return { title: t('sidebarLoadHintTitleCopilot'), body: t('sidebarLoadHintCopilot') };
    }
    return { title: t('sidebarLoadHintTitle'), body: t('sidebarLoadHint') };
  }

  function ensureShellMarkup(layer) {
    if (layer.querySelector('.qd-shell')) return false;
    const loadNotice = loadNoticeCopy();
    const providerName = detectProviderName();
    layer.innerHTML = `
      <section class="qd-shell qd-theme-${resolvedTheme()}" role="dialog" aria-modal="true" aria-labelledby="qd-title">
        <header class="qd-header">
          <div class="qd-title-group">
            <p class="qd-eyebrow">TIDYQUEUE · ${escapeHtml(t('localOnly'))}</p>
            <div class="qd-title-row">
              <h1 id="qd-title">${escapeHtml(t('title'))}</h1>
              ${providerName ? `<span class="qd-provider-pill" data-ui="provider-pill">${escapeHtml(providerName)}</span>` : ''}
              <span class="qd-total-pill" data-ui="total-count"></span>
            </div>
          </div>
          <div class="qd-header-actions">
            <button class="qd-rescan" data-action="rescan" type="button" title="${escapeHtml(t('rescan'))}">${ICONS.refresh}<span>${escapeHtml(t('rescan'))}</span></button>
            <button class="qd-icon" data-action="close" aria-label="${escapeHtml(t('close'))}">${ICONS.close}</button>
          </div>
        </header>
        <div class="qd-toolbar">
          <div class="qd-segment" role="group" aria-label="${escapeHtml(t('viewMode'))}">
            <button data-action="mode" data-mode="visual" aria-pressed="true">${ICONS.visual}<span>${escapeHtml(t('visual'))}</span></button>
            <button data-action="mode" data-mode="list" aria-pressed="false">${ICONS.list}<span>${escapeHtml(t('list'))}</span></button>
          </div>
          <div class="qd-density" role="group" aria-label="${escapeHtml(t('listDensity'))}" hidden><span>1–4</span>${[1, 2, 3, 4].map((density) => `<button data-action="density" data-density="${density}" aria-pressed="${state.density === density}">${density}</button>`).join('')}</div>
          <label class="qd-search"><span class="qd-sr">${escapeHtml(t('search'))}</span><span class="qd-search-icon">${ICONS.search}</span><input data-input="query" value="${escapeHtml(state.query)}" placeholder="${escapeHtml(t('search'))}"><button class="qd-search-clear" data-action="clear-search" type="button" aria-label="${escapeHtml(t('clearSearch'))}" hidden>${ICONS.close}</button></label>
          <select data-input="theme" aria-label="${escapeHtml(t('theme'))}"><option value="auto">${escapeHtml(t('themeAuto'))}</option><option value="dark">${escapeHtml(t('themeDark'))}</option><option value="light">${escapeHtml(t('themeLight'))}</option><option value="violet">${escapeHtml(t('themeViolet'))}</option></select>
          <select data-input="age" aria-label="${escapeHtml(t('ageFilter'))}">
            <option value="all">${escapeHtml(t('filterAll'))}</option><option value="7">${escapeHtml(t('filterWeek'))}</option><option value="30">${escapeHtml(t('filterMonth'))}</option><option value="90">${escapeHtml(t('filterQuarter'))}</option>
          </select>
          <span class="qd-count" data-ui="top-count"></span>
        </div>
        <aside class="qd-load-notice" role="note"><span class="qd-load-icon">${ICONS.warning}</span><div><strong>${escapeHtml(loadNotice.title)}</strong><p>${escapeHtml(loadNotice.body)}</p></div></aside>
        <div class="qd-meta">
          <button class="qd-text" data-action="select-visible">${escapeHtml(t('selectAll'))}</button>
          <button class="qd-text" data-action="invert-visible">${escapeHtml(t('invertSelection'))}</button>
          <button class="qd-text" data-action="clear">${escapeHtml(t('clear'))}</button>
          <span class="qd-hidden-pill" data-ui="hidden-selected" hidden></span>
          <span data-ui="empty-meta"></span>
          <span class="qd-selection-hint">${escapeHtml(t('selectionHint'))}</span>
        </div>
        <main class="qd-items qd-${state.mode} qd-density-${state.density}"></main>
        <footer class="qd-footer"><div class="qd-footer-meta"><span data-ui="footer-count"></span><span class="qd-outside-guard" data-ui="outside-guard" hidden></span></div><button class="qd-primary" data-action="review" disabled><span>${escapeHtml(t('review'))}</span>${ICONS.arrowRight}</button></footer>
        <div id="qd-modal"></div>
      </section>`;
    lastListSignature = '';
    return true;
  }

  function render() {
    if (!shadow) return;
    const layer = shadow.getElementById('quickdel-layer');
    layer.hidden = !state.open;
    if (!state.open) {
      layer.innerHTML = '';
      lastListSignature = '';
      return;
    }

    const created = ensureShellMarkup(layer);
    const shell = layer.querySelector('.qd-shell');
    shell.className = `qd-shell qd-theme-${resolvedTheme()}`;

    const hasAgeData = state.items.some((item) => Number.isFinite(item.ageDays));
    if (!hasAgeData && state.age !== 'all') state.age = 'all';

    const items = visibleItems();
    const visibleIds = new Set(items.map((item) => item.id));
    const selectionCount = state.selected.size;
    let hiddenSelectedCount = 0;
    state.selected.forEach((id) => {
      if (!visibleIds.has(id)) hiddenSelectedCount += 1;
    });

    const countLabel = `${selectionCount} ${t('selected')}`;
    const totalLabel = t('totalCount', [String(state.items.length)]);

    layer.querySelectorAll('[data-action="mode"]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === state.mode));
    });
    const densityGroup = layer.querySelector('.qd-density');
    densityGroup.hidden = state.mode !== 'list';
    densityGroup.querySelectorAll('[data-action="density"]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.density) === state.density));
    });

    const rescanBtn = layer.querySelector('[data-action="rescan"]');
    rescanBtn.disabled = state.scanning;
    rescanBtn.classList.toggle('is-scanning', state.scanning);
    rescanBtn.querySelector('span').textContent = state.scanning ? t('scanning') : t('rescan');

    const queryInput = layer.querySelector('[data-input="query"]');
    if (queryInput.value !== state.query) queryInput.value = state.query;
    const clearSearchBtn = layer.querySelector('[data-action="clear-search"]');
    clearSearchBtn.hidden = !state.query;

    const ageSelect = layer.querySelector('[data-input="age"]');
    ageSelect.value = state.age;
    ageSelect.disabled = !hasAgeData;
    ageSelect.title = hasAgeData ? '' : t('ageFilterUnavailable');

    layer.querySelector('[data-input="theme"]').value = state.theme;
    layer.querySelector('[data-ui="total-count"]').textContent = totalLabel;
    layer.querySelector('[data-ui="top-count"]').textContent = countLabel;
    layer.querySelector('[data-ui="footer-count"]').textContent = `${countLabel} · ${totalLabel}`;

    const hiddenPill = layer.querySelector('[data-ui="hidden-selected"]');
    hiddenPill.hidden = hiddenSelectedCount === 0;
    if (hiddenSelectedCount > 0) hiddenPill.textContent = t('hiddenSelected', [String(hiddenSelectedCount)]);

    layer.querySelector('[data-ui="empty-meta"]').textContent = (!state.scanning && !items.length) ? t('noConversations') : '';
    layer.querySelector('[data-action="review"]').disabled = !selectionCount;

    const listContainer = layer.querySelector('.qd-items');
    listContainer.className = `qd-items qd-${state.mode} qd-density-${state.density}`;
    const listSignature = `${state.scanning ? 'scan' : 'idle'}|${state.mode}|${items.map((item) => item.id).join('\u0001')}`;
    if (created || listSignature !== lastListSignature) {
      const previousScrollTop = listContainer.scrollTop || 0;
      if (state.scanning && !items.length) {
        listContainer.innerHTML = `<div class="qd-scanning-state">${ICONS.refresh}<span>${escapeHtml(t('scanning'))}</span></div>`;
      } else {
        listContainer.innerHTML = items.length ? items.map(cardMarkup).join('') : `<p class="qd-empty">${escapeHtml(t('empty'))}</p>`;
      }
      listContainer.scrollTop = previousScrollTop;
      lastListSignature = listSignature;
    } else {
      listContainer.querySelectorAll('.qd-card').forEach((card) => {
        const isSelected = state.selected.has(card.dataset.cardId);
        card.classList.toggle('is-selected', isSelected);
        card.setAttribute('aria-checked', String(isSelected));
        const checkbox = card.querySelector('input[type="checkbox"]');
        if (checkbox) checkbox.checked = isSelected;
      });
    }

    if (state.focusSearchOnOpen) {
      queryInput.focus({ preventScroll: true });
      state.focusSearchOnOpen = false;
    }
  }

  function ageBadgeLabel(ageDays) {
    if (!Number.isFinite(ageDays)) return '';
    if (ageDays <= 7) return t('filterWeek');
    if (ageDays <= 30) return t('filterMonth');
    return t('filterQuarter');
  }

  function cardMarkup(item, index) {
    const selected = state.selected.has(item.id);
    const indexLabel = `#${String(index + 1).padStart(2, '0')}`;
    const ageLabel = ageBadgeLabel(item.ageDays);
    const meta = ageLabel ? `${indexLabel} · ${ageLabel}` : indexLabel;
    return `<article class="qd-card ${selected ? 'is-selected' : ''}" data-card-id="${escapeHtml(item.id)}" role="checkbox" aria-checked="${selected}" tabindex="0">
      <label><input type="checkbox" data-id="${escapeHtml(item.id)}" ${selected ? 'checked' : ''} aria-label="${escapeHtml(t('selectConversation', [item.title]))}"><span class="qd-check">${ICONS.check}</span></label>
      <div class="qd-card-copy"><h2>${escapeHtml(item.title)}</h2><p class="qd-card-meta">${escapeHtml(meta)}</p></div>
    </article>`;
  }

  const QUEUE_ROW_OPACITY = [1, .75, .5];
  const QUEUE_ROW_HEIGHT = 44;

  function queueSlotMarkup() {
    return [0, 1, 2].map((index) => `<li class="qd-upcoming qd-queue-placeholder" data-queue-slot="${index}" data-queue-depth="${index}" aria-hidden="true"><b></b><span></span></li>`).join('');
  }

  function queueField(panel, name) { return panel.querySelector(`[data-queue="${name}"]`); }

  function ensureQueueModal() {
    const modal = shadow.getElementById('qd-modal');
    let panel = modal.querySelector('.qd-progress');
    if (panel) return panel;
    modal.innerHTML = `<div class="qd-backdrop"><section class="qd-modal qd-progress" data-queue-mode="live" role="dialog" aria-modal="true" aria-live="polite" aria-labelledby="qd-progress-title">
      <button class="qd-icon qd-modal-close" data-queue="review-close" data-action="dismiss-modal" aria-label="${escapeHtml(t('close'))}" hidden>${ICONS.close}</button>
      <p class="qd-eyebrow" data-queue="eyebrow"></p><h2 id="qd-progress-title" data-queue="title"></h2><p class="qd-current" data-queue="current" aria-live="polite"></p>
      <div class="qd-progress-overview" role="progressbar" data-queue="progress" aria-valuemin="0">
        <div class="qd-progress-ring" aria-hidden="true"><svg viewBox="0 0 96 96"><circle class="qd-ring-track" cx="48" cy="48" r="40"></circle><circle class="qd-ring-value" data-queue="ring" cx="48" cy="48" r="40" style="stroke-dashoffset:251.33"></circle></svg><span><strong data-queue="completed">0</strong><small> / <i data-queue="total">0</i></small></span></div>
        <div class="qd-progress-copy"><p class="qd-progress-count" data-queue="count"></p><div class="qd-progress-bar" aria-hidden="true"><i data-queue="bar" style="width:0%"></i></div><p class="qd-progress-percent" data-queue="percent">0%</p></div>
      </div>
      <p class="qd-notice qd-notice-empty" data-queue="notice" aria-hidden="true"> </p><h3 data-queue="up-next"></h3><ol class="qd-live-list" data-queue="list">${queueSlotMarkup()}</ol>
      <div class="qd-modal-actions"><button class="qd-secondary" data-queue="pause" data-action="pause"></button><button class="qd-secondary" data-queue="skip" data-action="skip" hidden></button><button class="qd-primary" data-queue="resume" data-action="resume"></button><button class="qd-danger" data-queue="stop" data-action="stop"></button><button class="qd-secondary" data-queue="next-batch" data-action="next-batch" hidden></button><button class="qd-secondary" data-queue="back-to-list" data-action="back-to-list" hidden></button><button class="qd-primary" data-queue="finish" data-action="finish"></button><button class="qd-secondary" data-queue="cancel" data-action="dismiss-modal" hidden></button><button class="qd-danger" data-queue="confirm" data-action="confirm" hidden></button></div>
    </section></div>`;
    return modal.querySelector('.qd-progress');
  }

  function setQueueMode(panel, mode) {
    const isReview = mode === 'review';
    panel.dataset.queueMode = mode;
    panel.classList.toggle('qd-review-progress', isReview);
    panel.setAttribute('aria-live', isReview ? 'off' : 'polite');
    queueField(panel, 'review-close').hidden = !isReview;
    queueField(panel, 'cancel').hidden = !isReview;
    queueField(panel, 'confirm').hidden = !isReview;
    ['pause', 'skip', 'resume', 'stop', 'next-batch', 'back-to-list', 'finish'].forEach((name) => { queueField(panel, name).hidden = isReview; });
  }

  function ensureLiveQueueSlots(panel) {
    if (panel.dataset.queueMode === 'live' && panel.querySelector('[data-queue-slot="0"]')) return;
    setQueueMode(panel, 'live');
    const list = queueField(panel, 'list');
    list.className = 'qd-live-list';
    list.innerHTML = queueSlotMarkup();
  }

  function showReview(reviewScrollTop = 0) {
    const selectedItems = state.items.filter((item) => state.selected.has(item.id));
    const modal = shadow.getElementById('qd-modal');
    if (!selectedItems.length) { modal.innerHTML = ''; render(); return; }
    const total = selectedItems.length;
    const panel = ensureQueueModal();
    setQueueMode(panel, 'review');
    panel.classList.remove('qd-has-error');
    const find = (name) => queueField(panel, name);
    find('eyebrow').textContent = `${total} ${t('selected')}`;
    find('title').textContent = t('readyToDelete');
    const current = find('current');
    current.dataset.value = '';
    current.textContent = ' ';
    current.classList.add('qd-current-placeholder');
    find('progress').setAttribute('aria-valuemax', String(total));
    find('progress').setAttribute('aria-valuenow', '0');
    find('progress').setAttribute('aria-label', t('progressLabel', ['0', String(total)]));
    find('ring').style.strokeDashoffset = '251.33';
    find('completed').textContent = '0';
    find('total').textContent = String(total);
    find('count').textContent = `0 ${t('completed')} · ${total} ${t('remaining')}`;
    find('bar').style.width = '0%';
    find('percent').textContent = '0%';
    const notice = find('notice');
    notice.classList.remove('qd-notice-empty');
    notice.classList.remove('qd-notice-error');
    notice.setAttribute('aria-hidden', 'false');
    notice.textContent = t('reviewBody');
    find('up-next').textContent = t('deletionQueue');
    const reviewList = find('list');
    reviewList.className = 'qd-review-list';
    reviewList.innerHTML = selectedItems.map((item, index) => `<li class="qd-upcoming qd-review-row"><b>${index + 1}</b><span>${escapeHtml(item.title)}</span><button class="qd-text" data-action="remove" data-id="${escapeHtml(item.id)}">${escapeHtml(t('remove'))}</button></li>`).join('');
    reviewList.scrollTop = reviewScrollTop;
    find('cancel').textContent = t('cancel');
    find('confirm').textContent = t('confirm');
    if (!reviewScrollTop) find('review-close').focus();
  }

  function patchQueueRow(row, item, index, sequenceStart) {
    row.dataset.queueSlot = String(index);
    row.dataset.queueDepth = String(index);
    row.dataset.itemId = item?.id || '';
    row.querySelector('b').textContent = String(sequenceStart + index);
    row.querySelector('span').textContent = item?.title || '';
    row.classList.toggle('qd-queue-placeholder', !item);
    row.setAttribute('aria-hidden', String(!item));
  }

  function prefersReducedMotion() {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  function isOneRowAdvance(rows, upcoming) {
    const previousIds = rows.map((row) => row.dataset.itemId || '');
    const nextIds = upcoming.map((item) => item?.id || '');
    return Boolean(previousIds[0] && nextIds[0] && previousIds[1] === nextIds[0] && previousIds[2] === nextIds[1]);
  }

  function cancelQueueAnimations(list) {
    list.querySelectorAll('li').forEach((row) => row.getAnimations?.().forEach((animation) => animation.cancel()));
    list.querySelectorAll('.qd-queue-leaving').forEach((row) => row.remove());
  }

  function animateQueueAdvance(list, rows, upcoming, sequenceStart) {
    const [leaving, ...survivors] = rows;
    const leavingGhost = leaving.cloneNode(true);
    leavingGhost.classList.add('qd-queue-leaving');
    leavingGhost.setAttribute('aria-hidden', 'true');
    leavingGhost.style.opacity = String(QUEUE_ROW_OPACITY[0]);
    list.appendChild(leaving);
    list.appendChild(leavingGhost);

    const rotatedRows = [...survivors, leaving];
    rotatedRows.forEach((row, index) => patchQueueRow(row, upcoming[index], index, sequenceStart));

    const motion = { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' };
    const departure = leavingGhost.animate?.([
      { transform: 'translateY(0)', opacity: QUEUE_ROW_OPACITY[0] },
      { transform: `translateY(-${QUEUE_ROW_HEIGHT}px)`, opacity: 0 }
    ], { ...motion, fill: 'forwards' });
    departure?.finished?.catch(() => {}).then(() => leavingGhost.remove());

    survivors.forEach((row, index) => {
      if (!upcoming[index]) return;
      row.animate?.([
        { transform: `translateY(${QUEUE_ROW_HEIGHT}px)`, opacity: QUEUE_ROW_OPACITY[index + 1] },
        { transform: 'translateY(0)', opacity: QUEUE_ROW_OPACITY[index] }
      ], motion);
    });
    if (upcoming[2]) {
      leaving.animate?.([
        { transform: `translateY(${QUEUE_ROW_HEIGHT}px)`, opacity: 0 },
        { transform: 'translateY(0)', opacity: QUEUE_ROW_OPACITY[2] }
      ], motion);
    }
  }

  function updateQueueRows(panel, upcoming, sequenceStart) {
    const list = queueField(panel, 'list');
    const rows = Array.from(list.querySelectorAll('.qd-upcoming:not(.qd-queue-leaving)'));
    cancelQueueAnimations(list);
    if (rows.length !== 3 || !isOneRowAdvance(rows, upcoming) || prefersReducedMotion()) {
      rows.forEach((row, index) => patchQueueRow(row, upcoming[index], index, sequenceStart));
      return;
    }
    animateQueueAdvance(list, rows, upcoming, sequenceStart);
  }

  function updateCurrentItem(node, value) {
    if (node.dataset.value === value) return;
    const isInitial = !node.dataset.value;
    node.dataset.value = value;
    if (isInitial || prefersReducedMotion()) {
      node.textContent = value || ' ';
      node.classList.remove('qd-current-changing');
      return;
    }
    const transitionId = String((Number(node.dataset.transitionId) || 0) + 1);
    node.dataset.transitionId = transitionId;
    node.classList.add('qd-current-changing');
    window.setTimeout(() => {
      if (node.dataset.transitionId !== transitionId) return;
      node.textContent = value || ' ';
      node.classList.remove('qd-current-changing');
    }, 130);
  }

  function queueStateChanged(snapshot, epoch = queueEpoch) {
    if (!state.open || epoch !== queueEpoch) return;
    pendingQueueSnapshot = { snapshot, epoch };
    if (queueRenderFrame) return;
    queueRenderFrame = window.requestAnimationFrame(() => {
      queueRenderFrame = 0;
      const pending = pendingQueueSnapshot;
      pendingQueueSnapshot = null;
      if (pending?.epoch === queueEpoch && state.open) showQueue(pending.snapshot);
    });
  }

  function showQueue(snapshot) {
    const panel = ensureQueueModal();
    ensureLiveQueueSlots(panel);
    const current = snapshot.current;
    const processed = Number.isFinite(snapshot.processed) ? snapshot.processed : snapshot.completed;
    const skipped = Number.isFinite(snapshot.skipped) ? snapshot.skipped : 0;
    const progress = snapshot.total ? Math.round((processed / snapshot.total) * 100) : 0;
    const ringOffset = (251.33 * (1 - progress / 100)).toFixed(2);
    const failureDetail = snapshot.pauseReason === 'failure' ? (snapshot.error || t('adapterError')) : '';
    const statusText = snapshot.status === 'completed' ? t('queueComplete') : snapshot.status === 'stopped' ? t('queueStopped') : snapshot.pauseReason === 'failure' ? failureDetail : snapshot.pauseReason === 'pacing' ? t('pacing') : snapshot.pauseReason === 'milestone' ? t('milestone', [String(processed)]) : snapshot.pauseReason === 'page-change' ? t('pageChanged') : snapshot.pauseReason === 'tab-hidden' ? t('tabHidden') : '';
    const queueTitle = failureDetail ? t('failed') : snapshot.status === 'completed' || snapshot.status === 'stopped' ? statusText : snapshot.status === 'paused' ? t('paused') : t('deleting');
    const find = (name) => queueField(panel, name);
    find('eyebrow').textContent = snapshot.status === 'paused' ? t('paused') : t('deleting');
    find('title').textContent = queueTitle;
    const currentNode = find('current');
    currentNode.classList.toggle('qd-current-placeholder', !current?.title);
    updateCurrentItem(currentNode, current?.title || '');
    find('progress').setAttribute('aria-valuemax', String(snapshot.total));
    find('progress').setAttribute('aria-valuenow', String(processed));
    find('progress').setAttribute('aria-label', t('progressLabel', [String(snapshot.completed), String(snapshot.total)]));
    find('ring').style.strokeDashoffset = ringOffset;
    find('completed').textContent = String(snapshot.completed);
    find('total').textContent = String(snapshot.total);
    const remaining = Math.max(0, snapshot.total - processed);
    const countParts = [`${snapshot.completed} ${t('completed')}`];
    if (skipped > 0) countParts.push(t('skippedCount', [String(skipped)]));
    countParts.push(`${remaining} ${t('remaining')}`);
    find('count').textContent = countParts.join(' · ');
    find('bar').style.width = `${progress}%`;
    find('percent').textContent = `${progress}%`;
    const notice = find('notice');
    panel.classList.toggle('qd-has-error', Boolean(failureDetail));
    notice.classList.toggle('qd-notice-error', Boolean(failureDetail));
    notice.classList.toggle('qd-notice-empty', !statusText);
    notice.setAttribute('aria-hidden', String(!statusText));
    notice.textContent = statusText || ' ';
    find('up-next').textContent = t('upNext');

    const sequenceStart = processed + (current ? 2 : 1);
    updateQueueRows(panel, snapshot.upcoming, sequenceStart);

    const running = snapshot.status === 'running';
    const paused = snapshot.status === 'paused';
    const stopped = snapshot.status === 'stopped';
    find('pause').hidden = !running;
    find('skip').hidden = !(paused && snapshot.pauseReason === 'failure');
    find('resume').hidden = !paused;
    find('stop').hidden = !(running || paused);
    find('next-batch').hidden = snapshot.status !== 'completed';
    find('back-to-list').hidden = !stopped;
    find('finish').hidden = running || paused;
    find('next-batch').textContent = t('deleteMore');
    find('back-to-list').textContent = t('backToList');
    find('skip').textContent = t('skipItem');
    find('pause').textContent = t('pause');
    find('resume').textContent = t('resume');
    find('stop').textContent = t('stop');
    find('finish').textContent = t('close');
  }

  function startQueue() {
    if (queue?.snapshot?.().status === 'running') return;
    const items = state.items.filter((item) => state.selected.has(item.id));
    const epoch = ++queueEpoch;
    queueSafetyGuard?.stop();
    queue = new globalThis.QueueController(async (item) => {
      queueSafetyGuard?.beginExpectedNavigation?.();
      try {
        return await adapter.deleteConversation(item);
      } finally {
        queueSafetyGuard?.endExpectedNavigation?.();
      }
    }, {
      onChange: (snapshot) => {
        queueStateChanged(snapshot, epoch);
        if (epoch !== queueEpoch) return;
        if (snapshot.status === 'running') queueSafetyGuard?.start();
        else queueSafetyGuard?.stop();
      },
      milestoneEvery: 10,
      pauseDurationMs: 900,
      interItemDelayMs: 2000
    });
    queueSafetyGuard = new globalThis.QueueSafetyGuard(queue);
    queue.start(items);
  }

  async function beginNextBatch() {
    if (activeScanPromise) return activeScanPromise;
    queueEpoch += 1;
    queueSafetyGuard?.stop();
    queue = null;
    pendingQueueSnapshot = null;
    if (queueRenderFrame) { window.cancelAnimationFrame(queueRenderFrame); queueRenderFrame = 0; }
    shadow.getElementById('qd-modal').innerHTML = '';
    state.scanning = true;
    render();
    activeScanPromise = (async () => {
      try {
        globalThis.quickdelSession.refreshBatchState(state, await collectConversations());
      } finally {
        state.scanning = false;
        activeScanPromise = null;
        if (state.open) render();
      }
    })();
    return activeScanPromise;
  }

  function selectConversation(id, event = {}) {
    const visible = visibleItems();
    if (event.shiftKey && state.selectionAnchorId) {
      const anchorIndex = visible.findIndex((item) => item.id === state.selectionAnchorId);
      const targetIndex = visible.findIndex((item) => item.id === id);
      if (anchorIndex >= 0 && targetIndex >= 0) {
        const [start, end] = [anchorIndex, targetIndex].sort((a, b) => a - b);
        visible.slice(start, end + 1).forEach((item) => state.selected.add(item.id));
      }
    } else if (state.selected.has(id)) {
      state.selected.delete(id);
    } else {
      state.selected.add(id);
    }
    state.selectionAnchorId = id;
    render();
  }

  function showOutsideCloseGuard() {
    if (!shadow) return;
    const guard = shadow.querySelector('[data-ui="outside-guard"]');
    const shell = shadow.querySelector('.qd-shell');
    if (guard) {
      guard.textContent = t('outsideCloseGuard');
      guard.hidden = false;
    }
    if (shell) {
      shell.classList.remove('qd-shell-nudge');
      void shell.offsetWidth;
      shell.classList.add('qd-shell-nudge');
    }
    if (outsideGuardTimer) window.clearTimeout(outsideGuardTimer);
    outsideGuardTimer = window.setTimeout(() => {
      outsideGuardTimer = 0;
      const activeGuard = shadow?.querySelector('[data-ui="outside-guard"]');
      if (activeGuard) activeGuard.hidden = true;
      shadow?.querySelector('.qd-shell')?.classList.remove('qd-shell-nudge');
    }, 2600);
  }

  function handleClick(event) {
    const fab = event.target.closest('#qd-fab');
    if (fab) { if (!suppressFabClick) open(); return; }
    const checkbox = event.target.closest('input[type="checkbox"]');
    if (checkbox?.dataset.id) { event.stopPropagation(); selectConversation(checkbox.dataset.id, event); return; }
    const cardLabel = event.target.closest('.qd-card label');
    if (cardLabel) event.preventDefault();
    const button = event.target.closest('button');
    if (button) {
      const action = button.dataset.action;
      if (action === 'close' || action === 'finish') close();
      if (action === 'rescan') rescan();
      if (action === 'clear-search') { state.query = ''; render(); shadow.querySelector('[data-input="query"]')?.focus({ preventScroll: true }); }
      if (action === 'mode') { state.mode = button.dataset.mode; render(); }
      if (action === 'density') { state.density = Number(button.dataset.density); render(); }
      if (action === 'select-visible') { visibleItems().forEach((item) => state.selected.add(item.id)); render(); }
      if (action === 'invert-visible') {
        visibleItems().forEach((item) => {
          if (state.selected.has(item.id)) state.selected.delete(item.id);
          else state.selected.add(item.id);
        });
        render();
      }
      if (action === 'clear') { state.selected.clear(); state.selectionAnchorId = null; render(); }
      if (action === 'review') showReview();
      if (action === 'dismiss-modal') { shadow.getElementById('qd-modal').innerHTML = ''; render(); }
      if (action === 'remove') { const reviewScrollTop = shadow.querySelector('.qd-review-list')?.scrollTop || 0; state.selected.delete(button.dataset.id); showReview(reviewScrollTop); }
      if (action === 'confirm') startQueue();
      if (action === 'next-batch' || action === 'back-to-list') beginNextBatch();
      if (action === 'skip') queue?.skipCurrent?.();
      if (action === 'pause') queue?.pause('manual');
      if (action === 'resume') queue?.resume();
      if (action === 'stop') queue?.stop();
      return;
    }
    const card = event.target.closest('.qd-card');
    if (card?.dataset.cardId) selectConversation(card.dataset.cardId, event);
  }

  function handleInput(event) {
    if (event.target.dataset.input === 'query') { state.query = event.target.value; render(); }
    if (event.target.dataset.input === 'age') { state.age = event.target.value; render(); }
    if (event.target.dataset.input === 'theme') { state.theme = event.target.value; applyTheme(); render(); }
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') { const modal = shadow.getElementById('qd-modal'); const panel = modal.querySelector('.qd-progress'); if (panel?.dataset.queueMode === 'live' && ['running', 'paused'].includes(queue?.snapshot().status)) queue?.pause('manual'); else if (modal.innerHTML) { modal.innerHTML = ''; render(); } else close(); }
    const card = event.target.classList?.contains('qd-card') ? event.target : null;
    if (card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); selectConversation(card.dataset.cardId, event); }
  }

  function resolvedTheme() { return state.theme === 'auto' ? (systemColorScheme.matches ? 'dark' : 'light') : state.theme; }

  function applyTheme() {
    const fab = shadow?.getElementById('qd-fab');
    if (fab) fab.className = `qd-fab-${resolvedTheme()}`;
  }

  function handleOutsidePointerDown(event) {
    if (!state.open || !rootHost) return;
    const queueStatus = queue?.snapshot().status;
    if (queueStatus === 'running' || queueStatus === 'paused') return;
    const path = event.composedPath?.() || [];
    if (!path.includes(rootHost)) {
      if (state.selected.size > 0) {
        showOutsideCloseGuard();
        return;
      }
      close();
    }
  }

  function clampFabPosition() {
    const fab = shadow?.getElementById('qd-fab');
    if (!fab || !fab.style.left) return;
    const currentLeft = parseFloat(fab.style.left);
    const currentTop = parseFloat(fab.style.top);
    if (!Number.isFinite(currentLeft) || !Number.isFinite(currentTop)) return;
    const maxLeft = Math.max(12, window.innerWidth - fab.offsetWidth - 12);
    const maxTop = Math.max(12, window.innerHeight - fab.offsetHeight - 12);
    fab.style.left = `${Math.max(12, Math.min(maxLeft, currentLeft))}px`;
    fab.style.top = `${Math.max(12, Math.min(maxTop, currentTop))}px`;
  }

  function handlePointerDown(event) {
    const fab = event.target.closest('#qd-fab');
    if (!fab || event.button !== 0) return;
    const rect = fab.getBoundingClientRect();
    fabDrag = { element: fab, pointerId: event.pointerId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top, moved: false };
    fab.style.transition = '';
    fab.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(event) {
    if (!fabDrag || event.pointerId !== fabDrag.pointerId) return;
    const left = Math.max(12, Math.min(window.innerWidth - fabDrag.element.offsetWidth - 12, event.clientX - fabDrag.offsetX));
    const top = Math.max(12, Math.min(window.innerHeight - fabDrag.element.offsetHeight - 12, event.clientY - fabDrag.offsetY));
    if (Math.abs(event.movementX) > 1 || Math.abs(event.movementY) > 1) fabDrag.moved = true;
    if (fabDrag.moved) {
      fabDrag.element.style.left = `${left}px`;
      fabDrag.element.style.top = `${top}px`;
      fabDrag.element.style.right = 'auto';
      fabDrag.element.style.bottom = 'auto';
      event.preventDefault();
    }
  }

  function handlePointerUp(event) {
    if (!fabDrag || event.pointerId !== fabDrag.pointerId) return;
    const fab = fabDrag.element;
    fab.releasePointerCapture?.(event.pointerId);
    if (fabDrag.moved) {
      suppressFabClick = true;
      window.setTimeout(() => { suppressFabClick = false; }, 0);
      const rect = fab.getBoundingClientRect();
      const snapLeft = rect.left + rect.width / 2 < window.innerWidth / 2 ? 16 : Math.max(16, window.innerWidth - rect.width - 16);
      if (!prefersReducedMotion()) {
        fab.style.transition = 'left 260ms cubic-bezier(.22,1,.36,1)';
        window.setTimeout(() => { fab.style.transition = ''; }, 280);
      }
      fab.style.left = `${snapLeft}px`;
    }
    fabDrag = null;
  }

  function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char])); }

  document.addEventListener('pointerdown', handleOutsidePointerDown, true);
  window.addEventListener('resize', clampFabPosition);
  chrome.runtime.onMessage.addListener((message) => { if (message?.type === 'quickdel:open') open(); });
  createShell();
  applyTheme();
  systemColorScheme.addEventListener?.('change', () => { if (state.theme === 'auto') { applyTheme(); if (state.open) render(); } });
  window.__quickdelApp = { open };

  function styles() {
    const selectChevron = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 16 16' fill='none' stroke='%23526074' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")";
    const selectChevronLight = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 16 16' fill='none' stroke='%23b8c2d4' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")";
    return `
    :host{all:initial}
    @keyframes qd-panel-in{from{opacity:0;transform:translateY(8px) scale(.99)}to{opacity:1;transform:translateY(0) scale(1)}}
    @keyframes qd-modal-in{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}
    @keyframes qd-spin{to{transform:rotate(360deg)}}
    @keyframes qd-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.5;transform:scale(.85)}}
    @keyframes qd-nudge{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
    .qd-shell{box-sizing:border-box;pointer-events:auto;-webkit-user-select:none;user-select:none;position:absolute;inset:5vh max(18px,10vw);display:flex;flex-direction:column;max-height:90vh;color:var(--qd-ink);background:var(--qd-canvas);border:1px solid var(--qd-border);border-radius:16px;box-shadow:var(--qd-shadow);font:14px/1.4 Inter,ui-sans-serif,system-ui,sans-serif;overflow:hidden;animation:qd-panel-in .18s cubic-bezier(.22,1,.36,1)}
    .qd-shell.qd-shell-nudge{animation:qd-nudge .24s ease}
    .qd-theme-light{--qd-canvas:#f8fafc;--qd-surface:#ffffff;--qd-inset:#f1f5f9;--qd-border:#e2e8f0;--qd-border-strong:#cbd5e1;--qd-ink:#0f172a;--qd-ink-2:#475569;--qd-muted:#526074;--qd-accent:#1d4ed8;--qd-accent-hover:#1e40af;--qd-accent-soft:#eff6ff;--qd-accent-border:#2563eb;--qd-accent-ink:#1d4ed8;--qd-count-bg:#eff6ff;--qd-count-ink:#1d4ed8;--qd-focus:#1d4ed8;--qd-danger-ink:#b91c1c;--qd-danger-border:#f87171;--qd-danger-bg:#fef2f2;--qd-danger-solid:#b91c1c;--qd-danger-solid-hover:#991b1b;--qd-warn-bg:#fffbeb;--qd-warn-border:#f59e0b;--qd-warn-rail:#d97706;--qd-warn-title:#78350f;--qd-warn-body:#92400e;--qd-notice-bg:#eff6ff;--qd-notice-border:#bfdbfe;--qd-notice-ink:#1e3a8a;--qd-error-bg:#fef2f2;--qd-error-border:#fca5a5;--qd-error-ink:#991b1b;--qd-seq-bg:#e2e8f0;--qd-seq-ink:#0f172a;--qd-track:#e2e8f0;--qd-disabled-p-bg:#e2e8f0;--qd-disabled-p-border:#cbd5e1;--qd-disabled-p-ink:#475569;--qd-disabled-s-bg:#f1f5f9;--qd-disabled-s-border:#cbd5e1;--qd-disabled-s-ink:#475569;--qd-backdrop:rgba(15,23,42,.36);--qd-shadow:0 24px 72px rgba(15,23,42,.18);--qd-chevron:${selectChevron}}
    .qd-theme-dark{--qd-canvas:#0f1115;--qd-surface:#161920;--qd-inset:#1e222b;--qd-border:#272c37;--qd-border-strong:#363d4d;--qd-ink:#f1f5f9;--qd-ink-2:#b8c2d4;--qd-muted:#8e99ad;--qd-accent:#2563eb;--qd-accent-hover:#1d4ed8;--qd-accent-soft:#152038;--qd-accent-border:#3b82f6;--qd-accent-ink:#93c5fd;--qd-count-bg:#152038;--qd-count-ink:#93c5fd;--qd-focus:#60a5fa;--qd-danger-ink:#fca5a5;--qd-danger-border:#7f1d1d;--qd-danger-bg:rgba(200,30,43,.14);--qd-danger-solid:#c81e2b;--qd-danger-solid-hover:#dc2626;--qd-warn-bg:#251d11;--qd-warn-border:#92400e;--qd-warn-rail:#f59e0b;--qd-warn-title:#fde68a;--qd-warn-body:#e7d4a3;--qd-notice-bg:#162033;--qd-notice-border:#283b5e;--qd-notice-ink:#bfdbfe;--qd-error-bg:#2a1519;--qd-error-border:#7f1d1d;--qd-error-ink:#fecaca;--qd-seq-bg:#272c37;--qd-seq-ink:#f1f5f9;--qd-track:#272c37;--qd-disabled-p-bg:#1e222b;--qd-disabled-p-border:#272c37;--qd-disabled-p-ink:#8e99ad;--qd-disabled-s-bg:#161920;--qd-disabled-s-border:#272c37;--qd-disabled-s-ink:#8e99ad;--qd-backdrop:rgba(5,7,11,.68);--qd-shadow:0 24px 80px rgba(0,0,0,.64);--qd-chevron:${selectChevronLight}}
    .qd-theme-violet{--qd-canvas:#11101c;--qd-surface:#181628;--qd-inset:#211e35;--qd-border:#2e2a4a;--qd-border-strong:#413b66;--qd-ink:#f4f3ff;--qd-ink-2:#c8c4e3;--qd-muted:#9b95bf;--qd-accent:#5b46d9;--qd-accent-hover:#4f3cc4;--qd-accent-soft:#231d45;--qd-accent-border:#818cf8;--qd-accent-ink:#c4b5fd;--qd-count-bg:#231d45;--qd-count-ink:#c4b5fd;--qd-focus:#a5b4fc;--qd-danger-ink:#fda4af;--qd-danger-border:#881337;--qd-danger-bg:rgba(200,30,43,.15);--qd-danger-solid:#c81e2b;--qd-danger-solid-hover:#dc2626;--qd-warn-bg:#271f2e;--qd-warn-border:#a16207;--qd-warn-rail:#f59e0b;--qd-warn-title:#fef3c7;--qd-warn-body:#e7d9b9;--qd-notice-bg:#1f1b3a;--qd-notice-border:#3e3669;--qd-notice-ink:#ddd6fe;--qd-error-bg:#2d1622;--qd-error-border:#881337;--qd-error-ink:#fecdd3;--qd-seq-bg:#2d284a;--qd-seq-ink:#f4f3ff;--qd-track:#2d284a;--qd-disabled-p-bg:#211e35;--qd-disabled-p-border:#2e2a4a;--qd-disabled-p-ink:#9b95bf;--qd-disabled-s-bg:#181628;--qd-disabled-s-border:#2e2a4a;--qd-disabled-s-ink:#9b95bf;--qd-backdrop:rgba(8,7,16,.68);--qd-shadow:0 24px 80px rgba(7,5,20,.68);--qd-chevron:${selectChevronLight}}
    .qd-header,.qd-toolbar,.qd-footer{display:flex;align-items:center;gap:12px}
    .qd-header{justify-content:space-between;padding:16px 24px 12px;border-bottom:1px solid var(--qd-border)}
    .qd-title-group{display:grid;gap:4px;min-width:0}
    .qd-title-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .qd-eyebrow{margin:0;color:var(--qd-accent-ink);font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
    .qd-header h1,.qd-modal h2{margin:0;color:var(--qd-ink);font-size:20px;font-weight:750;letter-spacing:-.025em}
    .qd-provider-pill,.qd-total-pill{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}
    .qd-provider-pill{background:var(--qd-accent-soft);color:var(--qd-accent-ink);border:1px solid var(--qd-border)}
    .qd-total-pill{background:var(--qd-inset);color:var(--qd-ink-2);border:1px solid var(--qd-border)}
    .qd-header-actions{display:flex;align-items:center;gap:8px;flex:none}
    .qd-rescan{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 11px;border:1px solid var(--qd-border-strong);border-radius:8px;background:var(--qd-surface);color:var(--qd-ink);font:inherit;font-size:12px;font-weight:600;cursor:pointer;transition:background .15s ease,border-color .15s ease,transform .12s ease}
    .qd-rescan:hover:not(:disabled){background:var(--qd-inset)}
    .qd-rescan:active:not(:disabled){transform:scale(.97)}
    .qd-rescan:disabled{opacity:.7;cursor:wait}
    .qd-rescan.is-scanning svg{animation:qd-spin .85s linear infinite}
    .qd-icon{display:grid;place-items:center;border:1px solid var(--qd-border);border-radius:8px;width:32px;height:32px;padding:0;background:var(--qd-inset);color:var(--qd-ink-2);cursor:pointer;transition:background .15s ease,border-color .15s ease,transform .12s ease}
    .qd-icon:hover{background:var(--qd-surface);border-color:var(--qd-border-strong);color:var(--qd-ink)}
    .qd-icon:active{transform:scale(.95)}
    .qd-toolbar{padding:12px 24px;gap:8px;flex-wrap:wrap}
    .qd-segment{display:inline-flex;flex:none;padding:3px;background:var(--qd-inset);border:1px solid var(--qd-border);border-radius:9px}
    .qd-segment button,.qd-text{border:0;background:transparent;color:var(--qd-ink-2);cursor:pointer}
    .qd-segment button{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:6px;font:inherit;font-size:12.5px;font-weight:600;white-space:nowrap;transition:background .16s ease,color .16s ease,transform .12s ease}
    .qd-segment button[aria-pressed=true]{color:#fff;background:var(--qd-accent)}
    .qd-segment button:active,.qd-density button:active{transform:scale(.97)}
    .qd-density{display:inline-flex;flex:none;align-items:center;gap:3px;padding:3px 5px;border:1px solid var(--qd-border);border-radius:9px;background:var(--qd-inset);color:var(--qd-muted);font-size:11px;font-variant-numeric:tabular-nums}
    .qd-density[hidden]{display:none}
    .qd-density span{padding:0 4px}
    .qd-density button{border:0;border-radius:5px;min-width:24px;padding:4px 6px;background:transparent;color:var(--qd-ink-2);font:inherit;font-weight:600;cursor:pointer;transition:background .15s ease,color .15s ease}
    .qd-density button[aria-pressed=true]{background:var(--qd-accent);color:#fff}
    .qd-search{position:relative;flex:1 1 200px;min-width:160px}
    .qd-search-icon{position:absolute;left:10px;top:50%;transform:translateY(-50%);display:grid;place-items:center;color:var(--qd-muted);pointer-events:none}
    .qd-search input{-webkit-user-select:text;user-select:text;box-sizing:border-box;width:100%;border:1px solid var(--qd-border-strong);border-radius:8px;padding:7px 28px 7px 31px;background:var(--qd-surface);color:var(--qd-ink);font:inherit;font-size:13px;transition:border-color .15s ease}
    .qd-search input::placeholder{color:var(--qd-muted)}
    .qd-search-clear{position:absolute;right:6px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:20px;height:20px;padding:0;border:0;border-radius:4px;background:transparent;color:var(--qd-muted);cursor:pointer}
    .qd-search-clear:hover{color:var(--qd-ink);background:var(--qd-inset)}
    .qd-toolbar select{box-sizing:border-box;width:auto;min-width:96px;max-width:168px;flex:0 0 auto;appearance:none;-webkit-appearance:none;border:1px solid var(--qd-border-strong);border-radius:8px;padding:7px 28px 7px 11px;background:var(--qd-surface) var(--qd-chevron) no-repeat right 9px center;color:var(--qd-ink);font:inherit;font-size:12.5px;font-weight:550;cursor:pointer;transition:border-color .15s ease}
    .qd-toolbar select:disabled{cursor:not-allowed;opacity:.55;background-color:var(--qd-inset)}
    .qd-count{flex:none;padding:6px 10px;border-radius:999px;background:var(--qd-count-bg);color:var(--qd-count-ink);font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
    .qd-load-notice{display:flex;align-items:flex-start;gap:10px;margin:0 24px 10px;padding:9px 12px;border:1px solid var(--qd-warn-border);border-radius:10px;background:var(--qd-warn-bg);box-shadow:inset 3px 0 0 var(--qd-warn-rail);color:var(--qd-warn-title)}
    .qd-load-icon{display:grid;place-items:center;flex:none;margin-top:1px;color:var(--qd-warn-rail)}
    .qd-load-notice div{display:grid;min-width:0;gap:2px}
    .qd-load-notice strong{font-size:12px;font-weight:700;letter-spacing:.01em;color:var(--qd-warn-title)}
    .qd-load-notice p{margin:0;color:var(--qd-warn-body);font-size:12px;line-height:1.38}
    .qd-meta{display:flex;align-items:center;gap:14px;min-height:24px;padding:0 24px 10px;color:var(--qd-ink-2);font-size:12.5px;flex-wrap:wrap}
    .qd-text{padding:0;color:var(--qd-accent-ink);font:inherit;font-size:12.5px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
    .qd-text:hover{color:var(--qd-ink)}
    .qd-hidden-pill{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;border:1px solid var(--qd-warn-border);background:var(--qd-warn-bg);color:var(--qd-warn-title);font-size:11.5px;font-weight:650;font-variant-numeric:tabular-nums}
    .qd-selection-hint{margin-left:auto;color:var(--qd-muted);font-size:12px;white-space:nowrap}
    .qd-items{display:grid;gap:10px;overflow:auto;padding:0 24px 18px;align-content:start}
    .qd-items.qd-visual{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}
    .qd-items.qd-list{grid-template-columns:1fr;gap:6px}
    .qd-items.qd-list.qd-density-2{grid-template-columns:repeat(2,minmax(0,1fr))}
    .qd-items.qd-list.qd-density-3{grid-template-columns:repeat(3,minmax(0,1fr))}
    .qd-items.qd-list.qd-density-4{grid-template-columns:repeat(4,minmax(0,1fr))}
    .qd-card{position:relative;display:flex;min-width:0;min-height:74px;gap:10px;padding:12px 13px;border:1px solid var(--qd-border);border-radius:10px;background:var(--qd-surface);cursor:pointer;overflow:hidden;transition:border-color .15s ease,background-color .15s ease,transform .12s ease}
    .qd-card:hover{border-color:var(--qd-border-strong);transform:translateY(-1px)}
    .qd-card:active{transform:scale(.99)}
    .qd-list .qd-card{min-height:42px;padding:8px 10px;gap:8px;align-items:center}
    .qd-list .qd-card p{display:none}
    .qd-list .qd-card h2{display:block;overflow:hidden;padding-right:24px;font-size:13px;font-weight:600;white-space:nowrap;text-overflow:ellipsis}
    .qd-card.is-selected{border-color:var(--qd-accent-border);background:var(--qd-accent-soft);box-shadow:inset 3px 0 0 var(--qd-accent-border)}
    .qd-card label{position:absolute;top:10px;right:10px;cursor:pointer}
    .qd-list .qd-card label{top:50%;right:8px;transform:translateY(-50%)}
    .qd-card input{position:absolute;opacity:0;width:0;height:0}
    .qd-check{display:grid;width:18px;height:18px;place-items:center;border:1.5px solid var(--qd-border-strong);border-radius:5px;background:var(--qd-surface);color:transparent;transition:background-color .15s ease,border-color .15s ease,color .15s ease}
    .qd-card input:checked+.qd-check{border-color:var(--qd-accent);background:var(--qd-accent);color:#fff}
    .qd-card input:focus-visible+.qd-check,button:focus-visible,input:focus-visible,select:focus-visible,.qd-card:focus-visible{outline:2px solid var(--qd-focus);outline-offset:2px}
    .qd-card-copy{display:flex;flex-direction:column;justify-content:space-between;min-width:0;width:100%;padding-right:24px;gap:6px}
    .qd-card h2{display:-webkit-box;margin:0;overflow:hidden;color:var(--qd-ink);font-size:13.5px;font-weight:650;line-height:1.35;-webkit-box-orient:vertical;-webkit-line-clamp:2}
    .qd-card p{display:-webkit-box;margin:0;overflow:hidden;color:var(--qd-muted);font-size:12px;line-height:1.3;font-variant-numeric:tabular-nums;-webkit-box-orient:vertical;-webkit-line-clamp:2}
    .qd-scanning-state{grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:10px;padding:42px 16px;color:var(--qd-ink-2);font-weight:600}
    .qd-scanning-state svg{animation:qd-spin .85s linear infinite;color:var(--qd-accent-ink)}
    .qd-empty{grid-column:1/-1;color:var(--qd-muted);text-align:center;padding:36px 16px}
    .qd-footer{justify-content:space-between;margin-top:auto;padding:12px 24px;border-top:1px solid var(--qd-border);background:var(--qd-canvas);color:var(--qd-ink-2);font-variant-numeric:tabular-nums}
    .qd-footer-meta{display:flex;align-items:center;gap:12px;flex-wrap:wrap;min-width:0}
    .qd-outside-guard{color:var(--qd-warn-title);background:var(--qd-warn-bg);border:1px solid var(--qd-warn-border);border-radius:6px;padding:3px 8px;font-size:12px;font-weight:600}
    .qd-primary,.qd-secondary,.qd-danger{display:inline-flex;align-items:center;justify-content:center;gap:7px;border-radius:8px;padding:8px 14px;font:inherit;font-size:13px;font-weight:650;cursor:pointer;transition:background-color .15s ease,border-color .15s ease,transform .12s ease}
    .qd-primary:active,.qd-secondary:active,.qd-danger:active{transform:scale(.98)}
    .qd-primary{border:0;background:var(--qd-accent);color:#fff}
    .qd-primary:hover:not(:disabled){background:var(--qd-accent-hover)}
    .qd-primary:disabled{cursor:not-allowed;opacity:1;border:1px solid var(--qd-disabled-p-border);background:var(--qd-disabled-p-bg);color:var(--qd-disabled-p-ink)}
    .qd-secondary{border:1px solid var(--qd-border-strong);background:var(--qd-inset);color:var(--qd-ink-2)}
    .qd-secondary:hover:not(:disabled){background:var(--qd-surface);color:var(--qd-ink)}
    .qd-secondary:disabled{cursor:not-allowed;opacity:1;border-color:var(--qd-disabled-s-border);background:var(--qd-disabled-s-bg);color:var(--qd-disabled-s-ink)}
    .qd-danger{border:1px solid var(--qd-danger-border);background:var(--qd-danger-bg);color:var(--qd-danger-ink)}
    .qd-danger:hover{background:var(--qd-danger-solid);border-color:var(--qd-danger-solid);color:#fff}
    [data-queue="confirm"],[data-queue="stop"]{border:0;background:var(--qd-danger-solid);color:#fff}
    [data-queue="confirm"]:hover,[data-queue="stop"]:hover{background:var(--qd-danger-solid-hover)}
    .qd-backdrop{position:absolute;inset:0;display:grid;place-items:center;padding:18px;background:var(--qd-backdrop);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
    .qd-modal{position:relative;box-sizing:border-box;width:min(580px,100%);max-height:82vh;overflow:auto;padding:22px 24px;border:1px solid var(--qd-border-strong);border-radius:14px;background:var(--qd-surface);color:var(--qd-ink);box-shadow:var(--qd-shadow);animation:qd-modal-in .16s cubic-bezier(.22,1,.36,1)}
    .qd-modal>p{color:var(--qd-ink-2)}
    .qd-modal-close{position:absolute;right:18px;top:16px}
    .qd-modal ul,.qd-modal ol{padding:0;margin:20px 0;list-style:none}
    .qd-modal li{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--qd-border)}
    .qd-modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:20px;flex-wrap:wrap}
    .qd-progress-overview{display:flex;align-items:center;gap:16px;margin:0}
    .qd-progress-ring{position:relative;display:grid;width:84px;height:84px;flex:none;place-items:center}
    .qd-progress-ring svg{width:84px;height:84px;transform:rotate(-90deg)}
    .qd-progress-ring circle{fill:none;stroke-width:8}
    .qd-ring-track{stroke:var(--qd-track)}
    .qd-ring-value{stroke:var(--qd-accent);stroke-linecap:round;stroke-dasharray:251.33;transition:stroke-dashoffset 1.1s cubic-bezier(.16,1,.3,1)}
    .qd-progress-ring span{position:absolute;color:var(--qd-ink);font-variant-numeric:tabular-nums}
    .qd-progress-ring strong{font-size:21px;letter-spacing:-.05em}
    .qd-progress-ring small{color:var(--qd-muted);font-size:11.5px}
    .qd-progress-copy{min-width:0;flex:1}
    .qd-progress-count{margin:0 0 8px;color:var(--qd-ink-2);font-size:13px;font-variant-numeric:tabular-nums}
    .qd-progress-bar{height:8px;border-radius:99px;background:var(--qd-track);overflow:hidden}
    .qd-progress-bar i{display:block;height:100%;border-radius:inherit;background:var(--qd-accent);transition:width .7s cubic-bezier(.16,1,.3,1)}
    .qd-progress-percent{margin:6px 0 0;color:var(--qd-muted);font-size:12px;font-variant-numeric:tabular-nums}
    .qd-notice{box-sizing:border-box;display:flex;align-items:center;height:40px;margin:0;padding:8px 12px;border:1px solid var(--qd-notice-border);border-radius:8px;background:var(--qd-notice-bg);overflow:hidden;color:var(--qd-notice-ink);font-size:12.5px;font-weight:550;transition:opacity .2s ease}
    .qd-modal>p.qd-notice-error{display:block;height:64px;overflow:auto;white-space:normal;color:var(--qd-error-ink);background:var(--qd-error-bg);border:1px solid var(--qd-error-border)}
    .qd-notice-empty{visibility:hidden;opacity:0}
    .qd-progress{box-sizing:border-box;height:min(548px,calc(90vh - 36px));max-height:none;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:18px 34px 40px 104px 40px 24px minmax(0,1fr) 44px;gap:4px;overflow:hidden}
    .qd-progress.qd-has-error{grid-template-rows:18px 34px 40px 104px 64px 24px minmax(0,1fr) 44px}
    .qd-progress.qd-review-progress{grid-template-rows:18px 34px 40px 24px minmax(0,1fr) 44px}
    .qd-progress.qd-review-progress .qd-current,.qd-progress.qd-review-progress .qd-progress-overview{display:none}
    [hidden]{display:none!important}
    .qd-progress .qd-eyebrow{align-self:start}
    .qd-progress h2{min-width:0;margin:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .qd-current{box-sizing:border-box;display:flex;align-items:center;gap:8px;min-width:0;height:38px;margin:0;padding:0 12px;border:1px solid var(--qd-border);border-radius:8px;background:var(--qd-inset);color:var(--qd-ink);font-size:13px;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;opacity:1;transition:opacity .13s ease}
    .qd-current::before{content:"";width:7px;height:7px;flex:none;border-radius:50%;background:var(--qd-accent);animation:qd-pulse 1.4s ease-in-out infinite}
    .qd-current-placeholder{visibility:hidden}
    .qd-current-changing{opacity:0}
    .qd-progress-overview{align-self:center}
    .qd-progress h3{align-self:end;margin:0;font-size:11px;font-weight:700;color:var(--qd-muted);text-transform:uppercase;letter-spacing:.08em}
    .qd-progress ol{display:flex;min-height:0;flex-direction:column;justify-content:flex-start;margin:0;overflow:auto;padding-right:4px}
    .qd-progress ol li{box-sizing:border-box;min-height:44px;flex:none;justify-content:flex-start;align-items:center}
    .qd-progress ol li b{display:grid;width:24px;height:24px;flex:none;place-items:center;border-radius:50%;background:var(--qd-seq-bg);color:var(--qd-seq-ink);font-size:12px;font-variant-numeric:tabular-nums}
    .qd-progress .qd-live-list{position:relative;overflow:hidden;padding-right:0}
    .qd-progress .qd-live-list .qd-upcoming{height:44px;min-height:44px;opacity:1;will-change:transform,opacity}
    .qd-progress .qd-live-list .qd-upcoming[data-queue-depth="1"]{opacity:.75}
    .qd-progress .qd-live-list .qd-upcoming[data-queue-depth="2"]{opacity:.5}
    .qd-progress .qd-live-list .qd-upcoming span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--qd-ink)}
    .qd-progress .qd-live-list .qd-queue-leaving{position:absolute!important;z-index:1;top:0;right:0;left:0;pointer-events:none}
    .qd-review-progress .qd-review-list{margin:0;overflow:auto;padding-right:4px}
    .qd-review-progress .qd-review-list .qd-review-row{flex:none}
    .qd-review-progress .qd-review-row span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--qd-ink)}
    .qd-review-progress .qd-review-row .qd-text{margin-left:auto;flex:none}
    .qd-queue-placeholder{visibility:hidden}
    .qd-progress .qd-modal-actions{align-self:end;display:flex;min-height:44px;margin:0}
    .qd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
    #qd-fab{pointer-events:auto;position:fixed;right:24px;bottom:24px;display:flex;align-items:center;gap:8px;border:1px solid #cbd5e1;border-radius:999px;padding:9px 14px;color:#0f172a;background:rgba(255,255,255,.96);box-shadow:0 10px 28px rgba(15,23,42,.14);font:650 13px/1 Inter,ui-sans-serif,system-ui,sans-serif;cursor:pointer}
    #qd-fab svg{display:block;color:#1d4ed8}
    #qd-fab i{display:grid;place-items:center;font-style:normal;color:#526074}
    #qd-fab:hover,#qd-fab:focus-visible{border-color:#1d4ed8;outline:2px solid #1d4ed8;outline-offset:2px}
    #qd-fab:active{transform:scale(.97)}
    #qd-fab.qd-fab-dark{color:#f1f5f9;background:rgba(22,25,32,.96);border-color:#363d4d;box-shadow:0 12px 32px rgba(0,0,0,.48)}
    #qd-fab.qd-fab-dark svg{color:#60a5fa}
    #qd-fab.qd-fab-dark i{color:#8e99ad}
    #qd-fab.qd-fab-violet{color:#f4f3ff;background:rgba(24,22,40,.96);border-color:#413b66;box-shadow:0 12px 32px rgba(7,5,20,.56)}
    #qd-fab.qd-fab-violet svg{color:#a5b4fc}
    #qd-fab.qd-fab-violet i{color:#9b95bf}
    @media(max-width:760px){.qd-shell{inset:10px;max-width:calc(100% - 20px)}.qd-progress{height:min(548px,calc(90vh - 20px));min-height:0}.qd-search{min-width:120px}.qd-items.qd-list.qd-density-3,.qd-items.qd-list.qd-density-4{grid-template-columns:repeat(2,minmax(0,1fr))}#qd-fab{right:14px;bottom:14px}.qd-toolbar{gap:8px;flex-wrap:wrap}.qd-selection-hint{margin-left:0;white-space:normal}.qd-items.qd-visual{grid-template-columns:minmax(0,1fr)}.qd-header,.qd-toolbar,.qd-footer,.qd-meta{padding-left:16px;padding-right:16px}.qd-items{padding-left:16px;padding-right:16px}.qd-load-notice{margin-left:16px;margin-right:16px}.qd-footer{flex-wrap:wrap}}
    @media(prefers-reduced-motion:reduce){.qd-shell,.qd-modal,.qd-rescan.is-scanning svg,.qd-scanning-state svg,.qd-current::before{animation:none!important}.qd-icon,.qd-rescan,.qd-segment button,.qd-density button,.qd-card,.qd-check,.qd-primary,.qd-secondary,.qd-danger,.qd-ring-value,.qd-progress-bar i,.qd-notice,.qd-current{transition:none!important}.qd-card:hover,.qd-card:active,.qd-icon:active,.qd-rescan:active,.qd-primary:active,.qd-secondary:active,.qd-danger:active,#qd-fab:active{transform:none!important}}
  `;
  }
})();
