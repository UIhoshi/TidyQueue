const status = document.getElementById('status');
const openButton = document.getElementById('open');
const reloadButton = document.getElementById('reload-tab');
const statusCard = document.getElementById('status-card');
const providerStatus = document.getElementById('provider-status');
const message = (key, substitutions) => chrome.i18n.getMessage(key, substitutions) || key;

let activeTabId = null;

function detectProvider(url = '') {
  if (/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(url)) return 'ChatGPT';
  if (/^https:\/\/gemini\.google\.com\/app(?:[/?#]|$)/.test(url)) return 'Gemini';
  if (/^https:\/\/(copilot\.com|copilot\.microsoft\.com)(?:[/?#]|$)/.test(url)) return 'Copilot';
  if (/^https:\/\/(perplexity\.ai|www\.perplexity\.ai)(?:[/?#]|$)/.test(url)) return 'Perplexity';
  if (/^https:\/\/(kimi\.ai|www\.kimi\.ai)(?:[/?#]|$)/.test(url)) return 'Kimi';
  if (/^https:\/\/(www\.google\.com|www\.google\.co\.jp)\/(search|ai)(?:[/?#]|$)/.test(url)) return 'Google Search';
  if (/^https:\/\/mail\.google\.com(?:[/?#]|$)/.test(url)) return 'Gmail';
  return null;
}

function setStatusState(kind, labelText) {
  if (statusCard) {
    statusCard.classList.remove('is-ready', 'is-unsupported', 'is-warning');
    statusCard.classList.add(kind);
  }
  if (providerStatus) providerStatus.textContent = labelText;
}

document.documentElement.lang = chrome.i18n.getUILanguage?.() || 'en';
document.querySelectorAll('[data-i18n]').forEach((element) => {
  element.textContent = message(element.dataset.i18n);
});

chrome.tabs?.query({ active: true, currentWindow: true }).then(([tab]) => {
  activeTabId = tab?.id ?? null;
  const provider = detectProvider(tab?.url || '');
  if (provider) {
    setStatusState('is-ready', message('popupReady', [provider]));
    openButton.disabled = false;
  } else {
    setStatusState('is-unsupported', message('popupUnsupportedTitle'));
    status.textContent = message('popupUnsupported');
    openButton.disabled = true;
  }
}).catch(() => {});

openButton.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id ?? activeTabId;
  if (!tab?.id || !detectProvider(tab.url || '')) {
    setStatusState('is-unsupported', message('popupUnsupportedTitle'));
    status.textContent = message('popupUnsupported');
    openButton.disabled = true;
    return;
  }
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'quickdel:open' });
    window.close();
  } catch {
    setStatusState('is-warning', message('popupUnsupportedTitle'));
    status.textContent = message('popupReload');
    if (reloadButton) reloadButton.hidden = false;
  }
});

reloadButton?.addEventListener('click', async () => {
  if (activeTabId === null) return;
  try {
    await chrome.tabs.reload(activeTabId);
  } finally {
    window.close();
  }
});
