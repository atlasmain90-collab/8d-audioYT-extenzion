document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('toggle-btn');
  const backgroundBtn = document.getElementById('background-btn');
  const speedInput = document.getElementById('speed');
  const depthInput = document.getElementById('depth');
  const elevationInput = document.getElementById('elevation');
  const distanceInput = document.getElementById('distance');

  const speedValue = document.getElementById('speed-value');
  const depthValue = document.getElementById('depth-value');
  const elevationValue = document.getElementById('elevation-value');
  const distanceValue = document.getElementById('distance-value');

  const reverbInput = document.getElementById('reverb');
  const chorusInput = document.getElementById('chorus');
  const chorusRateInput = document.getElementById('chorusRate');
  const delayInput = document.getElementById('delay');
  const delayTimeInput = document.getElementById('delayTime');
  const delayFeedbackInput = document.getElementById('delayFeedback');
  const stereoWidthInput = document.getElementById('stereoWidth');
  const masterInput = document.getElementById('master');
  const compressorInput = document.getElementById('compressor');
  // Новые эффекты
  const distortionInput = document.getElementById('distortion');
  const flangerDepthInput = document.getElementById('flangerDepth');
  const flangerRateInput = document.getElementById('flangerRate');
  const autotuneInput = document.getElementById('autotune');
  const amplifierInput = document.getElementById('amplifier');
  const bitcrusherInput = document.getElementById('bitcrusher');
  const vinylInput = document.getElementById('vinyl');

  const reverbValue = document.getElementById('reverb-value');
  const chorusValue = document.getElementById('chorus-value');
  const chorusRateValue = document.getElementById('chorusRate-value');
  const delayValue = document.getElementById('delay-value');
  const delayTimeValue = document.getElementById('delayTime-value');
  const delayFeedbackValue = document.getElementById('delayFeedback-value');
  const stereoWidthValue = document.getElementById('stereoWidth-value');
  const masterValue = document.getElementById('master-value');
  const compressorValue = document.getElementById('compressor-value');
  // Новые эффекты значения
  const distortionValue = document.getElementById('distortion-value');
  const flangerDepthValue = document.getElementById('flangerDepth-value');
  const flangerRateValue = document.getElementById('flangerRate-value');
  const autotuneValue = document.getElementById('autotune-value');
  const amplifierValue = document.getElementById('amplifier-value');
  const bitcrusherValue = document.getElementById('bitcrusher-value');
  const vinylValue = document.getElementById('vinyl-value');

  const eqSliders = document.querySelectorAll('.eq-slider');
  const sofaHrtfToggle = document.getElementById('sofa-hrtf-toggle');
  
  const updateSofaHrtfToggle = (enabled) => {
    const statusSpan = sofaHrtfToggle.querySelector('.hrtf-status');
    sofaHrtfToggle.setAttribute('data-enabled', String(enabled));
    
    if (enabled) {
      sofaHrtfToggle.classList.add('hrtf-enabled');
      statusSpan.textContent = 'SOFA HRTF';
      sofaHrtfToggle.title = 'Использует профессиональные HRTF данные из SOFA файла';
    } else {
      sofaHrtfToggle.classList.remove('hrtf-enabled');
      statusSpan.textContent = 'Браузерный HRTF';
      sofaHrtfToggle.title = 'Использует встроенные браузерные HRTF данные';
    }
  };

  chrome.storage.sync.get([
'enabled','backgroundMode','speed','depth','elevation','distance','reverb','chorus','chorusRate','delay','delayTime','delayFeedback','stereoWidth','master','compressor','distortion','flangerDepth','flangerRate','autotune','amplifier','bitcrusher','vinyl','eq','sofaHrtf','presets','activePreset'
  ], (data) => {
    toggleBtn.textContent = data.enabled ? 'Выключить 8D' : 'Включить 8D';
    speedInput.value = data.speed ?? 0.05;
    depthInput.value = data.depth ?? 1;
    elevationInput.value = data.elevation ?? 0;
    distanceInput.value = data.distance ?? 1;
    reverbInput.value = data.reverb ?? 0.5;
    chorusInput.value = data.chorus ?? 0;
    chorusRateInput.value = data.chorusRate ?? 0.5;
    delayInput.value = data.delay ?? 0;
    delayTimeInput.value = data.delayTime ?? 0.3;
    delayFeedbackInput.value = data.delayFeedback ?? 0.3;
    stereoWidthInput.value = data.stereoWidth ?? 1;
    masterInput.value = data.master ?? 1;
    compressorInput.value = data.compressor ?? 0.2;

    distortionInput && (distortionInput.value = data.distortion ?? 0);
    flangerDepthInput && (flangerDepthInput.value = data.flangerDepth ?? 0);
    flangerRateInput && (flangerRateInput.value = data.flangerRate ?? 0.5);
    autotuneInput && (autotuneInput.value = data.autotune ?? 0);
    amplifierInput && (amplifierInput.value = data.amplifier ?? 1);
    bitcrusherInput && (bitcrusherInput.value = data.bitcrusher ?? 16);
    vinylInput && (vinylInput.value = data.vinyl ?? 0);

    speedValue.textContent = String(speedInput.value);
    depthValue.textContent = String(depthInput.value);
    elevationValue.textContent = String(elevationInput.value);
    distanceValue.textContent = String(distanceInput.value);
    reverbValue.textContent = String(reverbInput.value);
    chorusValue.textContent = String(chorusInput.value);
    chorusRateValue.textContent = String(chorusRateInput.value);
    delayValue.textContent = String(delayInput.value);
    delayTimeValue.textContent = String(delayTimeInput.value);
    delayFeedbackValue.textContent = String(delayFeedbackInput.value);
    stereoWidthValue.textContent = String(stereoWidthInput.value);
    masterValue.textContent = String(masterInput.value);
    compressorValue.textContent = String(compressorInput.value);

    if (distortionValue) distortionValue.textContent = String(distortionInput.value);
    if (flangerDepthValue) flangerDepthValue.textContent = String(flangerDepthInput.value);
    if (flangerRateValue) flangerRateValue.textContent = String(flangerRateInput.value);
    if (autotuneValue) autotuneValue.textContent = String(autotuneInput.value);
    if (amplifierValue) amplifierValue.textContent = String(amplifierInput.value);
    if (bitcrusherValue) bitcrusherValue.textContent = String(bitcrusherInput.value);
    if (vinylValue) vinylValue.textContent = String(vinylInput.value);

    updateSofaHrtfToggle(Boolean(data.sofaHrtf));
    
    // Обновляем кнопку фонового режима
    updateBackgroundButton(Boolean(data.backgroundMode));

    if (data.eq) {
      eqSliders.forEach((slider, index) => {
        slider.value = data.eq[index] ?? 0;
      });
    }

    // Инициализация пресетов
    const presetSelect = document.getElementById('preset-select');
    const presets = data.presets || {};
    const builtin = {
      Soft: { speed: 0.04, depth: 0.8, reverb: 0.3, chorus: 0.1, stereoWidth: 1.1 },
      Club: { speed: 0.12, depth: 2.0, reverb: 0.7, delay: 0.2, stereoWidth: 1.4 },
      Vocal: { speed: 0.06, depth: 1.0, reverb: 0.2, eq: [ -3, 0, 2, 4, 2, 0, 0, 1, 0, -2 ] }
    };
    presetSelect.innerHTML = '';
    Object.keys(builtin).forEach(name => {
      const o = document.createElement('option'); o.value = `builtin:${name}`; o.textContent = `★ ${name}`; presetSelect.appendChild(o);
    });
    Object.keys(presets).forEach(name => {
      const o = document.createElement('option'); o.value = `user:${name}`; o.textContent = name; presetSelect.appendChild(o);
    });
    if (data.activePreset) presetSelect.value = data.activePreset;
  });

  toggleBtn.onclick = () => {
    chrome.storage.sync.get('enabled', (data) => {
      const enabled = !data.enabled;
      chrome.storage.sync.set({ enabled });
      toggleBtn.textContent = enabled ? 'Выключить 8D' : 'Включить 8D';
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) chrome.tabs.sendMessage(tabs[0].id, { type: 'TOGGLE_8D', enabled });
      });
    });
  };

  // Дебаунс
  const debounce = (fn, wait = 80) => {
    let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), wait); };
  };

  const _updateParam = (key, value) => {
    chrome.storage.sync.set({ [key]: value });
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { type: `SET_${key.toUpperCase()}`, [key]: value });
      }
    });
    chrome.storage.sync.get('backgroundMode', (d) => {
      if (d.backgroundMode) {
        const settings = {};
        settings[key] = value;
        chrome.runtime.sendMessage({ type: 'UPDATE_OFFSCREEN_SETTINGS', settings });
      }
    });
  };
  const updateParam = debounce(_updateParam, 80);

  speedInput.oninput = () => { speedValue.textContent = String(speedInput.value); updateParam('speed', parseFloat(speedInput.value)); };
  depthInput.oninput = () => { depthValue.textContent = String(depthInput.value); updateParam('depth', parseFloat(depthInput.value)); };
  elevationInput.oninput = () => { elevationValue.textContent = String(elevationInput.value); updateParam('elevation', parseFloat(elevationInput.value)); };
  distanceInput.oninput = () => { distanceValue.textContent = String(distanceInput.value); updateParam('distance', parseFloat(distanceInput.value)); };

  reverbInput.oninput = () => { reverbValue.textContent = String(reverbInput.value); updateParam('reverb', parseFloat(reverbInput.value)); };
  chorusInput.oninput = () => { chorusValue.textContent = String(chorusInput.value); updateParam('chorus', parseFloat(chorusInput.value)); };
  chorusRateInput.oninput = () => { chorusRateValue.textContent = String(chorusRateInput.value); updateParam('chorusRate', parseFloat(chorusRateInput.value)); };

  delayInput.oninput = () => { delayValue.textContent = String(delayInput.value); updateParam('delay', parseFloat(delayInput.value)); };
  delayTimeInput.oninput = () => { delayTimeValue.textContent = String(delayTimeInput.value); updateParam('delayTime', parseFloat(delayTimeInput.value)); };
  delayFeedbackInput.oninput = () => { delayFeedbackValue.textContent = String(delayFeedbackInput.value); updateParam('delayFeedback', parseFloat(delayFeedbackInput.value)); };

  stereoWidthInput.oninput = () => { stereoWidthValue.textContent = String(stereoWidthInput.value); updateParam('stereoWidth', parseFloat(stereoWidthInput.value)); };
  masterInput.oninput = () => { masterValue.textContent = String(masterInput.value); updateParam('master', parseFloat(masterInput.value)); };
  compressorInput.oninput = () => { compressorValue.textContent = String(compressorInput.value); updateParam('compressor', parseFloat(compressorInput.value)); };

  // Новые эффекты
  if (distortionInput) distortionInput.oninput = () => { distortionValue.textContent = String(distortionInput.value); updateParam('distortion', parseFloat(distortionInput.value)); };
  if (flangerDepthInput) flangerDepthInput.oninput = () => { flangerDepthValue.textContent = String(flangerDepthInput.value); updateParam('flangerDepth', parseFloat(flangerDepthInput.value)); };
  if (flangerRateInput) flangerRateInput.oninput = () => { flangerRateValue.textContent = String(flangerRateInput.value); updateParam('flangerRate', parseFloat(flangerRateInput.value)); };
  if (autotuneInput) autotuneInput.oninput = () => { autotuneValue.textContent = String(autotuneInput.value); updateParam('autotune', parseFloat(autotuneInput.value)); };
  if (amplifierInput) amplifierInput.oninput = () => { amplifierValue.textContent = String(amplifierInput.value); updateParam('amplifier', parseFloat(amplifierInput.value)); };
  if (bitcrusherInput) bitcrusherInput.oninput = () => { bitcrusherValue.textContent = String(bitcrusherInput.value); updateParam('bitcrusher', parseInt(bitcrusherInput.value, 10)); };
  if (vinylInput) vinylInput.oninput = () => { vinylValue.textContent = String(vinylInput.value); updateParam('vinyl', parseFloat(vinylInput.value)); };

  const debouncedSendEq = debounce((tabId, index, value) => {
    chrome.tabs.sendMessage(tabId, { type: 'SET_EQ', band: index, gain: value });
  }, 80);

  eqSliders.forEach((slider, index) => {
    slider.oninput = () => {
      chrome.storage.sync.get('eq', (data) => {
        const eq = data.eq || new Array(eqSliders.length).fill(0);
        eq[index] = parseFloat(slider.value);
        chrome.storage.sync.set({ eq });
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]) debouncedSendEq(tabs[0].id, index, eq[index]);
        });
      });
    };
  });

  const tabs = document.querySelectorAll('.tab-btn');
  tabs.forEach((tab) => {
    tab.onclick = () => {
      const activeTab = document.querySelector('.tab-btn.active');
      const activeContent = document.querySelector('.tab-content.active');
      if (activeTab) activeTab.classList.remove('active');
      if (activeContent) activeContent.classList.remove('active');
      const newTabId = tab.getAttribute('data-tab');
      const newContent = document.getElementById(newTabId);
      tab.classList.add('active');
      if (newContent) newContent.classList.add('active');
    };
  });

  // Кнопки пресетов эквалайзера на вкладке Эквалайзер
  const eqPresetButtons = document.querySelectorAll('#equalizer .eq-presets .preset-btn');
  const eqPresets = {
    flat:   [0,0,0,0,0,0,0,0,0,0],
    bass:   [6,4,2,0,-1,-2,-3,-4,-5,-6],
    vocal:  [-2,-1,0,3,4,2,0,-1,-2,-3],
    treble: [-6,-5,-4,-3,-2,-1,2,4,5,6],
    rock:   [4,2,0,2,3,2,1,0,1,2],
    pop:    [2,1,0,1,2,2,1,0,1,2],
    classical: [0,0,1,2,2,1,0,0,0,1],
    jazz:   [0,2,2,1,0,1,2,2,1,0]
  };
  eqPresetButtons.forEach(btn => {
    btn.onclick = () => {
      const presetName = btn.getAttribute('data-preset');
      const gains = eqPresets[presetName];
      if (!gains) return;
      // Обновляем storage и UI, отправляем сообщения в content.js
      chrome.storage.sync.set({ eq: gains }, () => {
        eqSliders.forEach((slider, index) => {
          const gain = gains[index] || 0;
          slider.value = String(gain);
        });
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (!tabs[0]) return;
          gains.forEach((gain, index) => {
            chrome.tabs.sendMessage(tabs[0].id, { type: 'SET_EQ', band: index, gain });
          });
        });
      });
    };
  });

  // Пресеты
  const presetSelect = document.getElementById('preset-select');
  const presetApply = document.getElementById('preset-apply');
  const presetSave = document.getElementById('preset-save');
  const presetDelete = document.getElementById('preset-delete');

  presetApply.onclick = () => {
    const val = presetSelect.value;
    chrome.storage.sync.get(['presets'], (data) => {
      const [kind, name] = val.split(':');
      const builtin = {
        Soft: { speed: 0.04, depth: 0.8, reverb: 0.3, chorus: 0.1, stereoWidth: 1.1 },
        Club: { speed: 0.12, depth: 2.0, reverb: 0.7, delay: 0.2, stereoWidth: 1.4 },
        Vocal: { speed: 0.06, depth: 1.0, reverb: 0.2 }
      };
      const preset = kind === 'builtin' ? builtin[name] : (data.presets || {})[name];
      if (!preset) return;
      chrome.storage.sync.set({ activePreset: val, ...preset });
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          Object.entries(preset).forEach(([k, v]) => {
            chrome.tabs.sendMessage(tabs[0].id, { type: `SET_${k.toUpperCase()}`, [k]: v });
          });
        }
      });
    });
  };

  presetSave.onclick = () => {
    const name = prompt('Название пресета:');
    if (!name) return;
    chrome.storage.sync.get(['presets','speed','depth','elevation','distance','reverb','chorus','chorusRate','delay','delayTime','delayFeedback','stereoWidth','master','compressor','eq'], (data) => {
      const presets = data.presets || {};
      presets[name] = {
        speed: data.speed, depth: data.depth, elevation: data.elevation, distance: data.distance,
        reverb: data.reverb, chorus: data.chorus, chorusRate: data.chorusRate,
        delay: data.delay, delayTime: data.delayTime, delayFeedback: data.delayFeedback,
        stereoWidth: data.stereoWidth, master: data.master, compressor: data.compressor,
        eq: data.eq
      };
      chrome.storage.sync.set({ presets }, () => {
        const o = document.createElement('option'); o.value = `user:${name}`; o.textContent = name; presetSelect.appendChild(o); presetSelect.value = `user:${name}`;
      });
    });
  };

  presetDelete.onclick = () => {
    const val = presetSelect.value;
    const [kind, name] = val.split(':');
    if (kind !== 'user') return alert('Удалять можно только пользовательские пресеты');
    chrome.storage.sync.get(['presets'], (data) => {
      const presets = data.presets || {};
      delete presets[name];
      chrome.storage.sync.set({ presets }, () => {
        const opt = Array.from(presetSelect.options).find(o => o.value === val);
        if (opt) opt.remove();
        presetSelect.selectedIndex = 0;
      });
    });
  };

  const updateStatus = (enabled) => {
    const statusIndicator = document.getElementById('status-indicator');
    const statusText = document.getElementById('status-text');
    if (enabled) {
      statusIndicator.classList.remove('status-off');
      statusIndicator.classList.add('status-on');
      statusText.textContent = '8D эффект включен';
    } else {
      statusIndicator.classList.remove('status-on');
      statusIndicator.classList.add('status-off');
      statusText.textContent = '8D эффект выключен';
    }
  };

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.enabled) updateStatus(changes.enabled.newValue);
  });

  chrome.storage.sync.get('enabled', (data) => { updateStatus(data.enabled); });
  
  // Функция обновления кнопки фонового режима
  const updateBackgroundButton = (isBackgroundMode) => {
    if (isBackgroundMode) {
      backgroundBtn.classList.add('active');
      backgroundBtn.title = 'Отключить фоновое воспроизведение';
    } else {
      backgroundBtn.classList.remove('active');
      backgroundBtn.title = 'Включить фоновое воспроизведение';
    }
  };
  
  // Обработчик кнопки фонового режима
  backgroundBtn.onclick = () => {
    chrome.storage.sync.get('backgroundMode', (data) => {
      const backgroundMode = !data.backgroundMode;
      chrome.storage.sync.set({ backgroundMode });
      updateBackgroundButton(backgroundMode);
      
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]) return;
        const tabId = tabs[0].id;
        const msgType = backgroundMode ? 'ENABLE_BACKGROUND_MODE' : 'DISABLE_BACKGROUND_MODE';
        
        chrome.runtime.sendMessage({ type: msgType, tabId }, (resp) => {
          if (!resp || !resp.success) {
            chrome.tabs.sendMessage(tabId, { type: msgType }, () => {});
          }
        });
      });
    });
  };
  
  // Слушаем изменения в настройках фонового режима
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.backgroundMode) {
      updateBackgroundButton(changes.backgroundMode.newValue);
    }
  });
  
  const updateContentTypeInfo = () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_CONTENT_TYPE' }, (response) => {
          const contentTypeElement = document.getElementById('content-type');
          if (response && response.contentType) {
            switch (response.contentType) {
              case 'shorts': contentTypeElement.textContent = '🎬 YouTube Shorts'; contentTypeElement.style.color = '#ff6b6b'; break;
              case 'video': contentTypeElement.textContent = '📺 YouTube Видео'; contentTypeElement.style.color = '#4ecdc4'; break;
              default: contentTypeElement.textContent = '🎬 YouTube'; contentTypeElement.style.color = '#95a5a6';
            }
          } else {
            contentTypeElement.textContent = '❓ Тип не определён';
            contentTypeElement.style.color = '#95a5a6';
          }
        });
      }
    });
    setTimeout(updateContentTypeInfo, 3000);
  };
  updateContentTypeInfo();
  
  sofaHrtfToggle.onclick = () => {
    const currentEnabled = sofaHrtfToggle.getAttribute('data-enabled') === 'true';
    const newEnabled = !currentEnabled;
    const statusSpan = sofaHrtfToggle.querySelector('.hrtf-status');
    const originalText = statusSpan.textContent;
    statusSpan.textContent = 'Загрузка...';
    chrome.storage.sync.set({ sofaHrtf: newEnabled });
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return;
      chrome.tabs.sendMessage(tabs[0].id, { type: 'TOGGLE_SOFA_HRTF', enabled: newEnabled }, (response) => {
        if (response && response.success) {
          updateSofaHrtfToggle(newEnabled);
        } else {
          statusSpan.textContent = originalText;
          console.error('Ошибка переключения SOFA HRTF:', response && response.error);
        }
      });
    });
  };
});
