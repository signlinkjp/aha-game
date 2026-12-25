/* Tiny WebAudio synth: BGM + SE + the bundled opening voice (no network, $0)
   BGM v1.0.3: brighter and bouncier (by request: 「もう少し明るく、アップテンポでも良いかも」).
   - 112 BPM (was 72) in C major — bouncing eighth-note pop melody in the C5–A5 register
   - round sine lead + marimba-like triangle pluck, soft triangle bass on every beat,
     gentle C / Am pad — all through a 2600 Hz low-pass so it stays soft on the ears
   - loudness kept close to v1.0.2

   v1.0.9 — 「音がよく出なくなる」対策（WKWebView / iOS 対応）:
   - AudioContext は suspended だけでなく iOS 独自の interrupted からも、ユーザー操作・
     画面復帰のたびに確実に resume する
   - 止まっている間は BGM の音符を予約しない（復帰時に溜まった音符が一斉に鳴るのを防ぐ）

   v1.0.10 — オープニング音声の無音を根治 + 復帰時の音切れを二段構えで根治:
   - オープニング「あはっ！」は HTMLAudioElement をタップの瞬間に同期再生する（v1.0.8 で
     iPhone 実機で鳴った経路）。v1.0.9 の「fetch → decodeAudioData → 非同期 start」は
     タッチ操作が終わった後に再生が始まるため WKWebView で無音になり、decode 失敗時は
     HTMLAudio へもフォールバックしなかった。いまは HTMLAudio が拒否された時だけ
     デコード済み AudioBuffer が代わりに鳴る（二重には鳴らない）。
   - アプリを離れて戻ったとき: resume の即時実行 → 240ms ごとの再試行 → それでも running に
     ならない（interrupted / closed のまま）なら AudioContext を作り直す（rebuildCtx）。
     さらに iOS ネイティブ（AppDelegate）が AVAudioSession を再アクティブ化して
     Audio2.nativeWake() を呼ぶ（WKWebView が running のまま無音になる定番現象への対策）。
   - 音量・ミュートは Settings（se/seVol/bgm/bgmVol）の一系統だけを見る */
