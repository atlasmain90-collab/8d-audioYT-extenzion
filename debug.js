console.log('🔍 Диагностика 8D Audio расширения запущена!');
console.log('📍 debug.js успешно загружен');

window.debug8D = {
  loaded: true,
  timestamp: new Date().toISOString()
};

console.log('⏰ Время загрузки:', window.debug8D.timestamp);

console.log('📋 Системная информация:');
console.log('- URL:', window.location.href);
console.log('- User Agent:', navigator.userAgent);
console.log('- Состояние документа:', document.readyState);

console.log('🎵 Web Audio API:');
console.log('- AudioContext доступен:', !!(window.AudioContext || window.webkitAudioContext));

try {
  const testCtx = new (window.AudioContext || window.webkitAudioContext)();
  console.log('- AudioContext создан успешно');
  console.log('- Состояние AudioContext:', testCtx.state);
  console.log('- Sample Rate:', testCtx.sampleRate);
  testCtx.close();
} catch (error) {
  console.error('- Ошибка создания AudioContext:', error);
}

console.log('📺 Видео элементы:');
const videos = document.querySelectorAll('video');
console.log(`- Найдено видео элементов: ${videos.length}`);

videos.forEach((video, index) => {
  console.log(`- Видео ${index + 1}:`);
  console.log('  - Ready State:', video.readyState);
  console.log('  - Current Time:', video.currentTime);
  console.log('  - Duration:', video.duration);
  console.log('  - Paused:', video.paused);
  console.log('  - Volume:', video.volume);
  console.log('  - Source:', video.src || video.currentSrc);
});

console.log('🔧 Chrome Extension API:');
console.log('- chrome доступен:', typeof chrome !== 'undefined');
console.log('- chrome.runtime доступен:', !!(chrome && chrome.runtime));
console.log('- chrome.storage доступен:', !!(chrome && chrome.storage));

function runPeriodicDiagnostic() {
  console.log('\n🔄 Периодическая диагностика (каждые 5 сек):');
  
  const videos = document.querySelectorAll('video');
  if (videos.length > 0) {
    const video = videos[0];
    console.log('- Видео найдено, Ready State:', video.readyState);
    console.log('- Playing:', !video.paused);
    console.log('- Current Time:', video.currentTime.toFixed(2));
  } else {
    console.log('- Видео не найдено');
  }
  
  if (typeof audioProcessor !== 'undefined' && audioProcessor) {
    console.log('- AudioProcessor создан:', true);
    console.log('- AudioProcessor инициализирован:', audioProcessor.initialized);
    console.log('- AudioProcessor включен:', audioProcessor.enabled);
    if (audioProcessor.audioCtx) {
      console.log('- AudioContext состояние:', audioProcessor.audioCtx.state);
    }
  } else {
    console.log('- AudioProcessor не найден');
  }
}

setInterval(runPeriodicDiagnostic, 5000);

document.addEventListener('DOMContentLoaded', () => {
  console.log('📄 DOMContentLoaded событие получено');
});

const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    if (mutation.type === 'childList') {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === 1 && node.tagName === 'VIDEO') {
          console.log('🎬 Новый видео элемент добавлен:', node);
        }
      });
    }
  });
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});

console.log('✅ Диагностика запущена. Проверяйте консоль каждые 5 секунд.');
