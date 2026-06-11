// Offscreen 8D Audio Processor
// Работает независимо от вкладок через tabCapture + Offscreen API

class Offscreen8D {
  constructor() {
    this.ctx = null;
    this.source = null;
    this.stream = null;
    this.nodes = {};
    this.angle = 0;
    this.speed = 0.05;
    this.depth = 1;
    this.elevation = 0;
    this.distance = 1;
    this.reverbLevel = 0.5;
    this.masterLevel = 1;
    this.eqBands = new Array(10).fill(0);
    this.eqFrequencies = [60, 170, 350, 1000, 3500, 5000, 10000, 12000, 14000, 16000];
    this.animInterval = null;
    this.enabled = false;
  }

  async start(streamId, settings) {
    this.stop();

    if (settings) {
      this.speed = settings.speed ?? 0.05;
      this.depth = settings.depth ?? 1;
      this.elevation = settings.elevation ?? 0;
      this.distance = settings.distance ?? 1;
      this.reverbLevel = settings.reverb ?? 0.5;
      this.masterLevel = settings.master ?? 1;
      if (settings.eq) this.eqBands = [...settings.eq];
    }

    this.ctx = new (window.AudioContext || window.webkitAudioContext)();

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      }
    });

    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.buildChain();

    this.enabled = true;
    this.animInterval = setInterval(() => this.animate(), 33);

    this.setupMediaSession();
    console.log('Offscreen 8D started');
  }

  buildChain() {
    this.nodes.input = this.ctx.createGain();

    this.nodes.eq = this.eqFrequencies.map((freq, i) => {
      const f = this.ctx.createBiquadFilter();
      f.type = i === 0 ? 'lowshelf' : i === this.eqFrequencies.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1;
      f.gain.value = this.eqBands[i];
      return f;
    });

    this.nodes.panner = this.ctx.createPanner();
    this.nodes.panner.panningModel = 'HRTF';
    this.nodes.panner.distanceModel = 'inverse';
    this.nodes.panner.refDistance = 1;
    this.nodes.panner.maxDistance = 10000;
    this.nodes.panner.rolloffFactor = 1;
    this.nodes.panner.coneInnerAngle = 360;
    this.nodes.panner.coneOuterAngle = 0;
    this.nodes.panner.coneOuterGain = 0;

    this.nodes.convolver = this.ctx.createConvolver();
    this.nodes.reverbGain = this.ctx.createGain();
    this.nodes.reverbGain.gain.value = this.reverbLevel;

    this.nodes.compressor = this.ctx.createDynamicsCompressor();
    this.nodes.compressor.threshold.value = -24;
    this.nodes.compressor.knee.value = 30;
    this.nodes.compressor.ratio.value = 4;
    this.nodes.compressor.attack.value = 0.01;
    this.nodes.compressor.release.value = 0.25;

    this.nodes.masterGain = this.ctx.createGain();
    this.nodes.masterGain.gain.value = this.masterLevel;

    this.source.connect(this.nodes.input);
    let last = this.nodes.input;
    for (const eq of this.nodes.eq) {
      last.connect(eq);
      last = eq;
    }
    last.connect(this.nodes.panner);

    this.nodes.panner.connect(this.nodes.masterGain);
    this.nodes.masterGain.connect(this.nodes.compressor);
    this.nodes.compressor.connect(this.ctx.destination);

    this.nodes.panner.connect(this.nodes.convolver);
    this.nodes.convolver.connect(this.nodes.reverbGain);
    this.nodes.reverbGain.connect(this.ctx.destination);

    const len = this.ctx.sampleRate * 2;
    const impulse = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2) * 0.1;
      }
    }
    this.nodes.convolver.buffer = impulse;

    if (this.ctx.listener.positionX) {
      this.ctx.listener.positionX.value = 0;
      this.ctx.listener.positionY.value = 0;
      this.ctx.listener.positionZ.value = 0;
      this.ctx.listener.forwardX.value = 0;
      this.ctx.listener.forwardY.value = 0;
      this.ctx.listener.forwardZ.value = -1;
      this.ctx.listener.upX.value = 0;
      this.ctx.listener.upY.value = 1;
      this.ctx.listener.upZ.value = 0;
    }
  }

  animate() {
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
  }

  stop() {
    this.enabled = false;
    if (this.animInterval) {
      clearInterval(this.animInterval);
      this.animInterval = null;
    }
    if (this.source) {
      try { this.source.disconnect(); } catch (e) {}
      this.source = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    if (this.ctx) {
      try { this.ctx.close(); } catch (e) {}
      this.ctx = null;
    }
  }

  updateSettings(s) {
    if (s.speed !== undefined) this.speed = s.speed;
    if (s.depth !== undefined) this.depth = s.depth;
    if (s.elevation !== undefined) this.elevation = s.elevation;
    if (s.distance !== undefined) this.distance = s.distance;
    if (s.reverb !== undefined && this.nodes.reverbGain) {
      this.reverbLevel = s.reverb;
      this.nodes.reverbGain.gain.value = s.reverb;
    }
    if (s.master !== undefined && this.nodes.masterGain) {
      this.masterLevel = s.master;
      this.nodes.masterGain.gain.value = s.master;
    }
    if (s.eq && this.nodes.eq) {
      s.eq.forEach((g, i) => {
        if (this.nodes.eq[i]) this.nodes.eq[i].gain.value = g;
      });
    }
  }

  setupMediaSession() {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: 'YouTube 8D Audio',
      artist: 'Background Playback',
      album: '8D Audio Pro'
    });
    navigator.mediaSession.setActionHandler('play', () => { this.enabled = true; });
    navigator.mediaSession.setActionHandler('pause', () => { this.enabled = false; });
    navigator.mediaSession.setActionHandler('stop', () => this.stop());
    navigator.mediaSession.playbackState = 'playing';
  }
}

const processor = new Offscreen8D();

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {
    case 'OFFSCREEN_START':
      processor.start(msg.streamId, msg.settings).then(() => {
        sendResponse({ success: true });
      }).catch(err => {
        sendResponse({ success: false, error: err.message });
      });
      return true;
    case 'OFFSCREEN_STOP':
      processor.stop();
      sendResponse({ success: true });
      break;
    case 'OFFSCREEN_UPDATE':
      processor.updateSettings(msg.settings);
      sendResponse({ success: true });
      break;
    default:
      sendResponse({ success: false, error: 'Unknown' });
  }
  return true;
});