(function () {
  const A = {
    ctx: null, bgmTimer: null, bgmOn: false, step: 0, held: false, bgmOut: null,
    voiceEl: null, voiceName: null, voicePlays: 0,
    voiceBuf: null, voiceBufKey: null, voiceBufLoading: null, voiceSrc: null,
    voiceSource: null, voiceSourceStop: null,
    resumeCalls: 0, wakes: 0, suspendedSkips: 0, voiceBlocked: 0, voiceSkipped: 0,
    wakeBound: false, lastState: 'none', bgmNoteDrops: 0,
    htmlPlays: 0, bufferPlays: 0, lastVoiceVia: null, rebuilds: 0, everRan: false,
    nativeWakes: 0, hiddenAt: 0, recoverTimer: null, rebuildAt: 0
  };
  /* v1.0.8: opening voice「あはっ！」(VOICEVOX:九州そら / VOICEVOX ENGINE — assets/audio/CREDITS.md).
     v1.0.10: same bundled MP3 (3番 rising pop, 0.43 s), played synchronously through the
     HTMLAudioElement inside the opening tap, with the AudioBuffer as the fallback. */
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

  /* ---------- AudioContext lifecycle ---------- */
  function rawCtx() {
    if (!A.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try {
        A.ctx = new C();
        try {
          A.ctx.onstatechange = () => {
            const st = A.ctx ? A.ctx.state : 'none';
            A.lastState = st;
            if (st === 'running') {
              A.everRan = true;
              // Resume scheduling right away so BGM continues after an interruption.
              if (A.bgmOn && !A.bgmTimer) startBgmTimer();
            }
          };
        } catch (e) { }
      } catch (e) { return null; }
    }
    return A.ctx;
  }
  function stateNow() {
    try { return A.ctx ? A.ctx.state : 'none'; } catch (e) { return 'none'; }
  }
  function isStopped(c) {
    const st = c && c.state;
    return st === 'suspended' || st === 'interrupted' || st === 'closed';
  }
  /* Call resume() on the AudioContext — safe to call repeatedly, from any event.
     iOS Safari/WKWebView reports 'interrupted' (not just 'suspended') after calls, Siri,
     other audio apps or backgrounding, and needs a fresh resume() inside a user gesture. */
  function resumeCtx() {
    const c = rawCtx();
    if (!c) return false;
    if (c.state !== 'running') {
      A.resumeCalls++;
      try {
        const p = c.resume();
        if (p && p.catch) p.catch(() => { });
      } catch (e) { A.resumeCalls--; }
    }
    if (c.state === 'running') A.everRan = true;
    return c.state === 'running';
  }
  /* v1.0.10: build a brand-new AudioContext. Used when an old context stays interrupted /
     closed (or when iOS keeps reporting "running" for a dead audio session after the app
     comes back from the background). All nodes of the old context are dropped with it. */
  function rebuildCtx() {
    const prev = A.ctx;
    A.ctx = null; A.bgmOut = null; A.voiceSource = null;
    A.rebuilds++; A.rebuildAt = Date.now();
    try { if (prev && prev.close) { const p = prev.close(); if (p && p.catch) p.catch(() => { }); } } catch (e) { }
    const c = rawCtx();
    if (c) {
      A.lastState = (() => { try { return c.state; } catch (e) { return 'none'; } })();
      try { const p = c.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { }
      if (A.bgmOn && !A.bgmTimer) startBgmTimer();
    }
    return c;
  }
  /* v1.0.10: keep trying to get the context running again; if it is still stuck after the
     retries (and it had been running before the interruption), rebuild it once. */
  function scheduleRecover() {
    if (A.recoverTimer) return;
    const started = Date.now();
    const step = () => {
      A.recoverTimer = null;
      const st = stateNow();
      if (!A.ctx) return;
      if (st === 'running') { A.everRan = true; if (A.bgmOn && !A.bgmTimer) startBgmTimer(); return; }
      if (Date.now() - started >= 700) {
        if (A.everRan && Date.now() - A.rebuildAt > 1200) {
          rebuildCtx();
          A.recoverTimer = setTimeout(() => {
            A.recoverTimer = null;
            if (A.ctx && stateNow() !== 'running') resumeCtx();
            if (A.bgmOn && !A.bgmTimer) startBgmTimer();
          }, 420);
        }
        return;
      }
      resumeCtx();
      A.recoverTimer = setTimeout(step, 230);
    };
    A.recoverTimer = setTimeout(step, 240);
  }
  /* The single entry point used by tone/SE/BGM. Returns null while audio is still blocked
     (instead of queueing notes that would all fire at once on resume). */
  function ctx() {
    const c = rawCtx();
    if (!c) return null;
    if (c.state !== 'running') {
      resumeCtx();
      if (c.state !== 'running') { A.suspendedSkips++; return null; }
    }
    return c;
  }

  /* BGM bus: gentle low-pass so the melody stays soft and warm */
  function bgmBus(c) {
    if (A.bgmOut && A.bgmOut.context === c) return A.bgmOut;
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

  function tone(c, freq, dur, type, vol, delay, freqEnd, opts) {
    if (!c) return;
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

  /* ---------- BGM scheduler ---------- */
  function bgmTick() {
    if (!A.bgmOn) return;
    const c = A.ctx;
    if (!c) return;
    if (c.state !== 'running') { A.bgmNoteDrops++; return; } // wait for resume, never pile up notes
    const s = window.Settings.get();
    if (!s.bgm || s.bgmVol <= 0) return;
    const bus = bgmBus(c);
    const v = s.bgmVol / 100;
    const step = A.step % 16;
    const accent = (step % 2 === 0) ? 1 : 0.78;
    const f = BGM.notes[step];
    if (f) {
      tone(c, f, BGM.noteDur, BGM.wave, BGM.leadVol * v * accent, 0, null, { attack: BGM.attack, bus });
      tone(c, f, BGM.hitDur, BGM.bodyWave, BGM.marimbaVol * v * accent, 0, null, { attack: 0.006, bus });
      if (step % 4 === 0) tone(c, f / 2, BGM.noteDur * 1.3, 'sine', BGM.marimbaVol * 0.5 * v, 0, null, { attack: 0.02, bus });
    }
    if (step % 2 === 0) {
      const b = BGM.bassNotes[(step / 2) % BGM.bassNotes.length];
      tone(c, b, BGM.bassDur, 'triangle', BGM.bassVol * v, 0, null, { attack: 0.018, bus });
    }
    if (step === 0 || step === 8) {
      const chord = BGM.padChords[step === 8 ? 1 : 0];
      chord.forEach((cf, i) => tone(c, cf, BGM.padDur, 'sine', BGM.padVol * v, 0.05 + i * 0.02, null, { attack: 0.14, bus }));
    }
    A.step++;
  }
  function startBgmTimer() {
    if (A.bgmTimer) return;
    A.bgmTimer = setInterval(bgmTick, BGM.intervalMs);
  }
  function stopBgmTimer() {
    if (A.bgmTimer) { clearInterval(A.bgmTimer); A.bgmTimer = null; }
  }

  /* ---------- voice clips (HTMLAudio first, AudioBuffer fallback) ---------- */
  function loadVoiceBuffer(key, src, c) {
    if (A.voiceBuf && A.voiceBufKey === key) return Promise.resolve(A.voiceBuf);
    if (A.voiceBufLoading && A.voiceBufLoading.key === key) return A.voiceBufLoading.p;
    const p = (async () => {
      try {
        const r = await fetch(src);
        if (!r.ok) throw new Error('fetch ' + r.status);
        const arr = await r.arrayBuffer();
        const buf = await new Promise((res, rej) => {
          try {
            const pr = c.decodeAudioData(arr, res, rej);
            if (pr && pr.then) pr.then(res, rej);
          } catch (e) { rej(e); }
        });
        A.voiceBuf = buf; A.voiceBufKey = key; A.voiceBufLoading = null;
        return buf;
      } catch (e) {
        A.voiceBufLoading = null;
        return null;
      }
    })();
    A.voiceBufLoading = { key, p };
    return p;
  }
  function stopVoiceSource() {
    try {
      if (A.voiceSource) { A.voiceSource.onended = null; A.voiceSource.stop(); }
    } catch (e) { }
    try {
      if (A.voiceSource && A.voiceSource.disconnect) A.voiceSource.disconnect();
    } catch (e) { }
    A.voiceSource = null;
  }
  function playVoiceBuffer(key, src, vol) {
    const c = rawCtx(); if (!c) return false;
    resumeCtx();
    const start = (buf) => {
      if (!buf) return false;
      stopVoiceSource();
      let node;
      try {
        node = c.createBufferSource();
        node.buffer = buf;
        const g = c.createGain();
        g.gain.value = Math.min(1, Math.max(0, vol * 1.3));
        node.connect(g).connect(c.destination);
        node.onended = () => { if (A.voiceSource === node) A.voiceSource = null; };
        A.voiceSource = node;
        node.start(0);
        A.bufferPlays++; A.lastVoiceVia = 'buffer';
        return true;
      } catch (e) { return false; }
    };
    if (A.voiceBuf && A.voiceBufKey === key) return start(A.voiceBuf);
    // decode in the background, then play (the context was already resumed inside the gesture)
    loadVoiceBuffer(key, src, c).then(buf => {
      if (!buf) return;
      if (A.voiceName !== key) return;
      start(buf);
    }).catch(() => { });
    return null; // pending
  }
  /* v1.0.10: the opening voice through an HTMLAudioElement, started synchronously inside the
     user's tap (the path that worked on iPhone in v1.0.8). If play() is refused (autoplay
     blocked, NotSupportedError …) onFail asks the decoded AudioBuffer to take over. */
  function playVoiceHtml(key, src, vol, onFail) {
    try {
      if (!A.voiceEl || A.voiceEl.dataset.src !== src) {
        A.voiceEl = new Audio();
        A.voiceEl.preload = 'auto';
        A.voiceEl.src = src;
        A.voiceEl.dataset.src = src;
        try { A.voiceEl.setAttribute('playsinline', ''); A.voiceEl.playsInline = true; } catch (e) { }
      }
      const el = A.voiceEl;
      stopVoiceSource();
      try { el.pause(); el.currentTime = 0; } catch (e) { }
      el.volume = Math.min(1, Math.max(0, vol * 1.3));
      const p = el.play();
      if (p && p.then) {
        p.then(() => {
          if (A.voiceName === key) { A.htmlPlays++; A.lastVoiceVia = 'html'; }
        }).catch(err => {
          // AbortError from a rapid re-tap is not a block; only count real failures.
          if (err && err.name === 'AbortError') return;
          A.voiceBlocked = (A.voiceBlocked || 0) + 1;
          if (onFail) onFail();
        });
      } else {
        A.htmlPlays++; A.lastVoiceVia = 'html';
      }
      return true;
    } catch (e) { return false; }
  }
  function preloadVoice(name) {
    const key = name || 'opening-aha';
    const src = VOICES[key]; if (!src) return;
    const c = rawCtx(); if (!c) return;
    loadVoiceBuffer(key, src, c).catch(() => { });
  }

  /* ---------- wake-up hooks (visibility / pageshow / focus / user gesture) ---------- */
  function wake() {
    A.wakes++;
    const st = stateNow();
    if (A.ctx) {
      if (st !== 'running') {
        resumeCtx();
        if (st === 'interrupted' || st === 'closed') scheduleRecover();
      }
    }
    if (A.bgmOn && !A.bgmTimer) startBgmTimer();
  }
  /* Called by the iOS native side (AppDelegate) when the app becomes active again or an audio
     interruption ends. WKWebView can keep reporting "running" for an AudioContext whose audio
     session was deactivated in the background — which is silent. Rebuilding the context once
     gives the page a live audio session again (BGM restarts on the next tick / tap). */
  function nativeWake(opts) {
    A.nativeBridge = true;
    A.nativeWakes++;
    A.wakes++;
    const o = opts || {};
    if (!A.ctx) return;
    const st = stateNow();
    if (st !== 'running') { resumeCtx(); }
    const wasAway = o.backgrounded || (A.hiddenAt && Date.now() - A.hiddenAt > 300) || !o.first;
    if (wasAway && A.everRan && Date.now() - A.rebuildAt > 700) rebuildCtx();
    else if (st !== 'running') scheduleRecover();
    if (A.bgmOn && !A.bgmTimer) startBgmTimer();
  }
  /* Coming back from hidden (browser / WKWebView visibilitychange). When there is no native
     bridge calling nativeWake, do the stronger recovery ourselves. */
  function wakeFromHidden() {
    const away = A.hiddenAt ? Date.now() - A.hiddenAt : 0;
    A.hiddenAt = 0;
    wake();
    if (away > 600 && A.everRan && !A.nativeBridge) {
      // Try a resume first; if the context is still not running after the retries, rebuild.
      scheduleRecover();
      if (A.ctx && stateNow() === 'running' && away > 2000) {
        // iOS can report running while the page is silent after backgrounding: rebuild once.
        if (Date.now() - A.rebuildAt > 700) rebuildCtx();
      }
    }
  }
  function bindWake() {
    if (A.wakeBound) return;
    A.wakeBound = true;
    try {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { A.hiddenAt = Date.now(); return; }
        wakeFromHidden();
      });
      window.addEventListener('pageshow', () => wake());
      window.addEventListener('focus', () => wake());
      window.addEventListener('blur', () => { /* nothing: timers are guarded by state */ });
      // capture: fires even when a child handler stops propagation; a fresh gesture is what iOS needs
      window.addEventListener('pointerdown', () => wake(), { capture: true, passive: true });
      window.addEventListener('touchstart', () => wake(), { capture: true, passive: true });
      window.addEventListener('keydown', () => wake(), { capture: true, passive: true });
      // iOS native bridge (AppDelegate.swift) tells the page when the app is back in front.
      window.addEventListener('aha-native-active', () => nativeWake({ backgrounded: true }));
      if (navigator && navigator.mediaSession && navigator.mediaSession.setActionHandler) {
        try { navigator.mediaSession.setActionHandler('play', () => wake()); } catch (e) { }
      }
    } catch (e) { }
  }
  bindWake();

  window.Audio2 = {
    unlock() { resumeCtx(); preloadVoice('opening-aha'); },
    wake,
    /* v1.0.10: hooks used by AppDelegate.swift (AVAudioSession reactivation on return). */
    nativeWake,
    markNativeBridge() { A.nativeBridge = true; },
    /* Play a bundled voice clip (no-op when SE is muted). Returns true when playback starts (or is scheduled). */
    voice(name, opts) {
      const key = name || 'opening-aha';
      const src = VOICES[key];
      if (!src) return false;
      const s = window.Settings.get();
      const o = opts || {};
      const vol = o.force ? 1 : (s.se ? (s.seVol / 100) : 0);
      if (vol <= 0) { A.voiceName = key; A.voiceSkipped = (A.voiceSkipped || 0) + 1; return false; }
      A.voiceName = key; A.voicePlays++;
      // Arm the WebAudio context in the same gesture (SE / BGM / buffer fallback).
      if (window.AudioContext || window.webkitAudioContext) { resumeCtx(); preloadVoice(key); }
      // v1.0.10: HTMLAudioElement first — synchronous play() inside the tap, the iPhone-proven path.
      const ok = playVoiceHtml(key, src, vol, () => { playVoiceBuffer(key, src, vol); });
      if (ok) return true;
      // HTMLAudio could not even be attempted → decoded AudioBuffer fallback.
      return playVoiceBuffer(key, src, vol) === true;
    },
    stopVoice() {
      stopVoiceSource();
      try { if (A.voiceEl) { A.voiceEl.pause(); A.voiceEl.currentTime = 0; } } catch (e) { }
    },
    voiceInfo() {
      let playing = false;
      if (A.voiceSource) playing = true;
      if (A.voiceEl && !A.voiceEl.paused && !A.voiceEl.ended) playing = true;
      const engine = A.lastVoiceVia || (A.voiceSource ? 'buffer' : (A.voiceEl || A.voiceBuf ? 'html' : null));
      return {
        name: A.voiceName, plays: A.voicePlays, skipped: A.voiceSkipped || 0, blocked: A.voiceBlocked || 0,
        src: A.voiceName ? VOICES[A.voiceName] : null, playing,
        bufferReady: !!(A.voiceBuf && A.voiceBufKey === A.voiceName), engine,
        htmlPlays: A.htmlPlays, bufferPlays: A.bufferPlays
      };
    },
    preloadVoice,
    se(kind) {
      const v = seVol(); if (v <= 0) return;
      const c = ctx(); if (!c) return;
      switch (kind) {
        case 'tap': tone(c, 740, 0.08, 'triangle', 0.12 * v); break;
        case 'found':
          tone(c, 880, 0.12, 'triangle', 0.16 * v, 0);
          tone(c, 1318.5, 0.22, 'triangle', 0.16 * v, 0.09);
          break;
        case 'wrong':
          tone(c, 220, 0.18, 'sawtooth', 0.09 * v, 0, 140);
          break;
        case 'clear':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(c, f, 0.26, 'triangle', 0.15 * v, i * 0.09));
          break;
        case 'buzz':
          tone(c, 988, 0.12, 'square', 0.12 * v);
          break;
        case 'tick': tone(c, 440, 0.05, 'sine', 0.07 * v); break;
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
      const c = rawCtx(); if (!c) return;
      A.bgmOn = true; A.step = 0;
      resumeCtx();
      startBgmTimer();
      bgmTick();
    },
    stopBgm() {
      A.bgmOn = false;
      stopBgmTimer();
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
        voice: A.voiceName, voicePlays: A.voicePlays, voiceSkipped: A.voiceSkipped || 0, voiceBlocked: A.voiceBlocked || 0,
        ctxState: A.ctx ? A.ctx.state : 'none', resumeCalls: A.resumeCalls, wakes: A.wakes,
        suspendedSkips: A.suspendedSkips, bgmTimer: !!A.bgmTimer, bgmNoteDrops: A.bgmNoteDrops,
        rebuilds: A.rebuilds, nativeWakes: A.nativeWakes, engine: A.lastVoiceVia,
        htmlPlays: A.htmlPlays, bufferPlays: A.bufferPlays
      };
    },
    /* test-only: force the context into suspended / interrupted-like state */
    _testSuspend() {
      const c = rawCtx(); if (!c) return null;
      try { c.suspend(); } catch (e) { }
      return c.state;
    },
    _testInterrupt() {
      const c = rawCtx(); if (!c) return null;
      try { Object.defineProperty(c, 'state', { configurable: true, get: () => 'interrupted' }); } catch (e) { }
      return A.ctx.state;
    },
    _testClearInterrupt() {
      const c = rawCtx(); if (!c) return null;
      try { delete c.state; } catch (e) { }
      return c.state;
    },
    _testRebuild() { return rebuildCtx() ? stateNow() : null; }
  };
})();
