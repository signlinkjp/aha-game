/* Tiny WebAudio synth: BGM + SE (no audio files, $0) */
(function () {
  const A = { ctx: null, bgmTimer: null, bgmOn: false, step: 0, held: false };
  const NOTE = [523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33];

  function ctx() {
    if (!A.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { A.ctx = new C(); } catch (e) { return null; }
    }
    if (A.ctx.state === 'suspended') { try { A.ctx.resume(); } catch (e) { } }
    return A.ctx;
  }

  function tone(freq, dur, type, vol, delay, freqEnd) {
    const c = ctx(); if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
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
    startBgm() {
      if (A.bgmOn) return;
      const c = ctx(); if (!c) return;
      A.bgmOn = true; A.step = 0;
      const tick = () => {
        if (!A.bgmOn) return;
        const s = window.Settings.get();
        if (s.bgm && s.bgmVol > 0) {
          const base = 0.075 * (s.bgmVol / 100);
          const f = NOTE[A.step % NOTE.length];
          tone(f, 0.9, 'sine', base, 0);
          tone(f / 2, 1.4, 'triangle', base * 0.55, 0);
          if (A.step % 4 === 0) tone(NOTE[(A.step + 2) % NOTE.length] / 2, 2.0, 'sine', base * 0.4, 0.25);
          A.step++;
        }
      };
      tick();
      A.bgmTimer = setInterval(tick, 620);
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
    state() { return { bgmOn: A.bgmOn, held: !!A.held, bgmSetting: !!window.Settings.get().bgm }; }
  };
})();
