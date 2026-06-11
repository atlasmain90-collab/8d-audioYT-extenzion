class Audio8DProcessor {
  constructor() {
    this.audioCtx = null;
    this.source = null;
    this.nodes = {};
    this.animationId = null;
    this.enabled = false;
    this.initialized = false;
    this.video = null;
    
    this.angle = 0;
    this.speed = 0.05;
    this.depth = 1;
    this.elevation = 0;
    this.distance = 1;
    
    this.reverbLevel = 0.5;
    this.bassBoost = 0;
    this.trebleBoost = 0;
    this.chorusLevel = 0;
    this.delayLevel = 0;

    // Новые эффекты параметры
    this.distortionAmount = 0;
    this.flangerDepth = 0;
    this.flangerRate = 0.5;
    this.autotuneAmount = 0; // упрощённый питч-шифт микс
    this.amplifierGain = 1;
    this.bitcrusherBits = 16;
    this.vinylLevel = 0;
    
    this.eqBands = new Array(10).fill(0);
    this.eqFrequencies = [60, 170, 350, 1000, 3500, 5000, 10000, 12000, 14000, 16000];
    
    this.useSofaHRTF = false;
    this.sofaParser = null;
    this.currentHRTF = null;
    this.hrtfConvolvers = { left: null, right: null };
    this.backgroundMode = false;
    this._bgInterval = null;
    this._bgResumeInterval = null;
    this.tryInitialize();
  }
  
  async tryInitialize() {
    console.log('🔄 Начало tryInitialize');
    console.log('🌐 URL:', window.location.href);
    console.log('📄 readyState:', document.readyState);
    if (document.readyState !== 'complete') {
      console.log('⏳ Ожидание загрузки страницы...');
      window.addEventListener('load', () => this.tryInitialize());
      return;
    }
    
    const waitForVideo = () => {
      console.log('🔍 Поиск видео элемента...');
      
      const video = this.findYouTubeVideo();
      if (video) {
        const contentType = this.detectContentType();
        const isReady = contentType === 'shorts' ? 
          (video.readyState >= 1 && video.currentTime >= 0) :
          (video.readyState >= 2);
        
        console.log('🎥 Видео элемент найден!');
        console.log('📊 Детали видео:');
        console.log('  - src:', video.src || video.currentSrc || 'нет src');
        console.log('  - readyState:', video.readyState);
        console.log('  - currentTime:', video.currentTime);
        console.log('  - duration:', video.duration);
        console.log('  - paused:', video.paused);
        console.log('  - muted:', video.muted);
        console.log('  - volume:', video.volume);
        console.log('  - contentType:', contentType);
        console.log('  - isReady:', isReady);
        
        if (isReady) {
          this.video = video;
          console.log('✅ Видео готово для инициализации!');
          
          this.addVideoEventListeners(video, contentType);
          
          this.initializeAudio();
        } else {
          console.log(`⏳ Ожидание загрузки ${contentType} видео... Ready State: ${video.readyState}`);
          
          if (contentType === 'shorts' && video.readyState === 0) {
            console.log('🚀 Запуск принудительной загрузки Shorts...');
            this.tryForceLoadShorts(video);
          }
          
          if (contentType === 'shorts') {
            this.addVideoEventListeners(video, contentType);
          }
          
          setTimeout(waitForVideo, 500);
        }
      } else {
        console.log('❌ Видео элемент не найден');
        console.log('🔍 Проверяем DOM:');
        console.log('  - videos:', document.querySelectorAll('video').length);
        console.log('  - players:', document.querySelectorAll('#player').length);
        console.log('  - shorts:', document.querySelectorAll('ytd-shorts').length);
        setTimeout(waitForVideo, 1000);
      }
    };
    
    waitForVideo();
    
    // Также слушаем изменения в DOM
    const observer = new MutationObserver(() => {
      if (!this.initialized) {
        waitForVideo();
      }
    });
    
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    this.setupURLWatcher();
  }
  
  setupURLWatcher() {
    let currentUrl = window.location.href;
    
    // Следим за изменениями истории браузера
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;
    
    history.pushState = function() {
      originalPushState.apply(history, arguments);
      setTimeout(() => this.handleURLChange(), 100);
    }.bind(this);
    
    history.replaceState = function() {
      originalReplaceState.apply(history, arguments);
      setTimeout(() => this.handleURLChange(), 100);
    }.bind(this);
    
    // Слушаем события popstate
    window.addEventListener('popstate', () => {
      setTimeout(() => this.handleURLChange(), 100);
    });
    
    // Дополнительно отслеживаем через интервал для надёжности
    setInterval(() => {
      if (currentUrl !== window.location.href) {
        currentUrl = window.location.href;
        this.handleURLChange();
      }
    }, 1000);
  }
  
  handleURLChange() {
    const newContentType = this.detectContentType();
    console.log(`🌐 URL изменился, новый тип контента: ${newContentType}`);
    
    // Если инициализирован, но видео элемент изменился, переинициализируем
    if (this.initialized) {
      const newVideo = this.findYouTubeVideo();
      if (newVideo && newVideo !== this.video) {
        console.log('🔄 Обнаружен новый видео элемент, переинициализация...');
        this.reinitialize(newVideo);
      }
    } else {
      // Если не инициализирован, пытаемся найти и инициализировать
      const waitForVideo = () => {
        const video = this.findYouTubeVideo();
        if (video && video.readyState >= 2) {
          this.video = video;
          console.log('YouTube видео найдено после изменения URL:', video);
          console.log('Тип контента:', this.detectContentType());
          this.initializeAudio();
        } else {
          setTimeout(waitForVideo, 500);
        }
      };
      waitForVideo();
    }
  }
  
  async reinitialize(newVideo) {
    const wasEnabled = this.enabled;
    const currentSettings = {
      speed: this.speed,
      depth: this.depth,
      elevation: this.elevation,
      distance: this.distance,
      reverbLevel: this.reverbLevel,
      chorusLevel: this.chorusLevel,
      delayLevel: this.delayLevel,
      eqBands: [...this.eqBands],
      useSofaHRTF: this.useSofaHRTF
    };
    
    // Останавливаем текущий процессор
    this.stop();
    
    // Отключаем старые соединения
    if (this.source) {
      try {
        this.source.disconnect();
      } catch (e) {
        console.log('Источник уже отключен');
      }
    }
    
    // Обновляем видео элемент
    this.video = newVideo;
    this.initialized = false;
    
    // Переинициализируем с новым видео
    await this.initializeAudio();
    
    // Восстанавливаем настройки
    Object.assign(this, currentSettings);
    
    // Применяем настройки к новой аудио цепочке
    if (this.initialized) {
      this.setSpeed(currentSettings.speed);
      this.setDepth(currentSettings.depth);
      this.setElevation(currentSettings.elevation);
      this.setDistance(currentSettings.distance);
      this.setReverb(currentSettings.reverbLevel);
      this.setChorus(currentSettings.chorusLevel);
      this.setDelay(currentSettings.delayLevel);
      
      currentSettings.eqBands.forEach((gain, band) => {
        this.setEQBand(band, gain);
      });
      
      if (currentSettings.useSofaHRTF) {
        this.setSofaHRTF(true);
      }
    }
    
    // Возобновляем воспроизведение если было включено
    if (wasEnabled && this.initialized) {
      this.start();
    }
  }
  
  findYouTubeVideo() {
    console.log('🔍 Начинаем поиск видео элементов...');
    
    // Селекторы для разных типов YouTube контента
    const selectors = [
      'video',  // Обычный селектор
      '#player video',  // Обычные видео
      '.html5-video-player video',  // Плеер YouTube
      'ytd-shorts video',  // YouTube Shorts
      'ytd-reel-video-renderer video',  // Shorts в новом формате
      'ytd-shorts-player video',  // Новый селектор для Shorts плеера
      '#shorts-player video',  // Shorts через ID
      '[data-layer="4"] video',  // Shorts альтернативный селектор
      '.ytd-shorts video',  // Класс Shorts
      '.shortsPageVideoContainer video',  // Контейнер Shorts
    ];
    
    // Сначала найдём все видео элементы для диагностики
    const allVideos = document.querySelectorAll('video');
    console.log(`📺 Найдено видео элементов на странице: ${allVideos.length}`);
    
    allVideos.forEach((video, index) => {
      console.log(`📹 Видео ${index + 1}:`);
      console.log('  - src:', video.src || video.currentSrc || 'нет src');
      console.log('  - readyState:', video.readyState);
      console.log('  - currentTime:', video.currentTime);
      console.log('  - duration:', video.duration);
      console.log('  - paused:', video.paused);
      console.log('  - muted:', video.muted);
      console.log('  - volume:', video.volume);
      console.log('  - id:', video.id || 'нет id');
      console.log('  - className:', video.className || 'нет класса');
      console.log('  - parent:', video.parentElement?.tagName || 'нет родителя');
      console.log('  - parentClass:', video.parentElement?.className || 'нет класса родителя');
      
      // Проверяем, находится ли видео в области просмотра
      const rect = video.getBoundingClientRect();
      const isVisible = rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.left >= 0;
      console.log('  - видимо:', isVisible);
      console.log('  - размеры:', `${rect.width}x${rect.height}`);
      console.log('  - позиция:', `top: ${rect.top}, left: ${rect.left}`);
    });
    
    // Теперь попробуем найти видео через селекторы
    for (const selector of selectors) {
      console.log(`🎯 Пробуем селектор: ${selector}`);
      const video = document.querySelector(selector);
      if (video) {
        console.log(`✅ Видео найдено с селектором: ${selector}`);
        
        // Дополнительная проверка для Shorts
        const contentType = this.detectContentType();
        if (contentType === 'shorts') {
          // Для Shorts попробуем найти наиболее подходящее видео
          const shortsVideo = this.findBestShortsVideo(allVideos);
          if (shortsVideo && shortsVideo !== video) {
            console.log('🎯 Найдено более подходящее Shorts видео, используем его');
            return shortsVideo;
          }
        }
        
        return video;
      }
    }
    
    // Если ничего не найдено через селекторы, попробуем найти лучший вариант среди всех видео
    if (allVideos.length > 0) {
      console.log('🎯 Селекторы не сработали, ищем лучшее видео среди всех...');
      const bestVideo = this.findBestVideo(allVideos);
      if (bestVideo) {
        console.log('✅ Выбрано лучшее видео:', bestVideo);
        return bestVideo;
      }
    }
    
    console.log('❌ Видео элемент не найден ни одним способом');
    return null;
  }
  
  findBestShortsVideo(allVideos) {
    console.log('🎯 Поиск лучшего Shorts видео среди', allVideos.length, 'видео');
    
    // Приоритеты для Shorts видео:
    // 1. Видео с наибольшим размером (обычно основное)
    // 2. Видео с src или currentSrc
    // 3. Видео в состоянии готовности >= 1
    
    let bestVideo = null;
    let bestScore = -1;
    
    allVideos.forEach((video, index) => {
      const rect = video.getBoundingClientRect();
      let score = 0;
      
      // Размер видео (больше = лучше)
      score += rect.width * rect.height / 1000;
      
      // Есть источник
      if (video.src || video.currentSrc) score += 100;
      
      // Готовность к воспроизведению
      score += video.readyState * 10;
      
      // Видимость
      if (rect.width > 0 && rect.height > 0) score += 50;
      
      // Не заглушено
      if (!video.muted) score += 20;
      
      console.log(`📊 Видео ${index + 1} score:`, score);
      
      if (score > bestScore) {
        bestScore = score;
        bestVideo = video;
      }
    });
    
    console.log('🏆 Лучшее Shorts видео score:', bestScore);
    return bestVideo;
  }
  
  findBestVideo(allVideos) {
    console.log('🎯 Поиск лучшего видео среди', allVideos.length, 'видео');
    
    // Простая эвристика: выбираем видео с наибольшим размером и готовностью
    let bestVideo = null;
    let bestScore = -1;
    
    allVideos.forEach((video, index) => {
      const rect = video.getBoundingClientRect();
      let score = 0;
      
      // Размер видео
      score += rect.width * rect.height / 1000;
      
      // Готовность
      score += video.readyState * 20;
      
      // Есть источник
      if (video.src || video.currentSrc) score += 100;
      
      // Видимость
      if (rect.width > 0 && rect.height > 0) score += 30;
      
      console.log(`📊 Видео ${index + 1} score:`, score);
      
      if (score > bestScore) {
        bestScore = score;
        bestVideo = video;
      }
    });
    
    console.log('🏆 Лучшее видео score:', bestScore);
    return bestVideo;
  }
  
  detectContentType() {
    const url = window.location.href;
    if (url.includes('/shorts/')) {
      return 'shorts';
    } else if (url.includes('/watch')) {
      return 'video';
    } else {
      return 'unknown';
    }
  }
  
  async initializeAudio() {
    const video = this.video || this.findYouTubeVideo();
    if (!video || this.initialized) {
      if (!video) console.log("Отмена инициализации: видео не найдено.");
      if (this.initialized) console.log("Отмена инициализации: уже инициализирован.");
      return;
    }

    try {
      console.log('Начало инициализации 8D Audio...');

      // КРИТИЧЕСКИ ВАЖНО: Проверяем, что видео можно безопасно использовать
      if (video.readyState === 0) {
        console.log('⚠️ Видео не готово к инициализации (readyState=0), отложена на 500мс');
        setTimeout(() => this.tryInitialize(), 500); // Используем tryInitialize для повторного поиска
        return;
      }

      // Создаем AudioContext
      if (!this.audioCtx || this.audioCtx.state === 'closed') {
          this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          console.log(`Создан новый AudioContext в состоянии: ${this.audioCtx.state}`);
      }
      
      // Проверяем состояние AudioContext
      if (this.audioCtx.state === 'suspended') {
        console.log('⏳ AudioContext приостановлен, попытка возобновления...');
        this.audioCtx.resume().then(() => {
            console.log('AudioContext успешно возобновлен.');
            this.initializeAudio(); // Повторяем инициализацию после возобновления
        }).catch(e => console.error('Ошибка возобновления AudioContext:', e));
        return;
      }
      
      // БЕЗОПАСНОЕ создание источника аудио с проверкой ошибок
      try {
        // Проверяем, не привязан ли уже этот видео элемент к другому источнику
        if (video._mediaSourceNode) {
            console.log("⚠️ Этот видео элемент уже имеет MediaSourceNode. Переиспользуем его.");
            this.source = video._mediaSourceNode;
        } else {
            this.source = this.audioCtx.createMediaElementSource(video);
            video._mediaSourceNode = this.source; // Сохраняем ссылку на источник
            console.log('MediaElementSource создан успешно');
        }
      } catch (sourceError) {
        console.error('❌ Ошибка создания MediaElementSource:', sourceError);
        if (sourceError.name === 'InvalidStateError') {
             console.error('ПОЯСНЕНИЕ: Эта ошибка часто возникает, если у видео элемента еще нет источника (src).');
             this.cleanup();
             setTimeout(() => this.tryInitialize(), 1000);
        }
        return; 
      }
      
      // Создаем цепочку обработки аудио
      this.createAudioChain();
      console.log('Аудио цепочка создана');
      
      // Создаем импульсную характеристику для реверберации
      await this.createReverbImpulse();
      console.log('Реверберация настроена');
      
      this.initialized = true;
      console.log('✅ 8D Audio Pro успешно инициализирован!');
      
      // Применяем сохраненные настройки
      this.restoreSettings();

      // Уведомляем popup о готовности
      chrome.runtime.sendMessage({ type: 'AUDIO_READY' }).catch(() => {});
      
    } catch (error) {
      console.error('❌ Критическая ошибка инициализации аудио:', error);
      
      // Очищаем ресурсы при ошибке
      this.cleanup();
    }
  }
  
  createAudioChain() {
    // Входной узел
    this.nodes.input = this.audioCtx.createGain();
    // Предусилитель (усилитель)
    this.nodes.preGain = this.audioCtx.createGain();
    this.nodes.preGain.gain.value = this.amplifierGain;

    // Дисторшн
    this.nodes.distortion = this.audioCtx.createWaveShaper();
    this.nodes.distortionCurve = (amount) => {
      const k = amount * 100; // масштаб
      const n = 44100;
      const curve = new Float32Array(n);
      const deg = Math.PI / 180;
      for (let i = 0; i < n; ++i) {
        const x = (i * 2) / n - 1;
        curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
      }
      return curve;
    };
    this.nodes.distortion.curve = this.nodes.distortionCurve(this.distortionAmount);
    this.nodes.distortion.oversample = '4x';

    // Биткрашер (через ScriptProcessor)
    this.nodes.bitcrusher = this.audioCtx.createScriptProcessor(4096, 1, 1);
    this._bitcrusherPhase = 0;
    this._bitcrusherLast = 0;
    this.nodes.bitcrusher.onaudioprocess = (e) => {
      const input = e.inputBuffer.getChannelData(0);
      const output = e.outputBuffer.getChannelData(0);
      const bits = Math.max(1, Math.min(16, this.bitcrusherBits));
      const step = Math.pow(0.5, bits);
      const reduction = 0.5; // downsample factor approx
      for (let i = 0; i < input.length; i++) {
        this._bitcrusherPhase += reduction;
        if (this._bitcrusherPhase >= 1.0) {
          this._bitcrusherPhase -= 1.0;
          this._bitcrusherLast = step * Math.floor(input[i] / step + 0.5);
        }
        output[i] = this._bitcrusherLast;
      }
    };

    // Эквалайзер (10 полос)
    this.nodes.eq = [];
    for (let i = 0; i < this.eqFrequencies.length; i++) {
      const filter = this.audioCtx.createBiquadFilter();
      filter.type = i === 0 ? 'lowshelf' : i === this.eqFrequencies.length - 1 ? 'highshelf' : 'peaking';
      filter.frequency.value = this.eqFrequencies[i];
      filter.Q.value = 1;
      filter.gain.value = this.eqBands[i];
      this.nodes.eq.push(filter);
    }
    
    // Связываем фильтры эквалайзера
    this.nodes.input.connect(this.nodes.eq[0]);
    for (let i = 0; i < this.nodes.eq.length - 1; i++) {
      this.nodes.eq[i].connect(this.nodes.eq[i + 1]);
    }
    
    // 3D пространственный звук
    this.nodes.panner = this.audioCtx.createPanner();
    this.nodes.panner.panningModel = 'HRTF';
    this.nodes.panner.distanceModel = 'inverse';
    this.nodes.panner.refDistance = 1;
    this.nodes.panner.maxDistance = 10000;
    this.nodes.panner.rolloffFactor = 1;
    this.nodes.panner.coneInnerAngle = 360;
    this.nodes.panner.coneOuterAngle = 0;
    this.nodes.panner.coneOuterGain = 0;
    
    // Listener позиция
    if (this.audioCtx.listener.positionX) {
      this.audioCtx.listener.positionX.value = 0;
      this.audioCtx.listener.positionY.value = 0;
      this.audioCtx.listener.positionZ.value = 0;
      this.audioCtx.listener.forwardX.value = 0;
      this.audioCtx.listener.forwardY.value = 0;
      this.audioCtx.listener.forwardZ.value = -1;
      this.audioCtx.listener.upX.value = 0;
      this.audioCtx.listener.upY.value = 1;
      this.audioCtx.listener.upZ.value = 0;
    }
    
    // Реверберация
    this.nodes.convolver = this.audioCtx.createConvolver();
    this.nodes.reverbGain = this.audioCtx.createGain();
    this.nodes.reverbGain.gain.value = this.reverbLevel;
    
    // Хорус эффект
    this.nodes.chorusDelay = this.audioCtx.createDelay(0.1);
    this.nodes.chorusDelay.delayTime.value = 0.025;
    this.nodes.chorusOsc = this.audioCtx.createOscillator();
    this.nodes.chorusOsc.frequency.value = 0.5;
    this.nodes.chorusGain = this.audioCtx.createGain();
    this.nodes.chorusGain.gain.value = 0;
    this.nodes.chorusMix = this.audioCtx.createGain();
    this.nodes.chorusMix.gain.value = 0;

    // Фланжер (отдельный LFO и задержка)
    this.nodes.flangerDelay = this.audioCtx.createDelay(0.02);
    this.nodes.flangerDelay.delayTime.value = 0.002;
    this.nodes.flangerLFO = this.audioCtx.createOscillator();
    this.nodes.flangerLFO.frequency.value = this.flangerRate;
    this.nodes.flangerDepthGain = this.audioCtx.createGain();
    this.nodes.flangerDepthGain.gain.value = this.flangerDepth * 0.002; // глубина в секундах
    this.nodes.flangerMix = this.audioCtx.createGain();
    this.nodes.flangerMix.gain.value = 0; // будет управляться setFlangerDepth

    // Псевдо-автотюн (не точный): небольшой питч-шифт через модуляцию задержки
    this.nodes.autotuneDelay = this.audioCtx.createDelay(0.05);
    this.nodes.autotuneDelay.delayTime.value = 0.01;
    this.nodes.autotuneLFO = this.audioCtx.createOscillator();
    this.nodes.autotuneLFO.frequency.value = 5.0; // быстрый LFO создаёт эффект питч-шифта
    this.nodes.autotuneDepthGain = this.audioCtx.createGain();
    this.nodes.autotuneDepthGain.gain.value = 0; // будет зависеть от параметра
    this.nodes.autotuneMix = this.audioCtx.createGain();
    this.nodes.autotuneMix.gain.value = 0;
    
    // Delay эффект
    this.nodes.delay = this.audioCtx.createDelay(1.0);
    this.nodes.delay.delayTime.value = 0.3;
    this.nodes.delayFeedback = this.audioCtx.createGain();
    this.nodes.delayFeedback.gain.value = 0.3;
    this.nodes.delayMix = this.audioCtx.createGain();
    this.nodes.delayMix.gain.value = 0;

    // Ширина стерео (mid/side простая модель)
    this.nodes.stereoSplitter = this.audioCtx.createChannelSplitter(2);
    this.nodes.stereoMerger = this.audioCtx.createChannelMerger(2);
    this.nodes.stereoWidth = this.audioCtx.createGain();
    this.nodes.stereoWidth.gain.value = 1;

    // Компрессор и мастер-гейн
    this.nodes.compressor = this.audioCtx.createDynamicsCompressor();
    this.nodes.compressor.threshold.value = -24;
    this.nodes.compressor.knee.value = 30;
    this.nodes.compressor.ratio.value = 4;
    this.nodes.compressor.attack.value = 0.01;
    this.nodes.compressor.release.value = 0.25;

    // Шум/винил
    this.nodes.vinylGain = this.audioCtx.createGain();
    this.nodes.vinylGain.gain.value = this.vinylLevel;
    this.nodes.vinylSource = this.createNoiseSource();

    // Выходные узлы
    this.nodes.mainGain = this.audioCtx.createGain();
    this.nodes.output = this.audioCtx.createGain();
    
    // Подключение цепочки
    this.connectAudioChain();
  }
  
  connectAudioChain() {
    // Основная цепочка
    this.source.connect(this.nodes.input);
    this.nodes.input.connect(this.nodes.preGain);
    this.nodes.preGain.connect(this.nodes.distortion);
    this.nodes.distortion.connect(this.nodes.bitcrusher);
    this.nodes.bitcrusher.connect(this.nodes.eq[0]);
    this.nodes.eq[this.nodes.eq.length - 1].connect(this.nodes.panner);

    // Стерео ширина: пускаем после паннера для шире реверберации и эффектов
    // Panner -> Split -> (Width) -> Merge -> mainGain
    this.nodes.panner.connect(this.nodes.stereoSplitter);
    // Левый канал
    this.nodes.stereoSplitter.connect(this.nodes.stereoWidth, 0);
    this.nodes.stereoWidth.connect(this.nodes.stereoMerger, 0, 0);
    // Правый канал (инверс ширины реализуется через смешение сигналов при управлении gain в setStereoWidth)
    this.nodes.stereoSplitter.connect(this.nodes.stereoMerger, 1, 1);

    this.nodes.stereoMerger.connect(this.nodes.mainGain);
    
    // Реверберация (параллельная обработка)
    this.nodes.panner.connect(this.nodes.convolver);
    this.nodes.convolver.connect(this.nodes.reverbGain);
    this.nodes.reverbGain.connect(this.nodes.output);
    
    // Хорус эффект
    this.nodes.chorusOsc.connect(this.nodes.chorusGain);
    this.nodes.chorusGain.connect(this.nodes.chorusDelay.delayTime);
    this.nodes.panner.connect(this.nodes.chorusDelay);
    this.nodes.chorusDelay.connect(this.nodes.chorusMix);
    this.nodes.chorusMix.connect(this.nodes.output);

    // Фланжер маршрутизация
    this.nodes.flangerLFO.connect(this.nodes.flangerDepthGain);
    this.nodes.flangerDepthGain.connect(this.nodes.flangerDelay.delayTime);
    this.nodes.panner.connect(this.nodes.flangerDelay);
    this.nodes.flangerDelay.connect(this.nodes.flangerMix);
    this.nodes.flangerMix.connect(this.nodes.output);

    // Автотюн маршрутизация
    this.nodes.autotuneLFO.connect(this.nodes.autotuneDepthGain);
    this.nodes.autotuneDepthGain.connect(this.nodes.autotuneDelay.delayTime);
    this.nodes.panner.connect(this.nodes.autotuneDelay);
    this.nodes.autotuneDelay.connect(this.nodes.autotuneMix);
    this.nodes.autotuneMix.connect(this.nodes.output);
    
    // Delay эффект
    this.nodes.panner.connect(this.nodes.delay);
    this.nodes.delay.connect(this.nodes.delayFeedback);
    this.nodes.delayFeedback.connect(this.nodes.delay);
    this.nodes.delay.connect(this.nodes.delayMix);
    this.nodes.delayMix.connect(this.nodes.output);
    
    // Основной сигнал через компрессор и мастер гейн
    this.nodes.mainGain.connect(this.nodes.compressor);
    this.nodes.compressor.connect(this.nodes.output);
    
    // Выход
    this.nodes.output.connect(this.audioCtx.destination);

    // Винил источник к выходу
    if (this.nodes.vinylSource) {
      this.nodes.vinylSource.connect(this.nodes.vinylGain);
      this.nodes.vinylGain.connect(this.nodes.output);
    }
    
    // Запуск осцилляторов
    this.nodes.chorusOsc.start();
    this.nodes.flangerLFO.start();
    this.nodes.autotuneLFO.start();
    
    // Управление анимацией при смене видимости вкладки и состоянии видео
    const onVisibility = () => {
      if (!this.enabled) return;
      if (this.backgroundMode) {
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }
        if (this.video && this.video.paused) {
          this.video.play().catch(() => {});
        }
        return;
      }
      if (!document.hidden && this.video && !this.video.paused) {
        if (!this.animationId) this.animate();
      } else {
        if (this.animationId) {
          cancelAnimationFrame(this.animationId);
          this.animationId = null;
        }
      }
      if (this.audioCtx) {
        if (document.hidden && this.audioCtx.state === 'running') {
          this.audioCtx.suspend().catch(() => {});
        } else if (!document.hidden && this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }
      }
    };
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this._onVisibilityChange = onVisibility;
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    
    if (this.video) {
      this.video.removeEventListener('play', this._onVideoPlay);
      this.video.removeEventListener('pause', this._onVideoPause);
      this._onVideoPlay = () => {
        if (this.enabled && !document.hidden) {
          if (!this.animationId) this.animate();
          if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
        }
      };
      this._onVideoPause = () => {
        if (this.backgroundMode) return;
        if (this.animationId) {
          cancelAnimationFrame(this.animationId);
          this.animationId = null;
        }
      };
      this.video.addEventListener('play', this._onVideoPlay);
      this.video.addEventListener('pause', this._onVideoPause);
    }
  }
  
  async createReverbImpulse() {
    const length = this.audioCtx.sampleRate * 2; // 2 секунды
    const impulse = this.audioCtx.createBuffer(2, length, this.audioCtx.sampleRate);
    
    for (let channel = 0; channel < 2; channel++) {
      const channelData = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2);
        channelData[i] = (Math.random() * 2 - 1) * decay * 0.1;
      }
    }
    
    this.nodes.convolver.buffer = impulse;
  }
  
  start() {
    if (!this.audioCtx) {
      this.initializeAudio();
      return;
    }
    
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    
    if (document.hidden || (this.video && this.video.paused)) {
      this.enabled = true;
      return;
    }
    
    this.enabled = true;
    this.animate();
  }
  
  stop() {
    this.enabled = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }
  
  enableBackgroundMode() {
    if (this.backgroundMode) return;
    this.backgroundMode = true;
    
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    
    if (this.enabled && !this.animationId) {
      this.animate();
    }
    
    this._bgInterval = setInterval(() => {
      if (!this.enabled || !this.nodes.panner) return;
      this.angle += this.speed;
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
    }, 33);
    
    this._bgResumeInterval = setInterval(() => {
      if (this.video && this.video.paused && this.enabled) {
        this.video.play().catch(() => {});
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    }, 2000);
  }
  
  disableBackgroundMode() {
    this.backgroundMode = false;
    if (this._bgInterval) { clearInterval(this._bgInterval); this._bgInterval = null; }
    if (this._bgResumeInterval) { clearInterval(this._bgResumeInterval); this._bgResumeInterval = null; }
  }
  
  animate() {
    if (!this.enabled || !this.nodes.panner) return;
    if (!this.backgroundMode && (document.hidden || (this.video && this.video.paused))) {
      return;
    }
    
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

  setStereoWidth(width) {
    // Простая модель: регулируем усиление левого канала относительно правого
    // Значение 1.0 = без изменений, 0.0 = моно, 2.0 = расширение
    if (this.nodes.stereoWidth) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.stereoWidth.gain.cancelScheduledValues(now);
        this.nodes.stereoWidth.gain.setValueAtTime(this.nodes.stereoWidth.gain.value, now);
        this.nodes.stereoWidth.gain.linearRampToValueAtTime(width, now + 0.08);
      } catch (e) {
        this.nodes.stereoWidth.gain.value = width;
      }
    }
  }

  setMaster(level) {
    if (this.nodes.output) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.output.gain.cancelScheduledValues(now);
        this.nodes.output.gain.setValueAtTime(this.nodes.output.gain.value, now);
        this.nodes.output.gain.linearRampToValueAtTime(level, now + 0.08);
      } catch (e) {
        this.nodes.output.gain.value = level;
      }
    }
  }

  setAmplifier(gain) {
    this.amplifierGain = gain;
    if (this.nodes.preGain) {
      try {
        const now = this.audioCtx ? this.audioCtx.currentTime : 0;
        this.nodes.preGain.gain.cancelScheduledValues(now);
        this.nodes.preGain.gain.setValueAtTime(this.nodes.preGain.gain.value, now);
        this.nodes.preGain.gain.linearRampToValueAtTime(gain, now + 0.08);
      } catch {
        this.nodes.preGain.gain.value = gain;
      }
    }
  }

  setCompressor(amount) {
    // amount 0..1 -> меняем threshold/ratio
    if (this.nodes.compressor) {
      const ratio = 1 + amount * 19; // 1..20
      const threshold = -6 - amount * 36; // -6..-42 dB
      this.nodes.compressor.ratio.value = ratio;
      this.nodes.compressor.threshold.value = threshold;
    }
  }
  
  setDistortion(amount) {
    this.distortionAmount = amount;
    if (this.nodes.distortion) {
      this.nodes.distortion.curve = this.nodes.distortionCurve(amount);
    }
  }

  setFlangerDepth(depth) {
    this.flangerDepth = depth;
    if (this.nodes.flangerDepthGain && this.nodes.flangerMix) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.flangerDepthGain.gain.cancelScheduledValues(now);
        this.nodes.flangerDepthGain.gain.setValueAtTime(this.nodes.flangerDepthGain.gain.value, now);
        this.nodes.flangerDepthGain.gain.linearRampToValueAtTime(depth * 0.002, now + 0.08);
      } catch {
        this.nodes.flangerDepthGain.gain.value = depth * 0.002;
      }
      try {
        this.nodes.flangerMix.gain.cancelScheduledValues(now);
        this.nodes.flangerMix.gain.setValueAtTime(this.nodes.flangerMix.gain.value, now);
        this.nodes.flangerMix.gain.linearRampToValueAtTime(depth, now + 0.08);
      } catch {
        this.nodes.flangerMix.gain.value = depth;
      }
    }
  }

  setFlangerRate(rate) {
    this.flangerRate = rate;
    if (this.nodes.flangerLFO) {
      try {
        const now = this.audioCtx ? this.audioCtx.currentTime : 0;
        this.nodes.flangerLFO.frequency.cancelScheduledValues(now);
        this.nodes.flangerLFO.frequency.setValueAtTime(this.nodes.flangerLFO.frequency.value, now);
        this.nodes.flangerLFO.frequency.linearRampToValueAtTime(rate, now + 0.08);
      } catch {
        this.nodes.flangerLFO.frequency.value = rate;
      }
    }
  }

  setAutotune(amount) {
    this.autotuneAmount = amount;
    if (this.nodes.autotuneDepthGain && this.nodes.autotuneMix) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.autotuneDepthGain.gain.cancelScheduledValues(now);
        this.nodes.autotuneDepthGain.gain.setValueAtTime(this.nodes.autotuneDepthGain.gain.value, now);
        this.nodes.autotuneDepthGain.gain.linearRampToValueAtTime(amount * 0.005, now + 0.08);
      } catch {
        this.nodes.autotuneDepthGain.gain.value = amount * 0.005;
      }
      try {
        this.nodes.autotuneMix.gain.cancelScheduledValues(now);
        this.nodes.autotuneMix.gain.setValueAtTime(this.nodes.autotuneMix.gain.value, now);
        this.nodes.autotuneMix.gain.linearRampToValueAtTime(amount, now + 0.08);
      } catch {
        this.nodes.autotuneMix.gain.value = amount;
      }
    }
  }

  setBitcrusher(bits) {
    this.bitcrusherBits = Math.max(1, Math.min(16, bits|0));
  }

  setVinyl(level) {
    this.vinylLevel = level;
    if (this.nodes.vinylGain) {
      try {
        const now = this.audioCtx ? this.audioCtx.currentTime : 0;
        this.nodes.vinylGain.gain.cancelScheduledValues(now);
        this.nodes.vinylGain.gain.setValueAtTime(this.nodes.vinylGain.gain.value, now);
        this.nodes.vinylGain.gain.linearRampToValueAtTime(level, now + 0.08);
      } catch {
        this.nodes.vinylGain.gain.value = level;
      }
    }
  }
  
  setReverb(level) {
    this.reverbLevel = level;
    if (this.nodes.reverbGain) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.reverbGain.gain.cancelScheduledValues(now);
        this.nodes.reverbGain.gain.setValueAtTime(this.nodes.reverbGain.gain.value, now);
        this.nodes.reverbGain.gain.linearRampToValueAtTime(level, now + 0.08);
      } catch (e) {
        this.nodes.reverbGain.gain.value = level;
      }
    }
  }
  
  setChorus(level) {
    this.chorusLevel = level;
    if (this.nodes.chorusMix) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.chorusMix.gain.cancelScheduledValues(now);
        this.nodes.chorusMix.gain.setValueAtTime(this.nodes.chorusMix.gain.value, now);
        this.nodes.chorusMix.gain.linearRampToValueAtTime(level, now + 0.08);
      } catch (e) {
        this.nodes.chorusMix.gain.value = level;
      }
      // глубина модуляции задержки
      try {
        this.nodes.chorusGain.gain.cancelScheduledValues(now);
        this.nodes.chorusGain.gain.setValueAtTime(this.nodes.chorusGain.gain.value, now);
        this.nodes.chorusGain.gain.linearRampToValueAtTime(level * 0.005, now + 0.08);
      } catch (e) {
        this.nodes.chorusGain.gain.value = level * 0.005;
      }
    }
  }

  setChorusRate(rate) {
    if (this.nodes.chorusOsc) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.chorusOsc.frequency.cancelScheduledValues(now);
        this.nodes.chorusOsc.frequency.setValueAtTime(this.nodes.chorusOsc.frequency.value, now);
        this.nodes.chorusOsc.frequency.linearRampToValueAtTime(rate, now + 0.08);
      } catch (e) {
        this.nodes.chorusOsc.frequency.value = rate;
      }
    }
  }
  
  setDelay(level) {
    this.delayLevel = level;
    if (this.nodes.delayMix) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.delayMix.gain.cancelScheduledValues(now);
        this.nodes.delayMix.gain.setValueAtTime(this.nodes.delayMix.gain.value, now);
        this.nodes.delayMix.gain.linearRampToValueAtTime(level, now + 0.08);
      } catch (e) {
        this.nodes.delayMix.gain.value = level;
      }
    }
  }

  setDelayTime(seconds) {
    if (this.nodes.delay) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.delay.delayTime.cancelScheduledValues(now);
        this.nodes.delay.delayTime.setValueAtTime(this.nodes.delay.delayTime.value, now);
        this.nodes.delay.delayTime.linearRampToValueAtTime(seconds, now + 0.08);
      } catch (e) {
        this.nodes.delay.delayTime.value = seconds;
      }
    }
  }

  setDelayFeedback(amount) {
    if (this.nodes.delayFeedback) {
      const now = this.audioCtx ? this.audioCtx.currentTime : 0;
      try {
        this.nodes.delayFeedback.gain.cancelScheduledValues(now);
        this.nodes.delayFeedback.gain.setValueAtTime(this.nodes.delayFeedback.gain.value, now);
        this.nodes.delayFeedback.gain.linearRampToValueAtTime(amount, now + 0.08);
      } catch (e) {
        this.nodes.delayFeedback.gain.value = amount;
      }
    }
  }
  
  setEQBand(band, gain) {
    if (band >= 0 && band < this.eqBands.length) {
      this.eqBands[band] = gain;
      if (this.nodes.eq && this.nodes.eq[band]) {
        this.nodes.eq[band].gain.value = gain;
      }
    }
  }
  
  destroy() {
    this.stop();
    if (this.video) {
      if (this._onVideoPlay) this.video.removeEventListener('play', this._onVideoPlay);
      if (this._onVideoPause) this.video.removeEventListener('pause', this._onVideoPause);
    }
    if (this._onVisibilityChange) {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
      this._onVisibilityChange = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close();
      this.audioCtx = null;
    }
  }

  // Новый метод для очистки ресурсов при ошибке
  cleanup() {
    console.log('🧹 Очистка ресурсов после ошибки...');
    this.initialized = false;
    this.stop();
    
    // Отключаем источник
    if (this.source) {
      try {
        this.source.disconnect();
        this.source = null;
      } catch (e) {
        console.log('Источник уже отключен');
      }
    }
    
    // Отключаем все узлы
    if (this.nodes) {
      Object.values(this.nodes).forEach(node => {
        if (node && typeof node.disconnect === 'function') {
          try {
            node.disconnect();
          } catch (e) {
            // Узел уже отключен
          }
        }
      });
      if (this.nodes.eq) {
        this.nodes.eq.forEach(filter => {
          try {
            filter.disconnect();
          } catch (e) {
            // Фильтр уже отключен
          }
        });
      }
      this.nodes = {};
    }
    
    // Сбрасываем ссылку на видео элемент
    if (this.video && this.video._mediaSourceNode) {
      delete this.video._mediaSourceNode;
    }
    this.video = null;
  }

  // Метод для восстановления сохраненных настроек
  restoreSettings() {
    chrome.storage.sync.get([
      'speed', 'depth', 'elevation', 'distance', 'reverb', 'chorus', 'chorusRate', 'delay', 'delayTime', 'delayFeedback', 'stereoWidth', 'master', 'compressor',
      'distortion','flangerDepth','flangerRate','autotune','amplifier','bitcrusher','vinyl',
      'eq', 'sofaHrtf'
    ], (data) => {
      if (this.initialized) {
        console.log('🔄 Восстанавливаем сохраненные настройки...');
        
        this.setSpeed(data.speed || 0.05);
        this.setDepth(data.depth || 1);
        this.setElevation(data.elevation || 0);
        this.setDistance(data.distance || 1);
        this.setReverb(data.reverb || 0.5);
        this.setChorus(data.chorus || 0);
        this.setChorusRate(data.chorusRate || 0.5);
        this.setDelay(data.delay || 0);
        this.setDelayTime(data.delayTime || 0.3);
        this.setDelayFeedback(data.delayFeedback || 0.3);
        this.setStereoWidth(data.stereoWidth || 1);
        this.setMaster(data.master || 1);
        this.setCompressor(data.compressor || 0.2);

        this.setDistortion(data.distortion || 0);
        this.setFlangerDepth(data.flangerDepth || 0);
        this.setFlangerRate(data.flangerRate || 0.5);
        this.setAutotune(data.autotune || 0);
        this.setAmplifier(data.amplifier || 1);
        this.setBitcrusher(data.bitcrusher || 16);
        this.setVinyl(data.vinyl || 0);
        
        if (data.eq) {
          data.eq.forEach((gain, band) => {
            this.setEQBand(band, gain);
          });
        }
        
        if (data.sofaHrtf) {
          this.setSofaHRTF(data.sofaHrtf);
        }
      }
    });
  }
  
  // SOFA HRTF методы
  async loadSOFAFile() {
    try {
      console.log('📁 Загрузка SOFA файла...');
      
      const response = await fetch(chrome.runtime.getURL('RIEC_hrir_subject_001.sofa'));
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const arrayBuffer = await response.arrayBuffer();
      console.log(`📦 SOFA файл загружен: ${arrayBuffer.byteLength} байт`);
      
      this.sofaParser = new SOFAParser();
      await this.sofaParser.parse(arrayBuffer);
      
      console.log('✅ SOFA HRTF данные готовы!');
      return true;
    } catch (error) {
      console.error('❌ Ошибка загрузки SOFA файла:', error);
      return false;
    }
  }
  
  async toggleHRTFMode(useSofa) {
    if (useSofa === this.useSofaHRTF) return; // Уже в нужном режиме
    
    this.useSofaHRTF = useSofa;
    console.log(`🔄 Переключение HRTF режима: ${useSofa ? 'SOFA' : 'Браузерный'}`);
    
    if (useSofa && !this.sofaParser) {
      const loaded = await this.loadSOFAFile();
      if (!loaded) {
        this.useSofaHRTF = false;
        console.log('⚠️ Возврат к браузерному HRTF из-за ошибки загрузки SOFA');
        return false;
      }
    }
    
    // Пересоздаем аудио цепочку с новым режимом HRTF
    if (this.initialized) {
      await this.recreateAudioChainWithHRTF();
    }
    
    return true;
  }
  
  async recreateAudioChainWithHRTF() {
    if (!this.audioCtx || !this.source) return;
    
    const wasEnabled = this.enabled;
    if (wasEnabled) this.stop();
    
    // Отключаем старые соединения
    try {
      this.source.disconnect();
      Object.values(this.nodes).forEach(node => {
        if (node && typeof node.disconnect === 'function') {
          node.disconnect();
        }
      });
      if (this.nodes.eq) {
        this.nodes.eq.forEach(filter => filter.disconnect());
      }
    } catch (e) {
      console.log('Некоторые узлы уже отключены');
    }
    
    // Пересоздаем цепочку
    this.createAudioChain();
    await this.createReverbImpulse();
    
    console.log(`🎯 Аудио цепочка пересоздана с ${this.useSofaHRTF ? 'SOFA' : 'браузерным'} HRTF`);
    
    if (wasEnabled) this.start();
  }
  
  updateHRTFConvolution() {
    if (!this.useSofaHRTF || !this.sofaParser || !this.audioCtx) return;
    
    // Вычисляем текущие углы на основе 8D анимации
    const currentAzimuth = (this.angle * 180 / Math.PI) % 360;
    const currentElevation = this.elevation * 45; // Преобразуем в градусы
    
    // Находим ближайшую HRTF позицию
    const hrtfData = this.sofaParser.findNearestPosition(currentAzimuth, currentElevation);
    if (!hrtfData) return;
    
    // Обновляем конволюционные фильтры только если позиция изменилась
    if (this.currentHRTF?.index !== hrtfData.index) {
      this.currentHRTF = hrtfData;
      
      // Создаем новые буферы
      const leftBuffer = this.sofaParser.createAudioBuffer(this.audioCtx, hrtfData.leftIR, new Float32Array(hrtfData.leftIR.length));
      const rightBuffer = this.sofaParser.createAudioBuffer(this.audioCtx, new Float32Array(hrtfData.rightIR.length), hrtfData.rightIR);
      
      // Обновляем конволюционные узлы
      if (this.hrtfConvolvers.left) {
        this.hrtfConvolvers.left.buffer = leftBuffer;
      }
      if (this.hrtfConvolvers.right) {
        this.hrtfConvolvers.right.buffer = rightBuffer;
      }
    }
  }
  
  setSofaHRTF(enabled) {
    this.toggleHRTFMode(enabled);
  }
  
  addVideoEventListeners(video, contentType) {
    if (contentType === 'shorts') {
      console.log('🎥 Добавляю слушатели событий для Shorts');
      
      // Обработчик для полной загрузки метаданных
      const onLoadedMetadata = () => {
        console.log('🎥 Shorts: метаданные загружены');
        if (!this.initialized && video.readyState >= 1) {
          console.log('🎥 Попытка инициализации после загрузки метаданных...');
          setTimeout(() => this.initializeAudio(), 100);
        }
      };
      
      // Обработчик для смены срс видео
      const onSourceChange = () => {
        console.log('🎥 Shorts: смена src видео');
        if (this.initialized) {
          console.log('🎥 Переинициализация после смены src...');
          this.reinitialize(video);
        }
      };
      
      // Обработчик для начала воспроизведения
      const onPlay = () => {
        console.log('🎥 Shorts: начало воспроизведения');
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().then(() => {
            console.log('🎥 AudioContext возобновлён');
          });
        }
      };
      
      // Добавляем слушатели
      video.addEventListener('loadedmetadata', onLoadedMetadata);
      video.addEventListener('loadeddata', onSourceChange);
      video.addEventListener('play', onPlay);
      
      // Сохраняем ссылки на обработчики для возможного удаления
      video._8dAudioListeners = {
        onLoadedMetadata,
        onSourceChange,
        onPlay
      };
    }
  }
  
  tryForceLoadShorts(video) {
    console.log('🚀 Попытка принудительной загрузки Shorts...');
    
    try {
      // 1. Пытаемся загрузить метаданные
      if (video.load) {
        console.log('🚀 Вызываем video.load()');
        video.load();
      }
      
      // 2. Устанавливаем preload
      video.preload = 'metadata';
      console.log('🚀 Установлен preload = metadata');
      
      // 3. Попытка установить time для принуждения загрузки
      if (video.currentTime === 0) {
        video.currentTime = 0.1;
        console.log('🚀 Установлен currentTime = 0.1');
      }
      
      // 4. Эмулируем пользовательское взаимодействие
      const events = ['loadstart', 'loadedmetadata', 'canplay'];
      events.forEach(eventName => {
        const event = new Event(eventName, { bubbles: true });
        video.dispatchEvent(event);
      });
      console.log('🚀 Отправлены события загрузки');
      
      // 5. Пытаемся инициировать воспроизведение (без звука)
      const originalVolume = video.volume;
      video.volume = 0;
      video.muted = true;
      
      video.play().then(() => {
        console.log('🚀 Короткое воспроизведение запущено');
        setTimeout(() => {
          video.pause();
          video.currentTime = 0;
          video.volume = originalVolume;
          video.muted = false;
          console.log('🚀 Воспроизведение остановлено, параметры восстановлены');
        }, 100);
      }).catch(e => {
        console.log('🚀 Автовоспроизведение заблокировано, это нормально');
        video.volume = originalVolume;
        video.muted = false;
      });
      
    } catch (error) {
      console.error('🚀 Ошибка принудительной загрузки:', error);
    }
  }

  createNoiseSource() {
    try {
      const bufferSize = this.audioCtx.sampleRate * 2;
      const noiseBuffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        // белый шум с лёгкими щелчками (винил)
        const crackle = (Math.random() < 0.001) ? (Math.random() * 2 - 1) * 0.7 : 0;
        data[i] = ((Math.random() * 2 - 1) * 0.05) + crackle;
      }
      const src = this.audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      src.start();
      return src;
    } catch (e) {
      console.warn('Не удалось создать источник винила:', e);
      return null;
    }
  }
}

