// Real MP3 In-Car Radio Player + Live Web Audio Spectrum Visualizer
// Plays user-provided MP3 files from public/assets/music/ only (100% silent if no MP3 is present; zero procedural synth beeps).
export class FlowMusicRadio {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.audioEl = null;
    this.sourceNode = null;
    this.isPlaying = false;
    this.stationIdx = 0;

    this.stations = [
      { freq: '98.7 FM', name: 'CUSTOM RADIO // TRACK 01', file: './assets/music/track_01.mp3' },
      { freq: 'OFF', name: '电台静音', file: null },
    ];
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.65;
    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.audioEl = new Audio();
    this.audioEl.loop = true;
    this.audioEl.crossOrigin = 'anonymous';
    this.sourceNode = this.ctx.createMediaElementSource(this.audioEl);
    this.sourceNode.connect(this.masterGain);

    this.playStation();
  }

  getCurrent() {
    return this.stations[this.stationIdx];
  }

  nextStation() {
    this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.stationIdx = (this.stationIdx + 1) % this.stations.length;
    this.playStation();
    return this.getCurrent();
  }

  stopAll() {
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.isPlaying = false;
  }

  playStation() {
    this.stopAll();
    const st = this.getCurrent();
    if (!this.ctx || !st.file) return;

    this.audioEl.src = st.file;
    this.audioEl.play()
      .then(() => {
        this.isPlaying = true;
      })
      .catch(() => {
        // Stay cleanly silent if the user hasn't placed this MP3 yet
        this.isPlaying = false;
      });
  }

  // Returns 8 normalized spectrum bars (0..1) for the HUD visualizer
  getSpectrumBars() {
    if (!this.analyser || !this.freqData || !this.isPlaying) {
      return [0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08];
    }
    this.analyser.getByteFrequencyData(this.freqData);
    const bars = [];
    for (let i = 0; i < 8; i++) {
      bars.push(Math.max(0.08, this.freqData[i * 2] / 255));
    }
    return bars;
  }
}
