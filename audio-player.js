// Аудио плеер для фонового воспроизведения 8D Audio
console.log('🎵 Audio Player загружен');

class Audio8DPlayer {
  constructor() {
    this.audioPlayer = document.getElementById('audioPlayer');
    this.audioContext = null;
    this.source = null;
    this.nodes = {};
    this.animationId = null;
    this.enabled = false;
    this.initialized = false;
    
    // Параметры 8D эффекта
    this.angle = 0;
    this.speed = 0.05;
    this.depth = 1;
    this.elevation = 0;
    this.distance = 1;
    this.reverbLevel = 0.5;
    this.masterVolume = 1;
    
    this.videoData = null;
    
    this.init();
  }
  
  async init() {
    try {
      // Создаем AudioContext
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      // Создаем аудио цепочку
      this.createAudioChain();
      
      this.initialized = true;
      console.log('✅ Audio 8D Player инициализирован');
      
      // Уведомляем background script о готовности
      chrome.runtime.sendMessage({ type: 'AUDIO_PLAYER_READY' });
      
    } catch (error) {
      console.error('❌ Ошибка инициализации Audio Player:', error);
    }
  }
  
  createAudioChain() {
    // Входной узел
    this.nodes.input = this.audioContext.createGain();
    
    // 3D пространственный звук
    this.nodes.panner = this.audioContext.createPanner();
    this.nodes.panner.panningModel = 'HRTF';
    this.nodes.panner.distanceModel = 'inverse';
    this.nodes.panner.refDistance = 1;
    this.nodes.panner.maxDistance = 10000;
    this.nodes.panner.rolloffFactor = 1;
    this.nodes.panner.coneInnerAngle = 360;
    this.nodes.panner.coneOuterAngle = 0;
    this.nodes.panner.coneOuterGain = 0;
    
    // Реверберация
    this.nodes.convolver = this.audioContext.createConvolver();
    this.nodes.reverbGain = this.audioContext.createGain();
    this.nodes.reverbGain.gain.value = this.reverbLevel;
    
    // Мастер громкость
    this.nodes.masterGain = this.audioContext.createGain();
    this.nodes.masterGain.gain.value = this.masterVolume;
    
    // Подключение цепочки
    this.nodes.input.connect(this.nodes.panner);
    this.nodes.panner.connect(this.nodes.masterGain);
    this.nodes.panner.connect(this.nodes.convolver);
    this.nodes.convolver.connect(this.nodes.reverbGain);
    this.nodes.reverbGain.connect(this.nodes.masterGain);
    this.nodes.masterGain.connect(this.audioContext.destination);
    
    // Создаем импульсную характеристику для реверберации
    this.createReverbImpulse();
  }
  
  createReverbImpulse() {
    const length = this.audioContext.sampleRate * 2; // 2 секунды
    const impulse = this.audioContext.createBuffer(2, length, this.audioContext.sampleRate);
    
    for (let channel = 0; channel < 2; channel++) {
      const channelData = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2);
        channelData[i] = (Math.random() * 2 - 1) * decay * 0.1;
      }
    }
    
    this.nodes.convolver.buffer = impulse;
  }
  
  async loadAudio(audioUrl) {
    try {
      console.log('🎵 Загрузка аудио:', audioUrl);
      
      // Отключаем старый источник если есть
      if (this.source) {
        try { this.source.disconnect(); } catch (e) {}
        this.source = null;
      }
      
      this.audioPlayer.src = audioUrl;
      this.audioPlayer.load();
      
      // Ждем готовности аудио
      await new Promise((resolve, reject) => {
        this.audioPlayer.addEventListener('canplaythrough', resolve, { once: true });
        this.audioPlayer.addEventListener('error', (e) => reject(new Error('Audio load error')), { once: true });
        setTimeout(() => reject(new Error('Timeout loading audio')), 10000);
      });
      
      // Создаем MediaElementSource и подключаем к цепочке
      if (!this.source) {
        this.source = this.audioContext.createMediaElementSource(this.audioPlayer);
        this.source.connect(this.nodes.input);
        console.log('✅ MediaElementSource создан и подключен');
      }
      
    } catch (error) {
      console.error('❌ Ошибка загрузки аудио:', error);
      throw error;
    }
  }
  
  async play() {
    try {
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }
      
      await this.audioPlayer.play();
      this.enabled = true;
      this.animate();
      this.setupMediaSession(this.videoData);
      this.updateStatus('Воспроизведение...');
      
      console.log('▶️ Воспроизведение начато');
      
    } catch (error) {
      console.error('❌ Ошибка воспроизведения:', error);
      throw error;
    }
  }
  
  pause() {
    this.audioPlayer.pause();
    this.enabled = false;
    this.updateStatus('Пауза');
    
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    
    console.log('⏸️ Воспроизведение приостановлено');
  }
  
  stop() {
    this.audioPlayer.pause();
    this.audioPlayer.currentTime = 0;
    this.enabled = false;
    this.updateStatus('Остановлено');
    
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    
    console.log('⏹️ Воспроизведение остановлено');
  }
  
  animate() {
    if (!this.enabled || !this.nodes.panner) return;
    
    this.angle += this.speed;
    
    // 3D позиционирование
    const x = Math.sin(this.angle) * this.depth * this.distance;
    const z = Math.cos(this.angle) * this.depth * this.distance;
    const y = Math.sin(this.angle * 0.5) * this.elevation;
    
    if (this.nodes.panner.positionX) {
      this.nodes.panner.positionX.value = x;
      this.nodes.panner.positionY.value = y;
      this.nodes.panner.positionZ.value = z;
    } else {
      this.nodes.panner.setPosition(x, y, z);
    }
    
    this.animationId = requestAnimationFrame(() => this.animate());
  }
  
  updateStatus(text) {
    const statusElement = document.getElementById('status');
    if (statusElement) {
      statusElement.textContent = text;
    }
  }
  
  setupMediaSession(videoData) {
    if (!('mediaSession' in navigator)) return;
    
    navigator.mediaSession.metadata = new MediaMetadata({
      title: videoData?.title || 'YouTube 8D Audio',
      artist: videoData?.channel || 'YouTube',
      album: '8D Audio Experience',
      artwork: [
        { src: videoData?.thumbnail || '../icon.png', sizes: '96x96', type: 'image/png' },
        { src: videoData?.thumbnail || '../icon.png', sizes: '128x128', type: 'image/png' },
        { src: videoData?.thumbnail || '../icon.png', sizes: '256x256', type: 'image/png' }
      ]
    });
    
    navigator.mediaSession.setActionHandler('play', async () => {
      await this.play();
    });
    
    navigator.mediaSession.setActionHandler('pause', () => {
      this.pause();
    });
    
    navigator.mediaSession.setActionHandler('stop', () => {
      this.stop();
    });
    
    navigator.mediaSession.playbackState = 'playing';
  }
  
  // Методы управления параметрами
  setSpeed(speed) {
    this.speed = speed;
  }
  
  setDepth(depth) {
    this.depth = depth;
  }
  
  setElevation(elevation) {
    this.elevation = elevation;
  }
  
  setDistance(distance) {
    this.distance = distance;
  }
  
  setReverb(level) {
    this.reverbLevel = level;
    if (this.nodes.reverbGain) {
      this.nodes.reverbGain.gain.value = level;
    }
  }
  
  setMaster(level) {
    this.masterVolume = level;
    if (this.nodes.masterGain) {
      this.nodes.masterGain.gain.value = level;
    }
  }
  
  setVolume(volume) {
    this.audioPlayer.volume = volume;
  }
  
  getCurrentTime() {
    return this.audioPlayer.currentTime;
  }
  
  getDuration() {
    return this.audioPlayer.duration;
  }
  
  isPaused() {
    return this.audioPlayer.paused;
  }
}

