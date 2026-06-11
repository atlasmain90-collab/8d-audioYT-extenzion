// Мост между content script и background service worker для фонового воспроизведения
console.log('🌉 Background Audio Bridge загружен');

class BackgroundAudioBridge {
  constructor() {
    this.isBackgroundMode = false;
    this.currentVideoData = null;
    this.audioSettings = {};
    this.init();
  }
  
  init() {
    // Слушаем сообщения от основного процессора
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'UPDATE_BACKGROUND_SETTINGS') {
        this.updateBackgroundSettings(message.settings);
        sendResponse({success: true});
      }
      return true;
    });
    
    // Слушаем изменения в настройках аудио
    this.setupAudioSettingsListener();
    
    console.log('✅ Background Audio Bridge инициализирован');
  }
  
  // Включение фонового режима
  async enableBackgroundMode() {
    try {
      console.log('🎵 Включение фонового режима...');
      
      // Получаем данные о текущем видео
      const videoData = this.extractVideoData();
      if (!videoData) {
        console.log('❌ Не удалось получить данные о видео');
        return;
      }
      
      this.currentVideoData = videoData;
      this.isBackgroundMode = true;
      
      // Отправляем данные в background page
      chrome.runtime.sendMessage({
        type: 'START_BACKGROUND_AUDIO',
        videoData: videoData
      }, (response) => {
        if (response && response.success) {
          console.log('✅ Фоновый режим включен');
          this.updateUI(true);
        } else {
          console.log('❌ Ошибка включения фонового режима');
        }
      });
      
    } catch (error) {
      console.error('❌ Ошибка включения фонового режима:', error);
    }
  }
  
  // Отключение фонового режима
  disableBackgroundMode() {
    try {
      console.log('🛑 Отключение фонового режима...');
      
      this.isBackgroundMode = false;
      this.currentVideoData = null;
      
      // Отправляем команду остановки в background page
      chrome.runtime.sendMessage({
        type: 'STOP_BACKGROUND_AUDIO'
      }, (response) => {
        if (response && response.success) {
          console.log('✅ Фоновый режим отключен');
          this.updateUI(false);
        }
      });
      
    } catch (error) {
      console.error('❌ Ошибка отключения фонового режима:', error);
    }
  }
  
  // Извлечение данных о видео
  extractVideoData() {
    try {
      const video = document.querySelector('video');
      if (!video) return null;
      
      // Получаем информацию о видео из YouTube API или DOM
      const videoTitle = document.querySelector('h1.title, .ytd-video-primary-info-renderer h1')?.textContent || 'YouTube Video';
      const channelName = document.querySelector('#owner-name a, .ytd-channel-name a')?.textContent || 'YouTube Channel';
      const thumbnail = document.querySelector('video')?.poster || '';
      
      // Получаем URL видео
      const videoUrl = video.src || video.currentSrc || '';
      const videoId = this.extractVideoId(videoUrl);
      
      return {
        videoId: videoId,
        title: videoTitle,
        channel: channelName,
        thumbnail: thumbnail,
        audioUrl: videoUrl,
        duration: video.duration || 0,
        currentTime: video.currentTime || 0
      };
      
    } catch (error) {
      console.error('❌ Ошибка извлечения данных о видео:', error);
      return null;
    }
  }
  
  // Извлечение ID видео из URL
  extractVideoId(url) {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/);
    return match ? match[1] : null;
  }
  
  // Настройка слушателя изменений настроек аудио
  setupAudioSettingsListener() {
    // Слушаем изменения в настройках от основного процессора
    const originalSetSpeed = window.audioProcessor?.setSpeed;
    const originalSetDepth = window.audioProcessor?.setDepth;
    const originalSetReverb = window.audioProcessor?.setReverb;
    const originalSetMaster = window.audioProcessor?.setMaster;
    
    if (originalSetSpeed) {
      window.audioProcessor.setSpeed = (speed) => {
        originalSetSpeed.call(window.audioProcessor, speed);
        this.audioSettings.speed = speed;
        this.syncSettingsToBackground();
      };
    }
    
    if (originalSetDepth) {
      window.audioProcessor.setDepth = (depth) => {
        originalSetDepth.call(window.audioProcessor, depth);
        this.audioSettings.depth = depth;
        this.syncSettingsToBackground();
      };
    }
    
    if (originalSetReverb) {
      window.audioProcessor.setReverb = (reverb) => {
        originalSetReverb.call(window.audioProcessor, reverb);
        this.audioSettings.reverb = reverb;
        this.syncSettingsToBackground();
      };
    }
    
    if (originalSetMaster) {
      window.audioProcessor.setMaster = (master) => {
        originalSetMaster.call(window.audioProcessor, master);
        this.audioSettings.master = master;
        this.syncSettingsToBackground();
      };
    }
  }
  
  // Синхронизация настроек с фоновым воспроизведением
  syncSettingsToBackground() {
    if (!this.isBackgroundMode) return;
    
    chrome.runtime.sendMessage({
      type: 'UPDATE_AUDIO_SETTINGS',
      settings: this.audioSettings
    });
  }
  
  // Обновление настроек фонового воспроизведения
  updateBackgroundSettings(settings) {
    this.audioSettings = { ...this.audioSettings, ...settings };
    this.syncSettingsToBackground();
  }
  
  // Обновление UI
  updateUI(isBackgroundMode) {
    // Отправляем сообщение в popup для обновления интерфейса
    chrome.runtime.sendMessage({
      type: 'UPDATE_BACKGROUND_UI',
      isBackgroundMode: isBackgroundMode
    });
  }
  
  // Получение статуса фонового воспроизведения
  async getBackgroundStatus() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({
        type: 'GET_BACKGROUND_STATUS'
      }, (response) => {
        resolve(response || { isPlaying: false, hasAudio: false });
      });
    });
  }
}

// Инициализация моста
let backgroundAudioBridge = null;

// Ждем загрузки основного процессора
const initBridge = () => {
  if (window.audioProcessor) {
    backgroundAudioBridge = new BackgroundAudioBridge();
    console.log('✅ Background Audio Bridge подключен к основному процессору');
  } else {
    setTimeout(initBridge, 1000);
  }
};

// Запускаем инициализацию
initBridge();

// Экспортируем для использования в других скриптах
window.BackgroundAudioBridge = BackgroundAudioBridge;
