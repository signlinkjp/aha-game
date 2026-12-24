/* Tiny WebAudio synth: BGM + SE (no audio files, $0)
   BGM v1.0.2: brighter, warmer and slower.
   - Major-key melody in mid register (C4–C5) instead of a high fast motif
   - Round sine lead + soft triangle body, with a gentle low-pass filter to tame harsh highs
   - Tempo lowered from ~97 BPM (620 ms) to 72 BPM (833 ms) */
(function () {
  const A = { ctx: null, bgmTimer: null, bgmOn: false, step: 0, held: false, bgmOut: null };

  /* ---------- BGM sound design (exported for settings/tests) ---------- */
  const BGM = {
    bpm: 72,
    intervalMs: 833,            // 60 / 72 * 1000 ≈ 833 ms  (was 620 ms ≈ 97 BPM)
    scale: 'major',
    wave: 'sine',               // round lead
    bodyWave: 'triangle',       // soft warm body one octave lower
    lowpassHz: 1800,            // tames high-frequency harshness ("トゲ" なし)
    lowpassQ: 0.4,
    // C major, mid register: C4 E4 G4 C5 A4 G4 E4 D4
    notes: [261.63, 329.63, 392.00, 523.25, 440.00, 392.00, 329.63, 293.66],
    // gentle pad (fifth / third below) every 4 beats
    padNotes: [196.00, 164.81], // G3, E3
    noteDur: 1.05,              // seconds (longer, rounder notes)
    bodyDur: 1.55,
    attack: 0.06,               // soft attack instead of a click
    leadVol: 0.075,
    bodyVol: 0.040,
    padVol: 0.028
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
    config() { return Object.assign({}, BGM, { notes: BGM.notes.slice(), padNotes: BGM.padNotes.slice() }); },
    startBgm() {
      if (A.bgmOn) return;
      const c = ctx(); if (!c) return;
      A.bgmOn = true; A.step = 0;
      const bus = bgmBus(c);
      const tick = () => {
        if (!A.bgmOn) return;
        const s = window.Settings.get();
        if (s.bgm && s.bgmVol > 0) {
          const base = BGM.leadVol * (s.bgmVol / 100);
          const f = BGM.notes[A.step % BGM.notes.length];
          // round sine lead
          tone(f, BGM.noteDur, BGM.wave, base, 0, null, { attack: BGM.attack, bus });
          // warm soft body one octave lower
          tone(f / 2, BGM.bodyDur, BGM.bodyWave, BGM.bodyVol * (s.bgmVol / 100), 0, null, { attack: BGM.attack, bus });
          // gentle pad every 4 beats
          if (A.step % 4 === 0) {
            const pad = BGM.padNotes[(A.step / 4) % BGM.padNotes.length];
            tone(pad, 2.2, 'sine', BGM.padVol * (s.bgmVol / 100), 0.18, null, { attack: 0.12, bus });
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
        lowpassHz: BGM.lowpassHz, step: A.step
      };
    }
  };
})();