console.log('🎜️ content.js успешно загружен!');

// Глобальный экземпляр процессора
let audioProcessor = null;

// Инициализация при загрузке страницы
function initProcessor() {
  if (!audioProcessor) {
    audioProcessor = new Audio8DProcessor();
  }
}

// Обработчик сообщений от popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  console.log('📨 Получено сообщение:', msg);
  
  try {
    if (!audioProcessor) {
      console.log('🔧 Инициализация audioProcessor...');
      initProcessor();
    }
    
    switch (msg.type) {
      case 'TOGGLE_8D':
        console.log('🎛️ Переключение 8D:', msg.enabled);
        if (msg.enabled) {
          audioProcessor.start();
        } else {
          audioProcessor.stop();
        }
        break;
        
      case 'SET_SPEED':
        console.log('⚡ Установка скорости:', msg.speed);
        audioProcessor.setSpeed(msg.speed);
        break;
        
      case 'SET_DEPTH':
        console.log('🌊 Установка глубины:', msg.depth);
        audioProcessor.setDepth(msg.depth);
        break;
        
      case 'SET_ELEVATION':
        console.log('⬆️ Установка высоты:', msg.elevation);
        audioProcessor.setElevation(msg.elevation);
        break;
        
      case 'SET_DISTANCE':
        console.log('📏 Установка дистанции:', msg.distance);
        audioProcessor.setDistance(msg.distance);
        break;
        
      case 'SET_REVERB':
        console.log('🏛️ Установка реверберации:', msg.reverb);
        audioProcessor.setReverb(msg.reverb);
        break;
        
      case 'SET_CHORUS':
        console.log('🌊 Установка хоруса:', msg.chorus);
        audioProcessor.setChorus(msg.chorus);
        break;
      case 'SET_CHORUSRATE':
        console.log('🌊 Установка скорости хоруса:', msg.chorusRate);
        audioProcessor.setChorusRate(msg.chorusRate);
        break;
        
      case 'SET_DELAY':
        console.log('⏱️ Установка задержки:', msg.delay);
        audioProcessor.setDelay(msg.delay);
        break;
      case 'SET_DELAYTIME':
        console.log('⏱️ Установка времени задержки:', msg.delayTime);
        audioProcessor.setDelayTime(msg.delayTime);
        break;
      case 'SET_DELAYFEEDBACK':
        console.log('⏱️ Установка feedback задержки:', msg.delayFeedback);
        audioProcessor.setDelayFeedback(msg.delayFeedback);
        break;
        
      case 'SET_EQ':
        console.log('🎚️ Установка EQ полосы:', msg.band, msg.gain);
        audioProcessor.setEQBand(msg.band, msg.gain);
        break;
      case 'SET_STEREOWIDTH':
        console.log('↔️ Установка ширины стерео:', msg.stereoWidth);
        audioProcessor.setStereoWidth(msg.stereoWidth);
        break;
      case 'SET_MASTER':
        console.log('🎚️ Установка мастер громкости:', msg.master);
        audioProcessor.setMaster(msg.master);
        break;
      case 'SET_COMPRESSOR':
        console.log('🛡️ Установка компрессора:', msg.compressor);
        audioProcessor.setCompressor(msg.compressor);
        break;

      // Новые эффекты
      case 'SET_DISTORTION':
        console.log('🎸 Установка дисторшна:', msg.distortion);
        audioProcessor.setDistortion(msg.distortion);
        break;
      case 'SET_FLANGERDEPTH':
        console.log('🌌 Установка глубины фланжера:', msg.flangerDepth);
        audioProcessor.setFlangerDepth(msg.flangerDepth);
        break;
      case 'SET_FLANGERRATE':
        console.log('🌌 Установка скорости фланжера:', msg.flangerRate);
        audioProcessor.setFlangerRate(msg.flangerRate);
        break;
      case 'SET_AUTOTUNE':
        console.log('🎤 Установка автотюна:', msg.autotune);
        audioProcessor.setAutotune(msg.autotune);
        break;
      case 'SET_AMPLIFIER':
        console.log('🔊 Установка усилителя:', msg.amplifier);
        audioProcessor.setAmplifier(msg.amplifier);
        break;
      case 'SET_BITCRUSHER':
        console.log('🎛️ Установка биткрашера:', msg.bitcrusher);
        audioProcessor.setBitcrusher(msg.bitcrusher);
        break;
      case 'SET_VINYL':
        console.log('📻 Установка винила:', msg.vinyl);
        audioProcessor.setVinyl(msg.vinyl);
        break;
        
      case 'TOGGLE_SOFA_HRTF':
        console.log('🎧 Переключение SOFA HRTF:', msg.enabled);
        audioProcessor.setSofaHRTF(msg.enabled);
        break;
        
      case 'GET_CONTENT_TYPE':
        const contentType = audioProcessor ? audioProcessor.detectContentType() : 'unknown';
        sendResponse({success: true, contentType: contentType});
        break;
        
      case 'ENABLE_BACKGROUND_MODE':
        if (audioProcessor) audioProcessor.enableBackgroundMode();
        sendResponse({success: true});
        break;
        
      case 'DISABLE_BACKGROUND_MODE':
        if (audioProcessor) audioProcessor.disableBackgroundMode();
        sendResponse({success: true});
        break;
        
      default:
        console.log('❓ Неизвестное сообщение:', msg.type);
    }
    
    sendResponse({success: true});
  } catch (error) {
    console.error('❌ Ошибка обработки сообщения:', error);
    sendResponse({success: false, error: error.message});
  }
  
  // Возвращаем true для асинхронного ответа
  return true;
});

