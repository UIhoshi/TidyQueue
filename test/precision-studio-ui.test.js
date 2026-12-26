const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const content = fs.readFileSync(path.join(root, 'src', 'content', 'content.js'), 'utf8');
const popupHtml = fs.readFileSync(path.join(root, 'src', 'popup', 'popup.html'), 'utf8');
const popupJs = fs.readFileSync(path.join(root, 'src', 'popup', 'popup.js'), 'utf8');

test('popup exposes status card, reload action, and supported sites strip', () => {
  assert.match(popupHtml, /id="status-card"/);
  assert.match(popupHtml, /id="reload-tab"/);
  assert.match(popupHtml, /class="supported-sites"/);
  assert.match(popupJs, /chrome\.tabs\.reload\(activeTabId\)/);
  assert.match(popupJs, /openButton\.disabled = true/);
});

test('control center implements rescan, re-entrancy lock, invert selection, hidden-selected indicator, and conditional age filter', () => {
  assert.match(content, /let activeScanPromise = null;/);
  assert.match(content, /async function rescan\(\)/);
  assert.match(content, /data-action="rescan"/);
  assert.match(content, /data-action="invert-visible"/);
  assert.match(content, /data-ui="hidden-selected"/);
  assert.match(content, /ageSelect\.disabled = !hasAgeData;/);
  assert.match(content, /t\('ageFilterUnavailable'\)/);
  assert.match(content, /t\('sidebarLoadHintTitleCopilot'\)/);
});

test('control center protects non-empty selections from outside clicks and clamps FAB on resize', () => {
  assert.match(content, /if \(state\.selected\.size > 0\) \{\s*showOutsideCloseGuard\(\);\s*return;\s*\}/);
  assert.match(content, /window\.addEventListener\('resize', clampFabPosition\)/);
});

test('review mode expands list height and live mode wires skip and back-to-list actions', () => {
  assert.match(content, /\.qd-progress\.qd-review-progress \.qd-current,\.qd-progress\.qd-review-progress \.qd-progress-overview\{display:none\}/);
  assert.match(content, /data-queue="skip" data-action="skip"/);
  assert.match(content, /data-queue="back-to-list" data-action="back-to-list"/);
  assert.match(content, /queue\?\.skipCurrent\?\.\(\)/);
  assert.match(content, /queueSafetyGuard\?\.beginExpectedNavigation\?\.\(\)/);
});
