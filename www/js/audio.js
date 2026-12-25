/* Tiny WebAudio synth: BGM + SE (no audio files, $0)
   BGM v1.0.3: brighter and bouncier (by request: 「もう少し明るく、アップテンポでも良いかも」).
   - 112 BPM (was 72) in C major — bouncing eighth-note pop melody in the C5–A5 register
   - round sine lead + marimba-like triangle pluck, soft triangle bass on every beat,
     gentle C / Am pad — all through a 2600 Hz low-pass so it stays soft on the ears
   - loudness kept close to v1.0.2 */
(function () {
  const A = { ctx: null, bgmTimer: null, bgmOn: false, step: 0, held: false, bgmOut: null, voiceEl: null, voiceName: null, voicePlays: 0 };
  /* v1.0.8: opening voice「アハっ！」(Kokoro-82M jf_alpha, Apache-2.0 — assets/audio/CREDITS.md).
     A tiny bundled MP3, played inside the first tap so iOS/WKWebView autoplay rules allow it.
     Honours the sound settings: SE OFF or volume 0 = silent. */
  const VOICES = { 'opening-aha': 'assets/audio/opening-aha.mp3' };

  /* ---------- BGM sound design (exported for settings/tests) ---------- */
  const BGM = {
    bpm: 112,
    intervalMs: 268,            // eighth-note step: 60 / 112 / 2 * 1000 ≈ 267.9 ms (was 833 ms @ 72 BPM)
    beatMs: 536,                // quarter-note beat (60 / 112 * 1000)
    stepsPerBeat: 2,
    scale: 'major',
    key: 'C',
    wave: 'sine',               // round synth lead
    bodyWave: 'triangle',       // marimba-like pluck
    lowpassHz: 2600,            // soft highs — no harsh "トゲ"
    lowpassQ: 0.5,
    // 16-step (2 bars) bouncing C-major pentatonic melody (0 = rest): C5 E5 G5 A5 G5 E5 | D5 E5 G5 A5 G5 E5 C5
    notes: [523.25, 0, 659.25, 783.99, 880.00, 783.99, 659.25, 0, 587.33, 0, 659.25, 783.99, 880.00, 783.99, 659.25, 523.25],
    // soft bass on every beat (C3 G3 A3 F3)
    bassNotes: [130.81, 196.00, 220.00, 174.61],
    // gentle pad chord every 8 steps (bar 1: C major, bar 2: A minor)
    padChords: [[261.63, 329.63, 392.00], [220.00, 261.63, 329.63]],
    noteDur: 0.42,              // round bouncy lead
    hitDur: 0.30,               // marimba pluck decay
    bassDur: 0.50,
    padDur: 1.80,
    attack: 0.012,
    leadVol: 0.060,
    marimbaVol: 0.050,
    bassVol: 0.045,
    padVol: 0.020
  };

  function ctx() {
    if (!A.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { A.ctx = new C(); } catch (e) { return null; }
    }
    if (A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) { } }
    return A.ctx;
  }

  /* BGM bus: gentle low-pass so the melody stays soft and warm */
  function bgmBus(c) {
    if (A.bgmOut) return A.bgmOut;
    try {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = BGM.lowpassHz;
      f.Q.value = BGM.lowpassQ;
      f.connect(c.destination);
      A.bgmOut = f;
    } catch (e) { A.bgmOut = c.destination; }
    return A.bgmOut;
  }

  function tone(freq, dur, type, vol, delay, freqEnd, opts) {
    const c = ctx(); if (!c) return;
    const o2 = opts || {};
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const attack = Math.max(0.02, o2.attack || 0.02);
    const peak = Math.max(0.0002, vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(o2.bus || c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function seVol() {
    const s = window.Settings.get();
    return s.se ? (s.seVol / 100) : 0;
  }
  function bgmVol() {
    const s = window.Settings.get();
    return s.bgm ? (s.bgmVol / 100) : 0;
  }

  window.Audio2 = {
    unlock() { ctx(); },
    /* Play a bundled voice clip (no-op when SE is muted). Returns true when playback was started. */
    voice(name, opts) {
      const key = name || 'opening-aha';
      const src = VOICES[key];
      if (!src) return false;
      const s = window.Settings.get();
      const o = opts || {};
      const vol = o.force ? 1 : (s.se ? (s.seVol / 100) : 0);
      if (vol <= 0) { A.voiceName = key; A.voiceSkipped = (A.voiceSkipped || 0) + 1; return false; }
      try {
        if (!A.voiceEl || A.voiceEl.dataset.key !== key) {
          A.voiceEl = new Audio(src);
          A.voiceEl.preload = 'auto';
          A.voiceEl.dataset.key = key;
        }
        const el = A.voiceEl;
        try { el.pause(); el.currentTime = 0; } catch (e) { }
        el.volume = Math.min(1, Math.max(0, vol * 1.3));
        A.voiceName = key; A.voicePlays++;
        const p = el.play();
        if (p && p.catch) p.catch(() => { A.voiceBlocked = (A.voiceBlocked || 0) + 1; });
        return true;
      } catch (e) { return false; }
    },
    stopVoice() { try { if (A.voiceEl) { A.voiceEl.pause(); A.voiceEl.currentTime = 0; } } catch (e) { } },
    voiceInfo() { return { name: A.voiceName, plays: A.voicePlays, skipped: A.voiceSkipped || 0, blocked: A.voiceBlocked || 0, src: A.voiceName ? VOICES[A.voiceName] : null, playing: !!(A.voiceEl && !A.voiceEl.paused && !A.voiceEl.ended) }; },
    se(kind) {
      const v = seVol(); if (v <= 0) return;
      switch (kind) {
        case 'tap': tone(740, 0.08, 'triangle', 0.12 * v); break;
        case 'found':
          tone(880, 0.12, 'triangle', 0.16 * v, 0);
          tone(1318.5, 0.22, 'triangle', 0.16 * v, 0.09);
          break;
        case 'wrong':
          tone(220, 0.18, 'sawtooth', 0.09 * v, 0, 140);
          break;
        case 'clear':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.26, 'triangle', 0.15 * v, i * 0.09));
          break;
        case 'buzz':
          tone(988, 0.12, 'square', 0.12 * v);
          break;
        case 'tick': tone(440, 0.05, 'sine', 0.07 * v); break;
      }
    },
    vibrate(ms) {
      const s = window.Settings.get();
      if (s.vib && navigator.vibrate) { try { navigator.vibrate(ms || 25); } catch (e) { } }
    },
    /* BGM design table (used by the settings note and automated checks) */
    config() { return Object.assign({}, BGM, { notes: BGM.notes.slice(), bassNotes: BGM.bassNotes.slice(), padChords: BGM.padChords.map(c => c.slice()) }); },
    startBgm() {
      if (A.bgmOn) return;
      const c = ctx(); if (!c) return;
      A.bgmOn = true; A.step = 0;
      const bus = bgmBus(c);
      const tick = () => {
        if (!A.bgmOn) return;
        const s = window.Settings.get();
        if (s.bgm && s.bgmVol > 0) {
          const v = s.bgmVol / 100;
          const step = A.step % 16;
          const accent = (step % 2 === 0) ? 1 : 0.78;       // bounce: on-beat notes a touch stronger
          const f = BGM.notes[step];
          if (f) {
            // round sine lead
            tone(f, BGM.noteDur, BGM.wave, BGM.leadVol * v * accent, 0, null, { attack: BGM.attack, bus });
            // marimba-like pluck
            tone(f, BGM.hitDur, BGM.bodyWave, BGM.marimbaVol * v * accent, 0, null, { attack: 0.006, bus });
            // soft octave-below warmth on the first beat of each bar
            if (step % 4 === 0) tone(f / 2, BGM.noteDur * 1.3, 'sine', BGM.marimbaVol * 0.5 * v, 0, null, { attack: 0.02, bus });
          }
          // bouncy bass on every beat
          if (step % 2 === 0) {
            const b = BGM.bassNotes[(step / 2) % BGM.bassNotes.length];
            tone(b, BGM.bassDur, 'triangle', BGM.bassVol * v, 0, null, { attack: 0.018, bus });
          }
          // gentle pad chord each bar (C major / A minor)
          if (step === 0 || step === 8) {
            const chord = BGM.padChords[step === 8 ? 1 : 0];
            chord.forEach((cf, i) => tone(cf, BGM.padDur, 'sine', BGM.padVol * v, 0.05 + i * 0.02, null, { attack: 0.14, bus }));
          }
          A.step++;
        }
      };
      tick();
      A.bgmTimer = setInterval(tick, BGM.intervalMs);
    },
    stopBgm() {
      A.bgmOn = false;
      if (A.bgmTimer) { clearInterval(A.bgmTimer); A.bgmTimer = null; }
    },
    sync() {
      const s = window.Settings.get();
      if (s.bgm && !A.bgmOn && !A.held) this.startBgm();
      if ((!s.bgm || A.held) && A.bgmOn) this.stopBgm();
    },
    /* Temporarily hand the speakers over to media (e.g. a video's own audio). */
    hold() { A.held = true; this.stopBgm(); },
    /* Give the speakers back to BGM (respects the BGM ON/OFF setting). */
    release() { A.held = false; this.sync(); },
    /* Explicitly play BGM for photo puzzles (respects the BGM ON/OFF setting). */
    forPhoto() { A.held = false; this.sync(); },
    state() {
      return {
        bgmOn: A.bgmOn, held: !!A.held, bgmSetting: !!window.Settings.get().bgm,
        bpm: BGM.bpm, intervalMs: BGM.intervalMs, scale: BGM.scale, wave: BGM.wave,
        lowpassHz: BGM.lowpassHz, step: A.step,
        voice: A.voiceName, voicePlays: A.voicePlays, voiceSkipped: A.voiceSkipped || 0, voiceBlocked: A.voiceBlocked || 0
      };
    }
  };
})();