// Восстановление настроек при загрузке
chrome.storage.sync.get([
  'enabled', 'speed', 'depth', 'elevation', 'distance', 
  'reverb', 'chorus','chorusRate','delay','delayTime','delayFeedback','stereoWidth','master','compressor',
  'distortion','flangerDepth','flangerRate','autotune','amplifier','bitcrusher','vinyl',
  'eq', 'sofaHrtf'
], (data) => {
  if (data.enabled) {
    initProcessor();
    audioProcessor.start();
  }
  
  if (audioProcessor) {
    audioProcessor.setSpeed(data.speed || 0.05);
    audioProcessor.setDepth(data.depth || 1);
    audioProcessor.setElevation(data.elevation || 0);
    audioProcessor.setDistance(data.distance || 1);
    audioProcessor.setReverb(data.reverb || 0.5);
    audioProcessor.setChorus(data.chorus || 0);
    audioProcessor.setChorusRate(data.chorusRate || 0.5);
    audioProcessor.setDelay(data.delay || 0);
    audioProcessor.setDelayTime(data.delayTime || 0.3);
    audioProcessor.setDelayFeedback(data.delayFeedback || 0.3);
    audioProcessor.setStereoWidth(data.stereoWidth || 1);
    audioProcessor.setMaster(data.master || 1);
    audioProcessor.setCompressor(data.compressor || 0.2);

    audioProcessor.setDistortion(data.distortion || 0);
    audioProcessor.setFlangerDepth(data.flangerDepth || 0);
    audioProcessor.setFlangerRate(data.flangerRate || 0.5);
    audioProcessor.setAutotune(data.autotune || 0);
    audioProcessor.setAmplifier(data.amplifier || 1);
    audioProcessor.setBitcrusher(data.bitcrusher || 16);
    audioProcessor.setVinyl(data.vinyl || 0);
    
    // Восстановление SOFA HRTF режима
    if (data.sofaHrtf) {
      audioProcessor.setSofaHRTF(data.sofaHrtf);
    }
    
    if (data.eq) {
      data.eq.forEach((gain, band) => {
        audioProcessor.setEQBand(band, gain);
      });
    }
  }
});

// Очистка при выгрузке страницы
window.addEventListener('beforeunload', () => {
  if (audioProcessor) {
    audioProcessor.destroy();
  }
});
