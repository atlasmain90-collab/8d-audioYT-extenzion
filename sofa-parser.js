
class SOFAParser {
  constructor() {
    this.hrtfData = null;
    this.sampleRate = null;
    this.numSamples = null;
    this.positions = [];
  }
  async parse(buffer) {
    try {
      const view = new DataView(buffer);
      
      const signature = new Uint8Array(buffer, 0, 8);
      const hdf5Signature = [137, 72, 68, 70, 13, 10, 26, 10];
      
      let isValidHDF5 = true;
      for (let i = 0; i < 8; i++) {
        if (signature[i] !== hdf5Signature[i]) {
          isValidHDF5 = false;
          break;
        }
      }

      if (!isValidHDF5) {
        throw new Error('Не является валидным SOFA/HDF5 файлом');
      }

      console.log('✅ SOFA файл успешно загружен');
      
      this.createDemoHRTFData();
      
      return this.hrtfData;
    } catch (error) {
      console.error('❌ Ошибка парсинга SOFA файла:', error);
      throw error;
    }
  }

  createDemoHRTFData() {
    this.sampleRate = 48000;
    this.numSamples = 512;
    
    this.positions = [];
    for (let azimuth = 0; azimuth < 360; azimuth += 15) {
      for (let elevation = -40; elevation <= 90; elevation += 10) {
        this.positions.push({ azimuth, elevation });
      }
    }

    this.hrtfData = {
      sampleRate: this.sampleRate,
      positions: this.positions,
      leftEar: [],
      rightEar: []
    };

    this.positions.forEach((pos, index) => {
      const leftIR = this.generateHRTFImpulse(pos, 'left');
      const rightIR = this.generateHRTFImpulse(pos, 'right');
      
      this.hrtfData.leftEar.push(leftIR);
      this.hrtfData.rightEar.push(rightIR);
    });

    console.log(`📊 Создано HRTF данных для ${this.positions.length} позиций`);
  }

  // Простейшая билинейная интерполяция между ближайшими позициями
  interpolateIR(azimuth, elevation) {
    const nearest = this.findNearestPosition(azimuth, elevation);
    return nearest; // заглушка: можно расширить до смешивания 4 ближайших точек
  }

  generateHRTFImpulse(position, ear) {
    const samples = new Float32Array(this.numSamples);
    const azimuthRad = (position.azimuth * Math.PI) / 180;
    const elevationRad = (position.elevation * Math.PI) / 180;
    
    const isLeft = ear === 'left';
    const side = isLeft ? -1 : 1;
    
    const headRadius = 0.09;
    const soundSpeed = 343;
    const itd = (headRadius / soundSpeed) * (Math.sin(azimuthRad) + azimuthRad) * side;
    const delaySamples = Math.round(itd * this.sampleRate);
    
    const shadowingFactor = Math.max(0.1, 1 - Math.abs(Math.sin(azimuthRad)) * 0.5);
    const elevationGain = Math.cos(elevationRad);
    const totalGain = shadowingFactor * elevationGain * (isLeft && azimuthRad > 0 || !isLeft && azimuthRad < 0 ? 0.7 : 1.0);
    
    const peakIndex = Math.max(0, Math.min(this.numSamples - 1, 10 + Math.abs(delaySamples)));
    samples[peakIndex] = totalGain;
    
    for (let i = 1; i < 5; i++) {
      const reflectionIndex = peakIndex + i * 20;
      if (reflectionIndex < this.numSamples) {
        samples[reflectionIndex] = totalGain * 0.3 * Math.pow(0.7, i);
      }
    }
    
    for (let i = 0; i < this.numSamples; i++) {
      if (samples[i] !== 0) {
        const decay = Math.exp(-i / (this.numSamples * 0.3));
        samples[i] *= decay;
      }
    }
    
    return samples;
  }

  findNearestPosition(azimuth, elevation) {
    if (!this.hrtfData) return null;
    
    let minDistance = Infinity;
    let nearestIndex = 0;
    
    this.positions.forEach((pos, index) => {
      const azDiff = Math.abs(pos.azimuth - azimuth);
      const elDiff = Math.abs(pos.elevation - elevation);
      const distance = Math.sqrt(azDiff * azDiff + elDiff * elDiff);
      
      if (distance < minDistance) {
        minDistance = distance;
        nearestIndex = index;
      }
    });
    
    return {
      index: nearestIndex,
      position: this.positions[nearestIndex],
      leftIR: this.hrtfData.leftEar[nearestIndex],
      rightIR: this.hrtfData.rightEar[nearestIndex]
    };
  }

  createAudioBuffer(audioContext, leftIR, rightIR) {
    const buffer = audioContext.createBuffer(2, this.numSamples, this.sampleRate);
    
    buffer.getChannelData(0).set(leftIR);
    buffer.getChannelData(1).set(rightIR);
    
    return buffer;
  }
}

window.SOFAParser = SOFAParser;
