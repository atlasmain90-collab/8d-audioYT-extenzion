// Background Service Worker
console.log('Background loaded');

let backgroundModeTabId = null;

chrome.runtime.onInstalled.addListener(() => {
  console.log('Extension installed');
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background message:', message.type);

  switch (message.type) {
    case 'ENABLE_BACKGROUND_MODE':
      enableBackgroundMode(message.tabId).then(() => {
        sendResponse({ success: true });
      }).catch(err => {
        console.error('Background mode error:', err);
        sendResponse({ success: false, error: err.message });
      });
      return true;

    case 'DISABLE_BACKGROUND_MODE':
      disableBackgroundMode().then(() => {
        sendResponse({ success: true });
      }).catch(err => {
        sendResponse({ success: false, error: err.message });
      });
      return true;

    case 'UPDATE_OFFSCREEN_SETTINGS':
      if (backgroundModeTabId) {
        chrome.runtime.sendMessage({
          type: 'OFFSCREEN_UPDATE',
          settings: message.settings
        }).catch(() => {});
      }
      sendResponse({ success: true });
      break;

    case 'GET_BACKGROUND_STATUS':
      sendResponse({ active: !!backgroundModeTabId });
      break;

    default:
      sendResponse({ success: false, error: 'Unknown' });
  }
  return true;
});

async function enableBackgroundMode(tabId) {
  if (!tabId) throw new Error('No tab ID');

  // Попытка 1: Offscreen + tabCapture
  try {
    if (chrome.tabCapture && chrome.tabCapture.getMediaStreamId) {
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });

      const contexts = await chrome.runtime.getContexts({ contextType: 'OFFSCREEN_DOCUMENT' });
      if (contexts.length === 0) {
        await chrome.offscreen.createDocument({
          url: 'offscreen.html',
          reasons: ['AUDIO_PLAYBACK'],
          justification: 'Background 8D audio playback'
        });
        await new Promise(r => setTimeout(r, 300));
      }

      const settings = await new Promise(resolve => {
        chrome.storage.sync.get(['speed', 'depth', 'elevation', 'distance', 'reverb', 'master', 'eq'], resolve);
      });

      await chrome.runtime.sendMessage({
        type: 'OFFSCREEN_START',
        streamId: streamId,
        settings: settings
      });

      backgroundModeTabId = tabId;
      console.log('Background mode via offscreen, tab:', tabId);
      return;
    }
  } catch (err) {
    console.warn('Offscreen approach failed:', err.message);
  }

  // Попытка 2: Fallback — content script с setInterval
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'ENABLE_BACKGROUND_MODE' });
    backgroundModeTabId = tabId;
    console.log('Background mode via content script fallback, tab:', tabId);
  } catch (err) {
    console.error('Content script fallback also failed:', err.message);
    throw err;
  }
}

async function disableBackgroundMode() {
  // Останавливаем offscreen если есть
  try {
    chrome.runtime.sendMessage({ type: 'OFFSCREEN_STOP' }).catch(() => {});
    const contexts = await chrome.runtime.getContexts({ contextType: 'OFFSCREEN_DOCUMENT' });
    if (contexts.length > 0) {
      await chrome.offscreen.closeDocument();
    }
  } catch (e) {}

  // Останавливаем content script fallback если есть
  if (backgroundModeTabId) {
    try {
      await chrome.tabs.sendMessage(backgroundModeTabId, { type: 'DISABLE_BACKGROUND_MODE' });
    } catch (e) {}
  }

  backgroundModeTabId = null;
  console.log('Background mode disabled');
}

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === backgroundModeTabId) {
    disableBackgroundMode();
  }
});

chrome.runtime.onSuspend.addListener(() => {
  disableBackgroundMode();
});

console.log('Background initialized');
