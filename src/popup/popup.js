const status = document.getElementById('status');
const openButton = document.getElementById('open');
const providerBadge = document.getElementById('provider-badge');
const message = (key, substitutions) => chrome.i18n.getMessage(key, substitutions) || key;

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

document.documentElement.lang = chrome.i18n.getUILanguage?.() || 'en';
document.querySelectorAll('[data-i18n]').forEach((element) => {
  element.textContent = message(element.dataset.i18n);
});

chrome.tabs?.query({ active: true, currentWindow: true }).then(([tab]) => {
  const provider = detectProvider(tab?.url || '');
  if (provider && providerBadge) {
    providerBadge.textContent = provider;
    providerBadge.hidden = false;
  }
}).catch(() => {});

openButton.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !detectProvider(tab.url || '')) {
    status.textContent = message('popupUnsupported');
    return;
  }
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'quickdel:open' });
    window.close();
  } catch {
    status.textContent = message('popupReload');
  }
});