// Создаем глобальный экземпляр
let audioPlayer = null;

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
  audioPlayer = new Audio8DPlayer();
  
  // Настройка кнопок
  const playBtn = document.getElementById('playBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const stopBtn = document.getElementById('stopBtn');
  
  playBtn.addEventListener('click', () => {
    if (audioPlayer) {
      audioPlayer.play();
    }
  });
  
  pauseBtn.addEventListener('click', () => {
    if (audioPlayer) {
      audioPlayer.pause();
    }
  });
  
  stopBtn.addEventListener('click', () => {
    if (audioPlayer) {
      audioPlayer.stop();
    }
  });
});

// Обработчик сообщений от background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('📨 Audio Player получил сообщение:', message.type);
  
  if (!audioPlayer) {
    sendResponse({ success: false, error: 'Audio player not initialized' });
    return false;
  }
  
  const respond = (result) => {
    try { sendResponse(result); } catch (e) {}
  };
  
  switch (message.type) {
    case 'LOAD_AUDIO':
      audioPlayer.videoData = message.videoData || null;
      audioPlayer.loadAudio(message.audioUrl).then(() => {
        respond({ success: true });
      }).catch(error => {
        respond({ success: false, error: error.message });
      });
      return true;
      
    case 'PLAY_AUDIO':
      audioPlayer.play().then(() => {
        respond({ success: true });
      }).catch(error => {
        respond({ success: false, error: error.message });
      });
      return true;
      
    case 'PAUSE_AUDIO':
      audioPlayer.pause();
      respond({ success: true });
      return false;
      
    case 'STOP_AUDIO':
      audioPlayer.stop();
      respond({ success: true });
      return false;
      
    case 'SET_SPEED':
      audioPlayer.setSpeed(message.speed);
      respond({ success: true });
      return false;
      
    case 'SET_DEPTH':
      audioPlayer.setDepth(message.depth);
      respond({ success: true });
      return false;
      
    case 'SET_ELEVATION':
      audioPlayer.setElevation(message.elevation);
      respond({ success: true });
      return false;
      
    case 'SET_DISTANCE':
      audioPlayer.setDistance(message.distance);
      respond({ success: true });
      return false;
      
    case 'SET_REVERB':
      audioPlayer.setReverb(message.reverb);
      respond({ success: true });
      return false;
      
    case 'SET_MASTER':
      audioPlayer.setMaster(message.master);
      respond({ success: true });
      return false;
      
    case 'SET_VOLUME':
      audioPlayer.setVolume(message.volume);
      respond({ success: true });
      return false;
      
    case 'GET_STATUS':
      respond({
        success: true,
        isPlaying: !audioPlayer.isPaused(),
        currentTime: audioPlayer.getCurrentTime(),
        duration: audioPlayer.getDuration()
      });
      return false;
      
    default:
      respond({ success: false, error: 'Unknown message type' });
      return false;
  }
});

console.log('✅ Audio Player готов');
