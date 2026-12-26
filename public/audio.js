// === HE THONG AM THANH NANG CAP: NHAC NEN HOP AM + DRUMS + SFX + TTS ===

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.bgmFilter = null;
    this.unlocked = false;

    this.settings = {
      bgmTrack: 'funny', // 'funny' | 'tense' | 'chill'
      bgmEnabled: true,
      bgmVolume: 0.42,
      sfxEnabled: true,
      sfxVolume: 0.72,
      voiceEnabled: true,
      voiceVolume: 0.95,
      voiceStyle: 'google' // 'google' | 'mc' | 'male' | 'chibi'
    };

    this.tension = 0;
    this.bgmTimer = null;
    this.stepIdx = 0;
    this.noiseBuffer = null;
    this.voiceQueue = [];
    this.voicePlaying = false;
    this.currentAudioEl = null;
    this.voiceAbort = null;
    this.voiceGenId = 0;
    this.onVoiceStatus = null;
  }

  updateSettings(s) {
    if (!s) return;
    if (s.bgmTrack) this.settings.bgmTrack = s.bgmTrack;
    this.settings.bgmEnabled = s.bgmEnabled !== false;
    this.settings.bgmVolume = Number(s.bgmVolume ?? 0.42);
    this.settings.sfxEnabled = s.sfxEnabled !== false;
    this.settings.sfxVolume = Number(s.sfxVolume ?? 0.72);
    this.settings.voiceEnabled = s.voiceEnabled !== false;
    this.settings.voiceVolume = Number(s.voiceVolume ?? 0.95);
    if (s.voiceStyle) this.settings.voiceStyle = s.voiceStyle;

    if (this.bgmGain && this.ctx) {
      const duck = this.voicePlaying ? 0.34 : 1.0;
      const target = this.settings.bgmEnabled ? this.settings.bgmVolume * duck : 0;
      this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.1);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.settings.sfxEnabled ? this.settings.sfxVolume : 0, this.ctx.currentTime, 0.05);
    }
  }

  setTension(t) {
    this.tension = Math.max(0, Math.min(1, t));
  }

  async unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      // Warm compressor so music & explosions sound punchy without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.14;
      comp.connect(this.ctx.destination);
      this.master = comp;

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 3400;
      this.bgmFilter.Q.value = 0.6;
      this.bgmFilter.connect(this.master);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.connect(this.bgmFilter);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.master);

      this.noiseBuffer = this._createNoiseBuffer();
      this.updateSettings(this.settings);
      this._startBgmLoop();
    }
    if (this.ctx.state === 'suspended') {
      try { await this.ctx.resume(); } catch (_) {}
    }
    this.unlocked = this.ctx.state === 'running';
    return this.unlocked;
  }

  isRunning() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  _createNoiseBuffer() {
    const len = this.ctx.sampleRate * 1.2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _mToF(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  _playPluck(midi, duration, vol, type = 'triangle', detune = 0) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc2.type = 'sine';
    const f = this._mToF(midi);
    osc.frequency.setValueAtTime(f, t);
    osc2.frequency.setValueAtTime(f * 2, t);
    osc.detune.value = detune;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.22;

    osc.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + duration + 0.03);
    osc2.stop(t + duration + 0.03);
  }

  _playPadChord(notes, duration, vol) {
    const t = this.ctx.currentTime;
    notes.forEach((m, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this._mToF(m), t);
      osc.detune.value = (i - 1) * 4;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(t);
      osc.stop(t + duration + 0.05);
    });
  }

  _playKick(vol = 0.34, punch = 130) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(punch, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.bgmGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  _playClap(vol = 0.14) {
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1750;
    f.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(f);
    f.connect(g);
    g.connect(this.bgmGain);
    src.start(t);
    src.stop(t + 0.1);
  }

  _playHat(vol = 0.055, dur = 0.04) {
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.bgmGain);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  _startBgmLoop() {
    if (this.bgmTimer) clearTimeout(this.bgmTimer);
    const loop = () => {
      if (this.ctx && this.ctx.state === 'running' && this.settings.bgmEnabled) {
        this._tickMusic(this.stepIdx++);
      }
      const track = this.settings.bgmTrack || 'funny';
      const baseBpmMap = {
        funny: 118,
        tense: 124,
        chill: 92,
        vinahouse: 134,
        circus: 132,
        tropical: 110,
        arcade: 138
      };
      const baseBpm = baseBpmMap[track] || 118;
      // Gently increase excitement when nearing burst!
      const bpm = baseBpm + Math.pow(this.tension, 1.5) * 38;
      const swing = this.stepIdx % 2 === 1 ? 1.07 : 0.93;
      const stepMs = ((60 / bpm) / 2) * 1000 * (track === 'chill' || track === 'tropical' ? swing : 1.0);
      this.bgmTimer = setTimeout(loop, stepMs);
    };
    loop();
  }

  _tickMusic(step) {
    const track = this.settings.bgmTrack || 'funny';
    const bar = Math.floor(step / 8) % 4; // 4 bars, 8 eighth-notes per bar = 32 steps
    const s = step % 8;

    // Warm filter opens up as danger rises!
    if (this.bgmFilter) {
      const targetFreq = track === 'chill' ? 2200 : 2800 + this.tension * 2600;
      this.bgmFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.15);
    }

    if (track === 'vinahouse') {
      // 134 BPM TikTok Vinahouse Club Remix: Am -> F -> C -> G
      const chords = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
      const bass = [45, 41, 48, 43];
      const lead = [
        [76, 0, 76, 79, 81, 0, 76, 72],
        [77, 0, 77, 81, 79, 0, 72, 69],
        [79, 0, 76, 79, 84, 0, 79, 76],
        [74, 0, 79, 76, 74, 0, 71, 67]
      ];
      if (s === 0) this._playPadChord(chords[bar], 0.95, 0.08);
      // Signature punchy 4-on-the-floor kick & offbeat club bass!
      if (s % 2 === 0) this._playKick(0.42, 148);
      if (s % 2 === 1) { this._playPluck(bass[bar], 0.16, 0.3, 'sawtooth'); this._playHat(0.065, 0.055); }
      if (s === 2 || s === 6) this._playClap(0.16);
      if (lead[bar][s]) this._playPluck(lead[bar][s], 0.18, 0.18, 'square', 5);
    } else if (track === 'circus') {
      // 132 BPM Hilarious Cartoon Slapstick / Oom-pah!
      const bassOom = [48, 43, 45, 43];
      const chordPah = [[60, 64, 67], [59, 62, 67], [57, 60, 65], [55, 59, 62]];
      const xylo = [
        [72, 73, 74, 76, 79, 0, 76, 72],
        [74, 0, 71, 0, 79, 77, 76, 74],
        [72, 76, 79, 81, 79, 0, 72, 74],
        [76, 75, 74, 71, 72, 0, 79, 0]
      ];
      if (s === 0 || s === 4) { this._playPluck(bassOom[bar], 0.22, 0.3, 'triangle'); this._playKick(0.28, 120); }
      if (s === 2 || s === 6) { this._playPadChord(chordPah[bar], 0.16, 0.1); this._playClap(0.11); }
      if (xylo[bar][s]) this._playPluck(xylo[bar][s], 0.16, 0.18, 'triangle', 6);
      if (s % 2 === 1) this._playHat(0.04, 0.03);
    } else if (track === 'tropical') {
      // 110 BPM Sunny Island Coconut Steel-Drum Groove: F -> G -> Em -> Am
      const chords = [[53, 57, 60], [55, 59, 62], [52, 55, 59], [57, 60, 64]];
      const bass = [41, 43, 40, 45];
      const steel = [
        [77, 0, 81, 0, 79, 77, 72, 0],
        [79, 0, 83, 0, 81, 79, 74, 0],
        [76, 0, 79, 0, 83, 79, 76, 0],
        [81, 0, 76, 79, 81, 0, 84, 79]
      ];
      if (s === 0) this._playPluck(bass[bar], 0.45, 0.26, 'sine');
      if (s === 3) this._playPluck(bass[bar] + 7, 0.22, 0.16, 'sine');
      if (s === 2 || s === 6) this._playPadChord(chords[bar], 0.24, 0.085); // reggae offbeat skank!
      if (steel[bar][s]) this._playPluck(steel[bar][s], 0.28, 0.18, 'sine', 8);
      if (s === 0 || s === 4) this._playKick(0.28, 112);
      if (s === 4) this._playClap(0.09);
      this._playHat(s % 2 === 0 ? 0.03 : 0.05, 0.035);
    } else if (track === 'arcade') {
      // 138 BPM Retro 8-Bit Chiptune Adventure: C -> Am -> Dm -> G
      const arp = [
        [60, 64, 67, 72, 67, 64, 72, 76],
        [57, 60, 64, 69, 64, 60, 69, 72],
        [62, 65, 69, 74, 69, 65, 74, 77],
        [55, 59, 62, 67, 71, 67, 74, 79]
      ];
      const bass = [36, 33, 38, 43];
      const lead = [
        [84, 0, 83, 84, 79, 0, 76, 79],
        [81, 0, 79, 81, 76, 0, 72, 76],
        [77, 0, 76, 77, 74, 0, 81, 0],
        [79, 79, 76, 74, 71, 0, 79, 0]
      ];
      this._playPluck(arp[bar][s], 0.12, 0.1, 'square');
      if (s % 2 === 0) this._playPluck(bass[bar] + (s === 4 ? 12 : 0), 0.15, 0.22, 'sawtooth');
      if (lead[bar][s]) this._playPluck(lead[bar][s], 0.18, 0.15, 'square', -4);
      if (s === 0 || s === 4) this._playKick(0.3, 132);
      if (s === 2 || s === 6) this._playClap(0.11);
      if (s % 2 === 1) this._playHat(0.045, 0.025);
    } else if (track === 'chill') {
      // Cmaj7 -> Am7 -> Fmaj7 -> G6
      const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 64]];
      const bass = [48, 45, 41, 43];
      const lead = [
        [76, 0, 74, 72, 0, 76, 0, 79],
        [72, 0, 71, 69, 0, 72, 0, 76],
        [72, 0, 69, 65, 0, 69, 0, 72],
        [71, 0, 67, 62, 0, 67, 71, 74]
      ];
      if (s === 0) { this._playPadChord(chords[bar], 1.7, 0.085); this._playPluck(bass[bar], 0.9, 0.24, 'sine'); }
      if (s === 4) { this._playPluck(bass[bar] + 7, 0.5, 0.16, 'sine'); }
      if (lead[bar][s]) this._playPluck(lead[bar][s], 0.36, 0.14, 'triangle', 3);
      if (s === 0 || s === 3) this._playKick(0.24, 105);
      if (s === 4) this._playClap(0.08);
      if (s % 2 === 1) this._playHat(0.035, 0.04);
    } else if (track === 'tense' || this.tension > 0.72) {
      // Dramatic suspenseful chase: Dm -> Bb -> Gm -> A7
      const chords = [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64]];
      const bass = [38, 34, 43, 45];
      const lead = [
        [74, 0, 77, 74, 76, 0, 74, 72],
        [70, 0, 74, 70, 72, 0, 70, 69],
        [67, 0, 70, 74, 70, 0, 67, 65],
        [69, 73, 76, 0, 79, 76, 73, 70]
      ];
      if (s === 0) this._playPadChord(chords[bar], 0.95, 0.08);
      if (s % 2 === 0) this._playPluck(bass[bar], 0.24, 0.25, 'sawtooth');
      if (lead[bar][s]) this._playPluck(lead[bar][s], 0.2, 0.14, 'triangle');
      if (s === 0 || s === 4 || (this.tension > 0.8 && s === 6)) this._playKick(0.32, 138);
      if (s === 2 || s === 6) this._playClap(0.11);
      this._playHat(this.tension > 0.8 ? 0.055 : 0.038, 0.03);
    } else {
      // FUNNY TIKTOK GROOVE (bouncy upbeat marimba + warm chords + clap!): C -> G -> Am -> F
      const chords = [[60, 64, 67], [59, 62, 67], [57, 60, 64], [57, 60, 65]];
      const bass = [48, 43, 45, 41];
      const melody = [
        [72, 76, 79, 0, 76, 79, 84, 0],
        [79, 74, 71, 0, 74, 76, 79, 0],
        [76, 72, 69, 0, 72, 76, 79, 76],
        [77, 72, 69, 0, 72, 74, 76, 74]
      ];
      if (s === 0) this._playPadChord(chords[bar], 1.1, 0.075);
      // Bouncy bass octave jump
      if (s === 0 || s === 4) this._playPluck(bass[bar], 0.28, 0.28, 'triangle');
      if (s === 2 || s === 6) this._playPluck(bass[bar] + 12, 0.16, 0.14, 'sine');
      // Catchy marimba hook
      if (melody[bar][s]) this._playPluck(melody[bar][s], 0.26, 0.16, 'triangle', 4);
      // Upbeat pop beat
      if (s === 0 || s === 4) this._playKick(0.32, 128);
      if (s === 2 || s === 6) this._playClap(0.11);
      if (s % 2 === 1) this._playHat(0.042, 0.035);
    }

    // Heartbeat thump when fruit is about to explode!
    if (this.tension > 0.74 && (s === 0 || s === 2)) {
      this._playKick(0.38 + (this.tension - 0.74) * 0.6, s === 0 ? 78 : 92);
    }
  }

  playStep() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140 + Math.random() * 40, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.055);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(t); osc.stop(t + 0.07);
  }

  playBandPick() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(t); osc.stop(t + 0.09);
  }

  playBandSnap(tension = 0) {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const pitchBoost = 1 + tension * 0.9;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220 * pitchBoost, t);
    osc.frequency.exponentialRampToValueAtTime(92 * pitchBoost, t + 0.045);
    osc.frequency.exponentialRampToValueAtTime(175 * pitchBoost, t + 0.09);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 980 * pitchBoost; filter.Q.value = 3.0;
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(filter); filter.connect(g); g.connect(this.sfxGain);
    osc.start(t); osc.stop(t + 0.13);
  }

  playBandRemove() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.16);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(t); osc.stop(t + 0.2);
  }

  playFruitSwitch() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.05;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.2, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
      osc.connect(g); g.connect(this.sfxGain);
      osc.start(st); osc.stop(st + 0.28);
    });
  }

  playCreak() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420 + Math.random() * 280, t);
    filter.Q.value = 8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(filter); filter.connect(g); g.connect(this.sfxGain);
    src.start(t); src.stop(t + 0.16);
  }

  playGiftChime(isVip = false) {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const notes = isVip ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = isVip ? 'triangle' : 'sine';
      const start = t + idx * 0.06;
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(isVip ? 0.25 : 0.16, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + (isVip ? 0.42 : 0.24));
      osc.connect(g); g.connect(this.sfxGain);
      osc.start(start); osc.stop(start + 0.45);
    });
  }

  playExplosion() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.55);
    sg.gain.setValueAtTime(0.85, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    sub.connect(sg); sg.connect(this.sfxGain);
    sub.start(t); sub.stop(t + 0.68);

    const n1 = this.ctx.createBufferSource(); n1.buffer = this.noiseBuffer;
    const f1 = this.ctx.createBiquadFilter(); f1.type = 'lowpass';
    f1.frequency.setValueAtTime(2900, t); f1.frequency.exponentialRampToValueAtTime(240, t + 0.5);
    const ng = this.ctx.createGain(); ng.gain.setValueAtTime(0.75, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    n1.connect(f1); f1.connect(ng); ng.connect(this.sfxGain);
    n1.start(t); n1.stop(t + 0.58);

    const n2 = this.ctx.createBufferSource(); n2.buffer = this.noiseBuffer;
    const f2 = this.ctx.createBiquadFilter(); f2.type = 'bandpass';
    f2.frequency.setValueAtTime(1350, t + 0.08); f2.frequency.exponentialRampToValueAtTime(320, t + 0.42); f2.Q.value = 1.6;
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.001, t + 0.08); g2.gain.linearRampToValueAtTime(0.45, t + 0.11); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    n2.connect(f2); f2.connect(g2); g2.connect(this.sfxGain);
    n2.start(t + 0.08); n2.stop(t + 0.48);
  }

  playSwatWhoosh() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.setValueAtTime(1900, t); f.frequency.exponentialRampToValueAtTime(280, t + 0.24); f.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.45, t + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t); src.stop(t + 0.28);

    // Comic bonk smack
    const bonk = this.ctx.createOscillator(); const bg = this.ctx.createGain();
    bonk.type = 'triangle';
    bonk.frequency.setValueAtTime(340, t); bonk.frequency.exponentialRampToValueAtTime(110, t + 0.11);
    bg.gain.setValueAtTime(0.38, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    bonk.connect(bg); bg.connect(this.sfxGain);
    bonk.start(t); bonk.stop(t + 0.14);
  }

  playYeahCheer() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1174.66, 1318.5].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + idx * 0.055;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st); g.gain.linearRampToValueAtTime(0.2, st + 0.015); g.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
      osc.connect(g); g.connect(this.sfxGain);
      osc.start(st); osc.stop(st + 0.36);
    });
  }

  playFruitDropPlop() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185, t);
    osc.frequency.exponentialRampToValueAtTime(88, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.16);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(t); osc.stop(t + 0.21);
  }

  playCurtainWhoosh() {
    if (!this.isRunning() || !this.settings.sfxEnabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, t); filter.frequency.exponentialRampToValueAtTime(1100, t + 0.22); filter.frequency.exponentialRampToValueAtTime(220, t + 0.55);
    filter.Q.value = 1.1;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.18); g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    src.connect(filter); filter.connect(g); g.connect(this.sfxGain);
    src.start(t); src.stop(t + 0.6);
  }

  stopCurrentVoice() {
    this.voiceGenId += 1;
    if (this.voiceAbort) {
      try { this.voiceAbort.abort(); } catch (_) {}
      this.voiceAbort = null;
    }
    if (this.currentAudioEl) {
      const el = this.currentAudioEl;
      this.currentAudioEl = null;
      try { el.onended = null; } catch (_) {}
      try { if (el.stop) el.stop(); } catch (_) {}
      try { if (el.pause) el.pause(); } catch (_) {}
    }
    this.voicePlaying = false;
  }

  enqueueVoice(text, priority = 'normal') {
    if (!this.settings.voiceEnabled || !text) return;
    // STRICT sequential non-overlapping playback: NEVER interrupt the line currently speaking!
    const cleanText = String(text).trim();
    if (!cleanText) return;
    // Deduplicate identical line already waiting in queue
    if (this.voiceQueue.some((q) => q.text === cleanText)) return;

    if (priority === 'high') {
      // High priority (gifts, fruit switches, explosion) jumps to FRONT of pending queue,
      // waiting politely until the current line finishes playing completely!
      this.voiceQueue.unshift({ text: cleanText, priority: 'high' });
      if (this.voiceQueue.length > 6) {
        // Drop oldest low-priority chatter first
        const lowIdx = this.voiceQueue.findIndex((q) => q.priority !== 'high');
        if (lowIdx !== -1) this.voiceQueue.splice(lowIdx, 1);
        else this.voiceQueue.pop();
      }
    } else {
      // Strictly skip idle/welcome chatter whenever ANY line is already playing or queued!
      if (this.voicePlaying || this.voiceQueue.length >= 1) return;
      this.voiceQueue.push({ text: cleanText, priority: 'normal' });
    }
    this._drainVoiceQueue();
  }

  async _drainVoiceQueue() {
    if (this.voicePlaying || this.voiceQueue.length === 0) return;
    const item = this.voiceQueue.shift();
    const myGen = ++this.voiceGenId;
    this.voicePlaying = true;
    if (this.onVoiceStatus) this.onVoiceStatus(true);
    this.updateSettings(this.settings);
    const url = `/api/tts?text=${encodeURIComponent(item.text)}`;
    const style = this.settings.voiceStyle || 'google';

    // 4 clean, non-muddy Vietnamese voice presets (strictly single-channel, zero overlap/echo!)
    const presets = {
      google: { rate: 1.0,  lp: 7200, filterType: 'peaking',   freq: 2400, gain: 1.2 },
      mc:     { rate: 1.12, lp: 8000, filterType: 'highshelf', freq: 2800, gain: 3.0 },
      sweet:  { rate: 1.04, lp: 6400, filterType: 'lowshelf',  freq: 360,  gain: 2.0 },
      chibi:  { rate: 1.19, lp: 5800, filterType: 'peaking',   freq: 2200, gain: 1.4 }
    };
    const p = presets[style] || presets.google;

    const finish = () => {
      // Ignore stale callbacks from aborted/replaced utterances!
      if (myGen !== this.voiceGenId) return;
      this.currentAudioEl = null;
      this.voiceAbort = null;
      this.voicePlaying = false;
      if (this.onVoiceStatus && this.voiceQueue.length === 0) this.onVoiceStatus(false);
      this.updateSettings(this.settings);
      setTimeout(() => {
        if (myGen === this.voiceGenId) this._drainVoiceQueue();
      }, 180);
    };

    try {
      if (this.ctx && this.ctx.state === 'running') {
        const controller = new AbortController();
        this.voiceAbort = controller;
        const res = await fetch(url, { signal: controller.signal });
        if (myGen !== this.voiceGenId) return;
        if (!res.ok) throw new Error('TTS fetch failed');
        const buf = await res.arrayBuffer();
        if (myGen !== this.voiceGenId) return;
        const audioBuf = await this.ctx.decodeAudioData(buf);
        if (myGen !== this.voiceGenId) return;

        const src = this.ctx.createBufferSource();
        src.buffer = audioBuf;
        src.playbackRate.value = p.rate;

        const eq = this.ctx.createBiquadFilter();
        eq.type = p.filterType;
        eq.frequency.value = p.freq;
        eq.gain.value = p.gain;

        // Soft lowpass tames harsh high-end sibilance on bright/chibi voices
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = p.lp;
        lp.Q.value = 0.5;

        const vg = this.ctx.createGain();
        vg.gain.value = Math.max(0, Math.min(1.25, this.settings.voiceVolume));

        src.connect(eq);
        eq.connect(lp);
        lp.connect(vg);
        vg.connect(this.master || this.ctx.destination);
        this.currentAudioEl = src;
        src.onended = finish;
        src.start();
        return;
      }
    } catch (err) {
      if (myGen !== this.voiceGenId || err?.name === 'AbortError') return;
    }

    if (myGen !== this.voiceGenId) return;
    const audio = new Audio(url);
    audio.preservesPitch = false;
    audio.playbackRate = p.rate;
    audio.volume = Math.max(0, Math.min(1, this.settings.voiceVolume));
    this.currentAudioEl = audio;
    audio.addEventListener('ended', finish, { once: true });
    audio.addEventListener('error', finish, { once: true });
    audio.play().catch(finish);
  }
}
