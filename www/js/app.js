/* AHA MAKER!! — app controller */
(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const t = window.t;

  /* v1.0.7: 写真アハ（サンプル・作成・出題・送り合い）は無料で全解放。
     動画アハ・課金(PRO)・アハ対戦・SNS縦動画書き出しは現在は表から外している
     （将来のアップグレードで戻す。設計は notes/aha-video-mode-design.md）。 */
  const VIDEO_FEATURE_ENABLED = false;
  const PRO_UI_ENABLED = false;

  /* ---------- data ---------- */
  const SCENES = [
    { id: 'cafe', img: 'assets/samples/cafe.webp', key: 'scene.cafe' },
    { id: 'beach', img: 'assets/samples/beach.webp', key: 'scene.beach' },
    { id: 'room', img: 'assets/samples/room.webp', key: 'scene.room' },
    { id: 'street', img: 'assets/samples/street.webp', key: 'scene.street' },
    { id: 'harbor', img: 'assets/samples/harbor.webp', key: 'scene.harbor' }
  ];
  /* Real moving sample videos for the PRO Video Aha (H.264/AAC, 960x540)
     v1.0.4: harbor slot = real terrace-cafe stock clip (fixed camera), street slot = real night-street stock clip (fixed camera).
     video-beach.mp4 stays. Credits & licenses: assets/videos/CREDITS.md */
  const VIDEO_SAMPLES = [
    { id: 'beach', src: 'assets/videos/video-beach.mp4', thumb: 'assets/videos/video-beach.jpg', key: 'scene.beach' },
    { id: 'harbor', src: 'assets/videos/video-harbor.mp4', thumb: 'assets/videos/video-harbor.jpg', key: 'video.sampleCafe' },
    { id: 'street', src: 'assets/videos/video-street.mp4', thumb: 'assets/videos/video-street.jpg', key: 'video.sampleStreet' }
  ];
  /* ---------- Difficulty profiles (extensible data table) ----------
     v1.0.3: the answer count is FIXED per difficulty (photo and video alike):
       easy = 1 spot, normal = 2 spots, hard = 3 spots.
     v1.0.4: the change parameters are back to the FIRST natural/realistic design
     (the pre-DIFFICULTY_PROFILES values: easy r .105 / s .95, normal r .080 / s .75,
     hard r .058 / s .50) and the contrast multiplier is neutral (1.00) — no exaggerated
     hue shift, no oversized radius, no extreme colour pop.
     `minSpots` / `maxSpots` are the authoritative spot count (minSpots === maxSpots for the
     live modes); minCount / maxCount are kept as identical aliases for older callers.
     v1.0.8: five live levels. easy 1 / normal 2 / hard 3 keep the natural first-design values
     (r .105/.080/.058, s .95/.75/.50). very_hard (4 spots) and expert (5 spots) add more,
     smaller and less obvious subjects with a softer, subtler change (r .050/.042, s .44/.38).
     master (6 spots) stays defined but disabled for a later update. */
  const DIFFICULTY_PROFILES = {
    easy:      { order: 1, enabled: true,  labelKey: 'diff.easy',     minSpots: 1, maxSpots: 1, minCount: 1, maxCount: 1, r: 0.105, strength: 0.95, contrast: 1.00, subtle: 0 },
    normal:    { order: 2, enabled: true,  labelKey: 'diff.normal',   minSpots: 2, maxSpots: 2, minCount: 2, maxCount: 2, r: 0.080, strength: 0.75, contrast: 1.00, subtle: 0 },
    hard:      { order: 3, enabled: true,  labelKey: 'diff.hard',     minSpots: 3, maxSpots: 3, minCount: 3, maxCount: 3, r: 0.058, strength: 0.50, contrast: 1.00, subtle: 1 },
    very_hard: { order: 4, enabled: true,  labelKey: 'diff.veryHard', minSpots: 4, maxSpots: 4, minCount: 4, maxCount: 4, r: 0.050, strength: 0.44, contrast: 1.00, subtle: 2 },
    expert:    { order: 5, enabled: true,  labelKey: 'diff.expert',   minSpots: 5, maxSpots: 5, minCount: 5, maxCount: 5, r: 0.042, strength: 0.38, contrast: 1.00, subtle: 3 },
    master:    { order: 6, enabled: false, labelKey: 'diff.master',   minSpots: 6, maxSpots: 6, minCount: 6, maxCount: 6, r: 0.034, strength: 0.32, contrast: 1.00, subtle: 3 }
  };
  function ruleKey(diffKey) {
    return 'create.rule' + String(diffKey || '').split('_').filter(Boolean).map(capFirst).join('');
  }
  function difficultyOrder() {
    return Object.keys(DIFFICULTY_PROFILES)
      .filter(k => DIFFICULTY_PROFILES[k].enabled)
      .sort((a, b) => DIFFICULTY_PROFILES[a].order - DIFFICULTY_PROFILES[b].order);
  }
  function resolveDifficulty(key) {
    const p = DIFFICULTY_PROFILES[key];
    if (p && p.enabled) return Object.assign({ key }, p);
    const fallback = difficultyOrder()[0] || 'easy';
    return Object.assign({ key: fallback }, DIFFICULTY_PROFILES[fallback]);
  }
  function diffCount(d, seed) {
    const rng = window.AhaAnalyze.mulberry32((seed ^ 0x9e3779b9) >>> 0);
    const lo = d.minSpots != null ? d.minSpots : d.minCount;
    const hi = d.maxSpots != null ? d.maxSpots : d.maxCount;
    return lo + Math.floor(rng() * (hi - lo + 1));
  }
  /* Video Aha difficulty plan (v1.0.3):
       easy   -> 1 gradual spot
       normal -> 1 gradual + 1 sudden (2 spots)
       hard   -> 1 gradual + 1 sudden + 1 more (gradual or sudden, random) (3 spots)
     The list order is shuffled with the play seed. */
  function videoPlanKinds(diffKey, seed) {
    const d = resolveDifficulty(diffKey);
    const rng = window.AhaAnalyze.mulberry32(((seed == null ? 1 : seed) ^ 0x51ed270b) >>> 0);
    let kinds;
    if (d.key === 'easy') kinds = ['gradual'];
    else if (d.key === 'normal') kinds = ['gradual', 'sudden'];
    else kinds = ['gradual', 'sudden', rng() < 0.5 ? 'gradual' : 'sudden'];
    const want = diffCount(d, seed == null ? 1 : seed);
    while (kinds.length > want) kinds = kinds.slice(0, want);
    while (kinds.length < want) kinds.push('gradual');
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)); const tmp = kinds[i]; kinds[i] = kinds[j]; kinds[j] = tmp;
    }
    return kinds;
  }
  const sceneCache = {};

  const S = {
    screen: 'home', stack: [],
    galleryDiff: 'easy',
    videoDiff: 'easy', videoMode: 'solve',
    editor: { base: null, spots: [], mode: 'auto', purpose: null, diff: 'normal', type: 'hue', brushR: 0.075, strength: 0.78, dur: 30, seed: 1, srcName: '' },
    play: null,
    share: null, shareCode: '', shareFriendId: null,
    receiveMsg: '',
    video: null,
    battle: null
  };

  /* ---------- helpers ---------- */
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 1500);
  }
  function loadImage(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('img load error'));
      im.src = src;
    });
  }
  function imageToCanvas(img, maxW) {
    const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    const k = Math.min(1, maxW / sw);
    const w = Math.max(2, Math.round(sw * k)), h = Math.max(2, Math.round(sh * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return c;
  }
  async function getSceneCanvas(id) {
    if (sceneCache[id]) return sceneCache[id];
    const sc = SCENES.find(x => x.id === id);
    if (!sc) throw new Error('no scene ' + id);
    const img = await loadImage(sc.img);
    const c = imageToCanvas(img, 960);
    sceneCache[id] = c;
    return c;
  }
  function stagger(spots) {
    const n = spots.length;
    return spots.map((s, i) => Object.assign({}, s, { start: (AhaObjects.defs[s.t]?.pair || String(s.t).startsWith('U~swap~')) ? 0 : n > 1 ? +(i * (0.4 / n)).toFixed(3) : 0, found: false }));
  }
  function fileToDataURL(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(new Error('read error'));
      r.readAsDataURL(file);
    });
  }

  /* ---------- navigation ---------- */
  const TITLE = {
    gallery: 'gallery.title', create: 'create.title', play: '', share: 'share.title', receive: 'receive.title',
    pro: 'pro.title', video: 'video.title', battle: 'battle.title', export: 'export.title', settings: 'settings.title',
    howto: 'howto.title', privacy: 'privacy.title', library: 'library.title', friends: 'friends.title'
  };
  function nav(name) {
    if (S.screen !== name) S.stack.push(S.screen);
    go(name);
  }
  function goBack() {
    const prev = S.stack.pop() || 'home';
    go(prev);
  }
  function go(name) {
    if (name === 'video' || name === 'battle' || name === 'export' || name === 'pro') name = 'home';
    if (S.screen === 'play' && name !== 'play') {
      stopPlayLoop();
      // v1.0.9: leaving the play screen mid-run (home / settings / back) returns the puzzle to its
      // start screen, so coming back never shows a half-finished timer.
      if (S.play && S.play.phase === 'running') resetPlay();
    }
    if (S.screen === 'video' && name !== 'video') { stopVideoLoop(); exitVideoPlayback(); }
    if (S.screen === 'battle' && name !== 'battle') stopBattleLoop();
    S.screen = name;
    $$('.screen').forEach(el => el.classList.toggle('active', el.id === 'scr-' + name));
    const tb = $('#topbar');
    tb.classList.remove('hidden');
    $('#btnBack').classList.toggle('invisible', name === 'home');
    $('#topTitle').textContent = TITLE[name] ? t(TITLE[name]) : (name === 'home' ? t('app.name') : '');
    window.scrollTo(0, 0);
    if (name === 'home') renderMine();
    if (name === 'gallery') renderGallery();
    if (name === 'create') { renderCreateDiffChips(); if (S.editor.base) updateCreatePurpose(); }
    if (name === 'share') renderShare();
    if (name === 'settings') refreshSettingsUI();
    if (name === 'howto') renderHowto();
    if (name === 'privacy') renderPrivacy();
    if (name === 'library') renderLibrary();
    if (name === 'friends') renderFriends();
    if (name === 'play') enterPlay();
    if (VIDEO_FEATURE_ENABLED && name === 'video') enterVideo();
    if (PRO_UI_ENABLED && name === 'battle') enterBattle();
    if (PRO_UI_ENABLED && name === 'export') prepareExport();
  }

  /* ---------- settings / i18n ---------- */
  function applySettings() {
    const st = window.Settings.get();
    document.documentElement.dataset.size = st.size;
    document.documentElement.lang = st.lang;
    document.documentElement.dataset.lang = st.lang;
    document.documentElement.dir = (window.isRtlLang && window.isRtlLang(st.lang)) ? 'rtl' : 'ltr';
    document.body.classList.toggle('fx-off', !st.fx);
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    // v1.0.9: play-screen shortcuts — icon + label (the label hides in the slim landscape rail)
    const navBtn = (id, key) => {
      const el = $(id); if (!el) return;
      const txt = String(t(key) || ''); const sp = txt.indexOf(' ');
      if (sp > 0) el.innerHTML = '<span class="pn-ico">' + escapeHtml(txt.slice(0, sp)) + '</span><span class="pn-txt">' + escapeHtml(txt.slice(sp)) + '</span>';
      else el.innerHTML = '<span class="pn-txt">' + escapeHtml(txt) + '</span>';
      el.setAttribute('aria-label', txt.replace(/^[^\sA-Za-z0-9\u3040-\u30ff\u4e00-\u9fff]+\s*/, '') || txt);
    };
    navBtn('#btnPlayBackReady', 'play.navStart'); navBtn('#btnPlayHome', 'play.navHome'); navBtn('#btnPlaySettings', 'play.navSettings');
    window.Audio2.sync();
    $('#topTitle').textContent = TITLE[S.screen] ? t(TITLE[S.screen]) : (S.screen === 'home' ? t('app.name') : '');
    refreshProUI();
    if (S.screen === 'home') renderMine();
    if (S.screen === 'gallery') renderGallery();
    if (S.screen === 'create') { renderCreateDiffChips(); if (S.editor.base) updateCreatePurpose(); refreshCreateLabels(); }
    if (S.screen === 'play' && S.play) refreshPlayLabels();
    if (S.screen === 'video') refreshVideoLabels();
    if (S.screen === 'battle') refreshBattleLabels();
    if (S.screen === 'howto') renderHowto();
    if (S.screen === 'privacy') renderPrivacy();
    if (S.screen === 'library') renderLibrary();
    if (S.screen === 'friends') renderFriends();
    if (S.screen === 'share') renderShareFriends();
    refreshFavButtons();
  }
  function buildLangGrid() {
    const box = $('#langSeg');
    if (!box) return;
    box.innerHTML = (window.I18N_LANGS || []).map(l =>
      '<button type="button" class="lang-btn" data-lang="' + l.code + '" lang="' + l.code + '" dir="' + (l.dir || 'ltr') + '">' + escapeHtml(l.native) + '</button>'
    ).join('');
    $$('#langSeg .lang-btn').forEach(b => b.addEventListener('click', () => {
      window.Audio2.se('tap');
      window.Settings.set('lang', b.dataset.lang);
      refreshSettingsUI();
    }));
  }
  function refreshSettingsUI() {
    const st = window.Settings.get();
    $$('#langSeg .lang-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === st.lang));
    const lc = $('#langCount');
    if (lc) lc.textContent = String((window.I18N_LANGS || []).length);
    $$('#sizeSeg .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.size === st.size));
    $('#tgBgm').setAttribute('aria-pressed', st.bgm ? 'true' : 'false');
    $('#tgSe').setAttribute('aria-pressed', st.se ? 'true' : 'false');
    $('#tgVib').setAttribute('aria-pressed', st.vib ? 'true' : 'false');
    $('#tgFx').setAttribute('aria-pressed', st.fx ? 'true' : 'false');
    $('#rgBgm').value = st.bgmVol; $('#rgSe').value = st.seVol;
  }
  window.addEventListener('settingschange', () => { applySettings(); if (S.screen === 'settings') refreshSettingsUI(); });

  /* ---------- PRO gating + modal + purchase/restore ---------- */
  let proModalAction = null;
  function refreshProUI() {
    if (!PRO_UI_ENABLED) return;
    const pro = !!window.Settings.get().pro;
    const sub = $('#btnPro .cb-txt small');
    if (sub) sub.textContent = pro ? t('pro.unlocked') : t('home.proSub');
    const pill = $('#proStatus');
    if (pill) { pill.textContent = t(pro ? 'pro.statusPro' : 'pro.statusFree'); pill.classList.toggle('on', pro); }
    const price = window.Pro ? window.Pro.currentPrice() : 300;
    $$('.js-pro-buy').forEach(b => {
      b.textContent = t('pro.buy', { price: String(price) });
      b.classList.toggle('hidden', pro);
      b.disabled = false;
    });
    const restoreBtns = $$('.js-pro-restore');
    restoreBtns.forEach(b => b.classList.toggle('hidden', pro));
    const restoreMain = $('#btnProRestore');
    if (restoreMain) restoreMain.classList.toggle('hidden', pro);
    const lockBtn = $('#btnProLockLocal');
    if (lockBtn) lockBtn.classList.toggle('hidden', !pro);
    if (S.screen === 'play' && S.play) refreshPlayLabels();
    if (S.screen === 'create') refreshCreateLabels();
  }
  function openProModal(leadKey, action) {
    if (!PRO_UI_ENABLED || !$('#proModal')) { if (action) action(); return; }
    proModalAction = action || null;
    $('#proModalLead').textContent = t(leadKey || 'promodal.lead');
    $('#proModalList').innerHTML = ['f1', 'f2', 'f3', 'f4'].map(k =>
      '<li><b>' + escapeHtml(t('promodal.' + k)) + '</b><small>' + escapeHtml(t('promodal.' + k + 'd')) + '</small></li>').join('');
    refreshProUI();
    $('#proModal').classList.remove('hidden');
  }
  function closeProModal() { const m = $('#proModal'); if (m) m.classList.add('hidden'); proModalAction = null; }
  async function purchasePro(action) {
    const btns = $$('.js-pro-buy');
    const prev = btns.map(b => b.textContent);
    btns.forEach(b => { b.disabled = true; b.textContent = t('pro.buying'); });
    try {
      await window.Pro.purchase();
      closeProModal();
      toast(t('pro.purchased'));
      window.Audio2.se('clear');
      refreshProUI();
      if (action) action();
    } catch (e) {
      toast(t('pro.purchaseFail'));
      btns.forEach((b, i) => { b.disabled = false; b.textContent = prev[i]; });
    }
    refreshProUI();
  }
  async function restorePro(action) {
    let res = { ok: false };
    try { res = await window.Pro.restore(); } catch (e) { res = { ok: false }; }
    if (res && res.ok) {
      closeProModal();
      toast(t('pro.restored'));
      window.Audio2.se('found');
      refreshProUI();
      if (action) action();
    } else {
      toast(t('pro.restoreNone'));
    }
    refreshProUI();
  }
  function lockProLocal() {
    window.Pro.lockLocal();
    toast(t('pro.lockDone'));
    refreshProUI();
  }
  function requirePro(leadKey, action) {
    // v1.0.7: 写真アハは無料で全解放。PRO の課金導線は今は出さない。
    action();
  }

  /* ---------- HOME ---------- */
  // Old favorites may have been saved from a marked answer canvas.
  function cleanThumb(item) {
    if (item.kind !== 'video') return item.thumb || '';
    const sample = VIDEO_SAMPLES.find(v => v.src === item.src);
    return sample ? sample.thumb : 'assets/icon-192.png';
  }
  function renderMine() {
    const list = window.Library.list().filter(x => x.kind !== 'video');
    const sec = $('#mineSec');
    sec.classList.toggle('hidden', list.length === 0);
    const box = $('#mineList');
    box.innerHTML = '';
    list.slice(0, 8).forEach(item => {
      const d = document.createElement('div');
      d.className = 'mine-item';
      d.innerHTML = '<img alt="" src="' + cleanThumb(item) + '"><span>' + escapeHtml(item.title || '') + '</span><button class="mi-del" aria-label="delete">×</button>';
      d.addEventListener('click', async ev => {
        if (ev.target.classList.contains('mi-del')) {
          window.Library.remove(item.id); renderMine(); return;
        }
        replayItem(item);
      });
      box.appendChild(d);
    });
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------- FAVORITES / MY LIBRARY ---------- */
  function spotsSig(spots) { return spots.map(s => [s.x, s.y, s.t].join(',')).join(';'); }
  function playFavKey(P) {
    if (!P) return null;
    if (P.scene) return 'S:' + P.scene + ':' + P.seed;
    return 'P:' + (P.title || t('create.title')) + ':' + spotsSig(P.spots);
  }
  function editorFavKey() {
    const ed = S.editor; if (!ed.base || !ed.spots.length) return null;
    const title = ($('#titleInput').value || '').trim() || t('create.title');
    return 'P:' + title + ':' + spotsSig(ed.spots);
  }
  function videoFavKey(V) {
    if (!V || !V.spots || !V.spots.length) return null;
    return 'V:' + (V.src || '') + ':' + V.spots.map(sp => [sp.x, sp.y, sp.kind || 'gradual'].join(',')).join(';');
  }
  function refreshFavButtons() {
    const P = S.play;
    const pb = $('#btnFavPlay');
    if (pb) {
      const on = !!(P && window.Library.has(playFavKey(P)));
      pb.textContent = on ? '★' : '☆'; pb.classList.toggle('on', on);
    }
    const cb = $('#btnFavCreate');
    if (cb) {
      const k = editorFavKey();
      const on = !!(k && window.Library.has(k));
      cb.textContent = on ? t('create.faved') : t('create.fav'); cb.classList.toggle('active', on);
    }
    const vb = $('#btnFavVideo');
    if (vb) {
      const V = S.video;
      const on = !!(V && window.Library.has(videoFavKey(V)));
      vb.textContent = on ? '★' : '☆'; vb.classList.toggle('on', on);
    }
  }
  async function currentPlayItem() {
    const P = S.play; if (!P) return null;
    const prob = await buildProblemFromPlay();
    const code = await window.AhaShare.encode(prob);
    const thumb = window.AhaShare.toJpegDataURL(P.baseCanvas, 200, 0.55);
    return {
      id: 'l' + Date.now() + Math.floor(Math.random() * 900 + 100), key: playFavKey(P),
      kind: P.received ? 'received' : (P.scene ? 'sample' : 'photo'),
      title: P.title || t('create.title'), thumb, code, scene: P.scene || null, seed: P.seed || null, createdAt: Date.now()
    };
  }
  async function toggleFavPlay() {
    const P = S.play; if (!P) return;
    const key = playFavKey(P);
    window.Audio2.se('tap');
    const existing = window.Library.find(key);
    if (existing) { window.Library.remove(existing.id); toast(t('fav.removed')); }
    else {
      const item = await currentPlayItem();
      const ok = window.Library.add(item);
      toast(ok ? t('fav.saved') : t('library.full'));
    }
    refreshFavButtons(); renderMine();
  }
  async function toggleFavCreate() {
    const ed = S.editor; if (!ed.base || !ed.spots.length) { toast(t('create.needSpots')); return; }
    const key = editorFavKey();
    window.Audio2.se('tap');
    const existing = window.Library.find(key);
    if (existing) { window.Library.remove(existing.id); toast(t('fav.removed')); refreshFavButtons(); return; }
    const title = ($('#titleInput').value || '').trim() || t('create.title');
    const spots = ed.spots.map(s => Object.assign({}, s));
    const prob = { img: window.AhaShare.toJpegDataURL(ed.base, 640, 0.58), spots, dur: 30, title };
    const code = await window.AhaShare.encode(prob);
    const item = {
      id: 'l' + Date.now() + Math.floor(Math.random() * 900 + 100), key, kind: 'photo', title,
      thumb: window.AhaShare.toJpegDataURL(ed.base, 200, 0.55), code, scene: null, seed: null, createdAt: Date.now()
    };
    const ok = window.Library.add(item);
    toast(ok ? t('fav.saved') : t('library.full'));
    refreshFavButtons(); renderMine();
  }
  async function toggleFavVideo() {
    const V = S.video; if (!V || !V.spots.length) return;
    const key = videoFavKey(V);
    window.Audio2.se('tap');
    const existing = window.Library.find(key);
    if (existing) { window.Library.remove(existing.id); toast(t('fav.removed')); refreshFavButtons(); return; }
    const thumb = cleanThumb({kind: 'video', src: V.src});
    const item = {
      id: 'l' + Date.now() + Math.floor(Math.random() * 900 + 100), key, kind: 'video', title: t('video.title'),
      thumb: thumb || '', code: '', src: (V.src || '').startsWith('assets/') ? V.src : null,
      spots: V.spots.map(sp => Object.assign({}, sp)), diffKey: V.diffKey || S.videoDiff, seed: V.seed || null,
      spot: Object.assign({}, V.spots[0]), createdAt: Date.now()
    };
    const ok = window.Library.add(item);
    toast(ok ? t('fav.saved') : t('library.full'));
    refreshFavButtons(); renderMine();
  }
  function kindLabel(kind) {
    return t('library.kind' + ({ sample: 'Sample', photo: 'Photo', received: 'Received', video: 'Video' }[kind] || 'Photo'));
  }
  function renderLibrary() {
    const list = window.Library.list().filter(x => x.kind !== 'video');
    const box = $('#libList');
    box.innerHTML = '';
    $('#libEmpty').classList.toggle('hidden', list.length > 0);
    list.forEach(item => {
      const row = document.createElement('div');
      row.className = 'lib-item';
      row.dataset.kind = item.kind || 'photo';
      row.dataset.key = item.key || '';
      row.innerHTML =
        (item.thumb ? '<img alt="" src="' + cleanThumb(item) + '">' : '<div class="lib-thumb-empty">🎬</div>') +
        '<div class="lib-info"><b>' + escapeHtml(item.title || '') + '</b><small>' + escapeHtml(kindLabel(item.kind)) + '</small>' +
        '<div class="lib-btns">' +
        '<button class="chip lib-play">▶ ' + escapeHtml(t('library.play')) + '</button>' +
        '<button class="chip lib-share">📤 ' + escapeHtml(t('library.share')) + '</button>' +
        '<button class="chip lib-del">' + escapeHtml(t('library.remove')) + '</button>' +
        '</div></div>';
      row.querySelector('.lib-play').addEventListener('click', () => { window.Audio2.se('tap'); replayItem(item); });
      row.querySelector('.lib-share').addEventListener('click', () => { window.Audio2.se('tap'); reshareItem(item); });
      row.querySelector('.lib-del').addEventListener('click', () => { window.Audio2.se('tap'); window.Library.remove(item.id); toast(t('library.removed')); renderLibrary(); renderMine(); });
      box.appendChild(row);
    });
    refreshFavButtons();
  }
  async function replayItem(item) {
    if (!item) return;
    if (item.kind === 'video') { replayVideoItem(item); return; }
    if (!item.code) { toast(t('library.noCode')); return; }
    await playFromCode(item.code);
  }
  async function replayVideoItem(item) {
    const open = async () => {
      nav('video');
      try {
        if (!item.src) { toast(t('library.noCode')); return; }
        await setupVideo(item.src, { sampleId: (VIDEO_SAMPLES.find(v => v.src === item.src) || {}).id || null, saved: item });
      } catch (e) { toast(t('video.readErr')); }
    };
    requirePro('promodal.fVideo', open);
  }
  async function reshareItem(item) {
    if (!item.code) { toast(t('library.noCode')); return; }
    try {
      const p = await window.AhaShare.decode(item.code);
      const spots = p.spots.map(s => Object.assign({}, s, { found: false }));
      const prob = p.kind === 'sample'
        ? { scene: p.scene, dur: p.dur || 30, spots, title: p.title || '' }
        : { img: p.img, spots, dur: p.dur || 30, title: p.title || '' };
      S.shareFriendId = null;
      await openShare(prob);
    } catch (e) { toast(t('receive.bad')); }
  }

  /* ---------- FRIENDS (simple local list) ---------- */
  let friendEditId = null;
  function renderFriends() {
    const list = window.Friends.list();
    const box = $('#friendList');
    box.innerHTML = '';
    $('#friendEmpty').classList.toggle('hidden', list.length > 0);
    list.forEach(f => {
      const row = document.createElement('div');
      row.className = 'friend-item';
      row.dataset.id = f.id;
      row.innerHTML = '<div class="fi-main"><b>' + escapeHtml(f.name) + '</b>' + (f.memo ? '<small>' + escapeHtml(f.memo) + '</small>' : '') + '</div>' +
        '<div class="fi-btns"><button class="chip fi-edit">' + escapeHtml(t('friends.edit')) + '</button><button class="chip fi-del">' + escapeHtml(t('friends.delete')) + '</button></div>';
      row.querySelector('.fi-edit').addEventListener('click', () => {
        friendEditId = f.id;
        $('#friendName').value = f.name; $('#friendMemo').value = f.memo || '';
        $('#btnFriendSave').textContent = t('friends.update');
        $('#btnFriendCancel').classList.remove('hidden');
        $('#friendName').focus(); window.Audio2.se('tap');
      });
      row.querySelector('.fi-del').addEventListener('click', () => {
        window.Friends.remove(f.id); window.Audio2.se('tap'); toast(t('friends.deleted'));
        if (friendEditId === f.id) resetFriendForm();
        renderFriends(); renderShareFriends();
      });
      box.appendChild(row);
    });
  }
  function resetFriendForm() {
    friendEditId = null;
    $('#friendName').value = ''; $('#friendMemo').value = '';
    $('#btnFriendSave').textContent = t('friends.add');
    $('#btnFriendCancel').classList.add('hidden');
  }
  function saveFriendForm() {
    const name = $('#friendName').value.trim(), memo = $('#friendMemo').value.trim();
    if (!name) { toast(t('friends.needName')); return; }
    if (friendEditId) window.Friends.update(friendEditId, name, memo);
    else window.Friends.add(name, memo);
    resetFriendForm(); toast(t('friends.saved'));
    renderFriends(); renderShareFriends();
  }


  /* ---------- GALLERY ---------- */
  function renderDiffChips() {
    const box = $('#diffChips');
    if (!box) return;
    const order = difficultyOrder();
    if (order.indexOf(S.galleryDiff) < 0 && order.length) S.galleryDiff = order[0];
    box.innerHTML = order.map(k => {
      const p = DIFFICULTY_PROFILES[k];
      return '<button type="button" class="chip' + (k === S.galleryDiff ? ' active' : '') + '" data-diff="' + escapeHtml(k) + '">' + escapeHtml(t(p.labelKey || k)) + '</button>';
    }).join('');
    $$('#diffChips .chip').forEach(c => c.addEventListener('click', () => {
      S.galleryDiff = c.dataset.diff; window.Audio2.se('tap'); renderGallery();
    }));
  }
  function renderGallery() {
    renderDiffChips();
    const grid = $('#sceneGrid');
    grid.innerHTML = '';
    SCENES.forEach(sc => {
      const card = document.createElement('button');
      card.className = 'scene-card';
      card.dataset.scene = sc.id;
      card.innerHTML = '<img alt="" src="' + sc.img + '"><div class="sc-name">' + escapeHtml(t(sc.key)) + '<span class="sc-sub">' + escapeHtml(t('scene.sub')) + '</span></div>';
      card.addEventListener('click', () => { window.Audio2.se('tap'); openSample(sc.id); });
      grid.appendChild(card);
    });
  }
  async function openSample(sceneId, opts) {
    opts = opts || {};
    try {
      const base = await getSceneCanvas(sceneId);
      const d = resolveDifficulty(opts.diffKey || S.galleryDiff);
      const seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
      let spots = opts.spots;
      // Upgrade legacy circular corrections centred on a drink, including the rim.
      if (sceneId==='cafe' && spots?.length) spots=AhaObjects.alignDrinks(spots,d);
      if (!spots || !spots.length) spots=AhaObjects.photo(sceneId,d,diffCount(d,seed),seed);
      if (!spots || !spots.length) spots = window.AhaAnalyze.autoPick(base, { count: diffCount(d, seed), r: d.r, strength: d.strength, contrast: d.contrast, seed });
      const sc = SCENES.find(x => x.id === sceneId);
      const dur = clampDur(opts.dur || 30);
      S.play = {
        baseCanvas: base, spots: stagger(spots), dur, startDur: dur, puzDur: dur, speedIdx: speedIdxOf(dur),
        title: opts.title || (sc ? t(sc.key) : ''), scene: sceneId, seed,
        diffKey: d.key, photoImg: null, received: !!opts.received, _fresh: true
      };
      nav('play');
    } catch (e) {
      toast(t('create.readErr'));
    }
  }

  /* ---------- CREATE ---------- */
  function renderCreateDiffChips() {
    const box = $('#createDiffChips'); if (!box) return;
    const order = difficultyOrder();
    if (order.indexOf(S.editor.diff) < 0 && order.length) S.editor.diff = order[0];
    box.innerHTML = order.map(k => {
      const p = DIFFICULTY_PROFILES[k];
      return '<button type="button" class="chip' + (k === S.editor.diff ? ' active' : '') + '" data-cdiff="' + escapeHtml(k) + '">' + escapeHtml(t(p.labelKey || k)) + '</button>';
    }).join('');
    box.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => setCreateDiff(c.dataset.cdiff)));
    const rl = $('#createDiffRule');
    if (rl) rl.textContent = t(ruleKey(S.editor.diff));
  }
  function setCreateDiff(k) {
    const ed = S.editor;
    ed.diff = k;
    window.Audio2.se('tap');
    renderCreateDiffChips();
    if (ed.base && ed.mode === 'auto') runAutoSpots();
    else { updateCreateMode(); drawEditor(); }
  }
  function refreshCreateLabels() {
    if (!S.editor.base) { refreshFavButtons(); return; }
    const n = S.editor.spots.length;
    const cap = 5;
    $('#spotCount').textContent = (S.editor.mode === 'manual' ? t('create.manual') + ' ' : '') + n + '/' + cap;
    refreshCreateDurUI();
    refreshFavButtons();
  }
  function refreshCreateDurUI() {
    const ed = S.editor; if (!ed) return;
    $$('#createDurChips .chip').forEach(c => c.classList.toggle('active', clampDur(+c.dataset.dur) === clampDur(ed.dur)));
    const rg = $('#createDurRange'); if (rg) rg.value = clampDur(ed.dur);
    const v = $('#createDurVal'); if (v) v.textContent = clampDur(ed.dur) + t('play.resultSec');
    const bv = $('#brushVal'); if (bv) bv.textContent = ((ed.brushR || 0.075) * 100).toFixed(1) + '%';
    const sv = $('#strengthVal'); if (sv) sv.textContent = Math.round((ed.strength == null ? 0.78 : ed.strength) * 100) + '%';
    const sr = $('#strengthRange'); if (sr) sr.value = Math.round((ed.strength == null ? 0.78 : ed.strength) * 100);
  }
  async function onCreateFile(ev) {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    try {
      const url = await fileToDataURL(f);
      const img = await loadImage(url);
      const base = imageToCanvas(img, 960);
      S.editor.base = base;
      S.editor.spots = [];
      S.editor.purpose = null;        // v1.0.3: pick difficulty, then「自分で遊ぶ」or「出題用に作る」
      S.editor.mode = 'auto';
      S.editor.seed = Math.floor(Math.random() * 1e9);
      $('#createEmpty').classList.add('hidden');
      $('#createEditor').classList.remove('hidden');
      $('#createModeSeg').querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === 'auto'));
      $('#typeChips').querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.type === S.editor.type));
      $('#titleInput').value = '';
      renderCreateDiffChips();
      runAutoSpots();                 // keeps the auto editor ready behind「出題用に作る」
      updateCreatePurpose();
      toast(t('toast.photosLocal'));
    } catch (e) {
      toast(t('create.readErr'));
    }
  }
  function uploadSpots(base,d,seed,avoid=[]){
    const count=diffCount(d,seed);
    const pool=AhaSubjects.scan(base);
    const selected=AhaSubjects.plan(pool,base.width,base.height,
      d,Array(count).fill('gradual'),seed,avoid,false);
    if(selected.length===count)return selected;
    const fallback=AhaAnalyze.autoPick(base,{count,r:d.r,strength:d.strength,contrast:d.contrast,seed,avoid:avoid.concat(selected)});
    // v1.0.9: leftover automatic picks become recipe-based changes (same design as the samples)
    return AhaSubjects.complete(selected,fallback,base.height/base.width,pool._img,d,seed);
  }
  function runAutoSpots() {
    const ed = S.editor;
    const d = resolveDifficulty(ed.diff || 'normal');
    ed.spots = uploadSpots(ed.base,d,ed.seed);
    updateCreateMode();
    drawEditor();
  }
  function updateCreatePurpose() {
    const ed = S.editor;
    const make = ed.purpose === 'make';
    $('#makePane').classList.toggle('hidden', !make);
    $('#btnFavCreate').classList.toggle('hidden', !make);
    $('#btnPurposeMake').classList.toggle('active', make);
    const manual = ed.mode === 'manual';
    $('#createHint').textContent = t(make ? (manual ? 'create.manualHint' : 'create.autoHint') : 'create.purposeHint');
    refreshCreateLabels();
  }
  function updateCreateMode() {
    const ed = S.editor;
    const manual = ed.mode === 'manual';
    $('#manualTools').classList.toggle('hidden', !manual);
    $('#autoTools').classList.toggle('hidden', manual);
    updateCreatePurpose();
  }
  function typeColor(ty) {
    return { hue: '#ff5a7a', shape: '#10b3a3', add: '#ff9a1f', vanish: '#8f8bb0', grow: '#14a37f', rotate: '#7a5cff', blur: '#9a95c2', bright: '#ffb400' }[ty] || '#ff7a3d';
  }
  function drawEditor() {
    const ed = S.editor;
    if (!ed.base) return;
    const cv = $('#editCanvas');
    cv.width = ed.base.width; cv.height = ed.base.height;
    const ctx = cv.getContext('2d');
    ctx.drawImage(ed.base, 0, 0);
    if (ed.purpose !== 'make') return;     //「自分で遊ぶ」: the random spots stay hidden until play
    const W = cv.width, H = cv.height;
    ctx.lineWidth = Math.max(4, W * 0.006);
    ed.spots.forEach((sp, i) => {
      const cx = sp.x * W, cy = sp.y * H, rr = sp.r * W;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, rr * 0.94, 0, Math.PI * 2);
      ctx.strokeStyle = typeColor(sp.t); ctx.lineWidth = Math.max(5, W * 0.007); ctx.stroke();
      ctx.lineWidth = Math.max(4, W * 0.006);
      // badge
      const br = Math.max(14, W * 0.026);
      ctx.beginPath(); ctx.arc(cx + rr * 0.72, cy - rr * 0.72, br, 0, Math.PI * 2);
      ctx.fillStyle = typeColor(sp.t); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(br * 1.25) + 'px system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), cx + rr * 0.72, cy - rr * 0.72 + 1);
    });
  }
  function onEditorTap(ev) {
    const ed = S.editor;
    if (!ed.base || ed.mode !== 'manual' || ed.purpose !== 'make') return;
    const cv = $('#editCanvas');
    const r = cv.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    const W = cv.width, H = cv.height;
    // tap on existing → remove
    for (let i = 0; i < ed.spots.length; i++) {
      const sp = ed.spots[i];
      if (Math.hypot((x - sp.x) * W, (y - sp.y) * H) <= sp.r * W * 1.05) {
        ed.spots.splice(i, 1); drawEditor(); refreshCreateLabels(); window.Audio2.se('tap'); return;
      }
    }
    const cap = 5;
    if (ed.spots.length >= cap) { toast(t('create.capMax')); return; }
    ed.spots.push({
      x: +x.toFixed(4), y: +y.toFixed(4), r: ed.brushR, t: ed.type, s: ed.strength,
      dir: Math.random() < 0.5 ? -1 : 1, start: 0
    });
    window.Audio2.se('tap'); window.Audio2.vibrate(10);
    drawEditor(); refreshCreateLabels();
  }
  function editorProblem() {
    const ed = S.editor;
    const title = ($('#titleInput').value || '').trim() || t('create.title');
    return { baseCanvas: ed.base, spots: stagger(ed.spots), dur: clampDur(ed.dur), title, scene: null };
  }
  function editorToPlay() {
    const ed = S.editor;
    if (!ed.spots.length) { toast(t('create.needSpots')); return; }
    const p = editorProblem();
    const dur = p.dur;
    S.play = { baseCanvas: p.baseCanvas, spots: p.spots, dur, startDur: dur, puzDur: dur, speedIdx: speedIdxOf(dur), title: p.title, scene: null, photoImg: null, seed: ed.seed, diffKey: ed.diff || 'normal', received: false, _fresh: true };
    nav('play');
  }
  /* v1.0.3:「自分で遊ぶ（ランダムで作成）」 — random spots for the chosen difficulty;
     the spots are NOT drawn in the editor so the player meets an unknown puzzle right away. */
  function createPlayRandom() {
    const ed = S.editor;
    if (!ed.base) return;
    const d = resolveDifficulty(ed.diff || 'normal');
    const seed = Math.floor(Math.random() * 1e9);
    const spots = uploadSpots(ed.base,d,seed);
    const dur = clampDur(ed.dur || 30);
    S.play = {
      baseCanvas: ed.base, spots: stagger(spots), dur, startDur: dur, puzDur: dur, speedIdx: speedIdxOf(dur),
      title: t('create.title'), scene: null, photoImg: null, seed, diffKey: d.key, received: false, _fresh: true
    };
    window.Audio2.se('tap');
    nav('play');
  }
  async function editorToShare() {
    const ed = S.editor;
    if (!ed.spots.length) { toast(t('create.needSpots')); return; }
    const p = editorProblem();
    const img = window.AhaShare.toJpegDataURL(p.baseCanvas, 640, 0.58);
    await openShare({ img, spots: p.spots, dur: p.dur, title: p.title });
  }

  /* ---------- PLAY ---------- */
  let playRaf = 0;
  let playToastTimer = 0;
  function stopPlayLoop() { if (playRaf) { cancelAnimationFrame(playRaf); playRaf = 0; } }
  function capFirst(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function hideHintDir() {
    const box = $('#playHintDir');
    if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
  }
  /* Direction hint: always names the real half of the image (left/right + top/bottom)
     computed from the spot's canvas coordinates — the canvas is never mirrored in RTL. */
  function showHintDir(P) {
    const dh = window.AhaAnalyze.directionHint(P.spots);
    if (!dh) return null;
    P.hintDir = { horizontal: dh.horizontal, vertical: dh.vertical, x: dh.x, y: dh.y };
    const box = $('#playHintDir');
    if (box) {
      box.innerHTML = '<span class="hd-ico" aria-hidden="true">🧭</span><span class="hd-text"><span class="hd-line">' +
        escapeHtml(t('play.hintDir' + capFirst(dh.horizontal))) + '</span><span class="hd-line">' +
        escapeHtml(t('play.hintDir' + capFirst(dh.vertical))) + '</span></span>';
      box.classList.remove('hidden');
    }
    return P.hintDir;
  }
  function enterPlay() {
    const P = S.play; if (!P) return;
    // Photo puzzles play over the app BGM (honours the BGM ON/OFF setting).
    window.Audio2.forPhoto();
    if (!P._fresh && P.stage) {
      // returning to the same puzzle (e.g. back from share): keep its state
      refreshPlayLabels();
      stopPlayLoop(); playRaf = requestAnimationFrame(playLoop);
      return;
    }
    P._fresh = false;
    P.phase = 'ready'; P.q = 0; P.hint = false; P.hintDir = null; P.revealed = false; P.t0 = 0; P.foundCount = 0;
    P.cmpView = 'side'; P.cmpBoxes = true;
    P.foundCount = P.spots.filter(s => s.found).length;
    P.startDur = clampDur(P.startDur || P.puzDur || 30); P.puzDur = P.puzDur || P.startDur;
    P.speedIdx = speedIdxOf(P.startDur); P.dur = P.startDur;
    P.stage = new window.AhaRender.Stage($('#playCanvas'));
    P.stage.setProblem(P.baseCanvas, P.spots);
    refreshPlayLabels();
    updateSpeedUI();
    hideHintDir();
    hideAnswerReview();
    $('#playLadder').classList.add('hidden');
    $('#playResult').classList.add('hidden');
    $('#playControlsReady').classList.remove('hidden');
    $('#playControlsDuring').classList.add('hidden');
    $('#playControlsDone').classList.add('hidden');
    $('#clearActions').classList.add('hidden');
    $('#playMsg').textContent = t('play.watch');
    $('#playBar').style.width = '0%';
    $('#playProgressLabel').textContent = t('play.progress') + ' 0%';
    stopPlayLoop();
    playRaf = requestAnimationFrame(playLoop);
  }
  /* speed ladder: 30s -> 20s -> 10s -> hint -> reveal */
  const SPEEDS = [30, 20, 10];
  function speedIdxOf(sec) { return Math.max(0, SPEEDS.indexOf(sec)); }
  function clampDur(sec) { return Math.max(5, Math.min(60, Math.round(+(sec || 30)))); }
  function updateSpeedUI() {
    const P = S.play; if (!P) return;
    $$('#speedChips .chip').forEach(c => c.classList.toggle('active', +c.dataset.sec === P.startDur));
    const rg = $('#customSecRange');
    rg.disabled = false;
    $('#customSecRow').classList.remove('locked');
    rg.value = Math.min(60, Math.max(5, P.startDur));
    $('#customSecVal').textContent = P.startDur + t('play.resultSec');
    $('#btnPlayStart').textContent = t('play.tapStartSec', { s: P.startDur });
  }
  function startRun(sec) {
    const P = S.play; if (!P) return;
    P.startDur = sec; P.speedIdx = speedIdxOf(sec); P.dur = sec;
    P.phase = 'running'; P.t0 = performance.now(); P.q = 0;
    P.hint = false; P.hintDir = null; P.revealed = false;
    hideHintDir();
    hideAnswerReview();
    window.Audio2.forPhoto();
    $('#playLadder').classList.add('hidden');
    $('#playResult').classList.add('hidden');
    $('#playControlsReady').classList.add('hidden');
    $('#playControlsDuring').classList.remove('hidden');
    $('#playControlsDone').classList.add('hidden');
    $('#clearActions').classList.add('hidden');
    $('#playMsg').textContent = t('play.msgRunning');
    $('#playBar').style.width = '0%';
    $('#playProgressLabel').textContent = t('play.progress') + ' 0%';
    refreshPlayLabels();
  }
  function showLadder() {
    const P = S.play; if (!P) return;
    const nextSec = SPEEDS.find(s => s < P.dur) || null;
    $('#playLadder').classList.remove('hidden');
    $('#playLadderMsg').textContent = t('play.doneMsg');
    $('#playLadderSub').textContent = t(nextSec ? 'play.fasterHint' : 'play.fasterHint2');
    const b = $('#btnPlayFaster');
    if (nextSec) { b.classList.remove('hide'); b.textContent = t('play.againFaster', { s: nextSec }); b.dataset.sec = nextSec; }
    else { b.classList.add('hide'); b.dataset.sec = ''; }
  }
  function refreshPlayLabels() {
    const P = S.play; if (!P) return;
    $('#playTitle').textContent = P.title || '';
    const chips = $('#playSpotChips');
    chips.innerHTML = P.spots.map(sp => '<i class="pip' + (sp.found ? ' found' : '') + '"></i>').join('');
    if (typeof updateSpeedUI === 'function') updateSpeedUI();
    refreshFavButtons();
  }
  function playLoop(now) {
    const P = S.play; if (!P || S.screen !== 'play') { playRaf = 0; return; }
    if (P.phase === 'running' || P.phase === 'done') {
      P.q = Math.min(1, (now - P.t0) / (P.dur * 1000));
      if (P.q >= 1 && P.phase === 'running') {
        P.phase = 'done';
        $('#playMsg').textContent = t('play.msgDone');
        showLadder();
      }
      const pct = Math.round(P.q * 100);
      $('#playBar').style.width = pct + '%';
      $('#playProgressLabel').textContent = t('play.progress') + ' ' + pct + '%';
    }
    P.stage.render(P.q);
    drawPlayOverlay(P, now);
    playRaf = requestAnimationFrame(playLoop);
  }
  function drawPlayOverlay(P, now) {
    const ctx = P.stage.ctx, W = P.stage.W, H = P.stage.H;
    ctx.save();
    // hint pulse
    if (P.hint && P.phase !== 'clear') {
      const sp = P.spots.find(s => !s.found);
      if (sp) {
        const cx = sp.x * W, cy = sp.y * H, rr = sp.r * W;
        const pulse = 1.25 + 0.12 * Math.sin(now / 170);
        ctx.beginPath(); ctx.arc(cx, cy, rr * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(4, W * 0.006); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, rr * pulse * 1.12, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,200,0,0.85)'; ctx.lineWidth = Math.max(6, W * 0.009); ctx.stroke();
      }
    }
    // found marks
    P.spots.forEach(sp => {
      if (!sp.found) return;
      const cx = sp.x * W, cy = sp.y * H, rr = sp.r * W;
      ctx.beginPath(); ctx.arc(cx, cy, rr * 1.02, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(4, W * 0.006); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, rr * 1.02, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffb400'; ctx.lineWidth = Math.max(6, W * 0.008); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + rr * 0.7, cy - rr * 0.7, rr * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb400'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(rr * 0.5) + 'px system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✓', cx + rr * 0.7, cy - rr * 0.7 + 1);
    });
    ctx.restore();
  }
  function playHitTest(P, x, y) {
    const W = P.stage.W, H = P.stage.H;
    let best=Infinity, hit=null;
    for (const sp of P.spots) {
      if (sp.found) continue;
      const dx = (x - sp.x) * W, dy = (y - sp.y) * H;
      const dist=Math.hypot(dx,dy);
      if(dist<=Math.max(sp.r*W*1.12,.04*W)&&dist<best){best=dist;hit=sp;}
    }
    return hit;
  }
  function onPlayTap(ev) {
    const P = S.play; if (!P || S.screen !== 'play') return;
    if (P.phase === 'ready') return;
    if (P.phase === 'clear') return;
    const cv = $('#playCanvas');
    const r = cv.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    const hit = playHitTest(P, x, y);
    if (hit) {
      hit.found = true; P.foundCount++;
      window.Audio2.se('found'); window.Audio2.vibrate(30);
      if (P.hint && P.phase !== 'clear' && P.foundCount < P.spots.length) showHintDir(P);
      refreshPlayLabels();
      showBurst($('#playToast'), t('play.found'));
      if (P.foundCount >= P.spots.length) finishClear(false);
    } else {
      window.Audio2.se('wrong');
      const f = $('#playWrongFlash'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 120);
      $('#playMsg').textContent = t('play.wrong');
      setTimeout(() => { if (S.play === P && P.phase !== 'clear') $('#playMsg').textContent = t(P.phase === 'done' ? 'play.msgDone' : 'play.msgRunning'); }, 700);
    }
  }
  function showBurst(el, text) {
    el.textContent = text; el.classList.remove('hidden');
    clearTimeout(playToastTimer);
    playToastTimer = setTimeout(() => el.classList.add('hidden'), 1100);
  }
  function finishClear(revealed) {
    const P = S.play; if (!P) return;
    P.phase = 'clear'; P.revealed = revealed;
    if (revealed) P.spots.forEach(sp => sp.found = true);
    P.q = revealed ? 1 : P.q;
    const time = revealed ? null : ((performance.now() - P.t0) / 1000);
    P.clearTime = time;
    if (!revealed) { window.Audio2.se('clear'); window.Audio2.vibrate([30, 40, 60]); }
    hideHintDir();
    refreshPlayLabels();
    $('#playLadder').classList.add('hidden');
    $('#playControlsReady').classList.add('hidden');
    $('#playControlsDuring').classList.add('hidden');
    $('#playControlsDone').classList.remove('hidden');
    $('#clearActions').classList.remove('hidden');
    const res = $('#playResult');
    res.classList.remove('hidden');
    res.innerHTML = '<h3>' + escapeHtml(t(revealed ? 'play.resultTitleReveal' : 'play.resultTitle')) + '</h3>' +
      '<div class="res-stats">' + (time != null ? '⏱ ' + time.toFixed(1) + t('play.resultSec') + ' ・ ' : '') + t('play.resultSpots') + ' ' + P.spots.length + '/' + P.spots.length + '</div>';
    $('#playMsg').textContent = '';
    if (revealed) showAnswerReview(P); else hideAnswerReview();
  }

  /* ---------- ANSWER REVIEW: Before / After comparison + "watch the puzzle again" ---------- */
  function hideAnswerReview() {
    const box = $('#answerReview');
    if (box) box.classList.add('hidden');
  }
  function drawCompareCanvas(cv, P, after, boxes) {
    if (!cv || !P || !P.baseCanvas) return;
    const W = P.baseCanvas.width, H = P.baseCanvas.height;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.globalAlpha = 1;
    ctx.drawImage(P.baseCanvas, 0, 0);
    if (after && P.stage && P.stage.patches) {
      for (const p of P.stage.patches) {
        ctx.globalAlpha = 1;
        ctx.drawImage(p.canvas, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    }
    if (boxes) {
      P.spots.forEach((sp, i) => {
        const cx = sp.x * W, cy = sp.y * H, rr = Math.max(8, sp.r * W * 1.08);
        ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(5, W * 0.009);
        ctx.strokeStyle = after ? '#ffb400' : 'rgba(255,90,150,0.95)';
        if (!after) ctx.setLineDash([Math.max(10, W * 0.02), Math.max(7, W * 0.014)]);
        ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(2, W * 0.003); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.stroke();
        if (P.spots.length > 1) {
          const br = Math.max(12, W * 0.028);
          ctx.beginPath(); ctx.arc(cx + rr * 0.72, cy - rr * 0.72, br, 0, Math.PI * 2);
          ctx.fillStyle = after ? '#ffb400' : '#ff5a96'; ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.round(br * 1.25) + 'px system-ui,sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(i + 1), cx + rr * 0.72, cy - rr * 0.72 + 1);
        }
      });
    }
  }
  function renderAnswerReview(P) {
    const box = $('#answerReview'); if (!box) return;
    const view = P.cmpView || 'side';
    const boxes = P.cmpBoxes !== false;
    const stage = $('#cmpStage');
    if (stage) stage.className = 'cmp-stage view-' + view;
    $$('#cmpViewSeg .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    const tb = $('#btnCmpBox');
    if (tb) {
      tb.setAttribute('aria-pressed', boxes ? 'true' : 'false');
      tb.textContent = t(boxes ? 'review.boxOn' : 'review.boxOff');
    }
    drawCompareCanvas($('#cmpBefore'), P, false, boxes);
    drawCompareCanvas($('#cmpAfter'), P, true, boxes);
  }
  function showAnswerReview(P) {
    const box = $('#answerReview'); if (!box) return;
    if (!P.cmpView) P.cmpView = 'side';
    if (P.cmpBoxes == null) P.cmpBoxes = true;
    box.classList.remove('hidden');
    renderAnswerReview(P);
  }
  /* Back to the start of the SAME puzzle: same seed, same spots, same difficulty.
     (Never picks a new random problem — openSample is not called here.) */
  function resetPlay() {
    const P = S.play; if (!P) return;
    P.phase = 'ready'; P.q = 0; P.hint = false; P.hintDir = null; P.revealed = false; P.foundCount = 0;
    P.cmpView = 'side'; P.cmpBoxes = true;
    P.startDur = clampDur(P.puzDur || 30); P.speedIdx = speedIdxOf(P.startDur); P.dur = P.startDur;
    P.spots.forEach(sp => sp.found = false);
    hideHintDir();
    hideAnswerReview();
    refreshPlayLabels(); updateSpeedUI();
    $('#playLadder').classList.add('hidden');
    $('#playResult').classList.add('hidden');
    $('#playControlsReady').classList.remove('hidden');
    $('#playControlsDuring').classList.add('hidden');
    $('#playControlsDone').classList.add('hidden');
    $('#clearActions').classList.add('hidden');
    $('#playMsg').textContent = t('play.watch');
    $('#playBar').style.width = '0%';
    $('#playProgressLabel').textContent = t('play.progress') + ' 0%';
  }
  /* v1.0.3: 「場所を変えてもう一問」 — same photo & same difficulty, a NEW random seed:
     the spots are rebuilt (guaranteed to differ from the previous ones) and the run starts at once. */
  function newPuzzleSameSource() {
    const P = S.play; if (!P || !P.baseCanvas) return;
    const d = resolveDifficulty(P.diffKey || 'normal');
    const oldSig = spotsSig(P.spots);
    let seed = Math.floor(Math.random() * 1e9);
    if (seed === P.seed) seed = (seed + 7919) % 1e9;
    let spots = null;
    for (let tries = 0; tries < 12; tries++) {
      spots = P.scene && AhaObjects.photo(P.scene,d,diffCount(d,seed),seed,P.spots);
      if (!P.scene) spots=uploadSpots(P.baseCanvas,d,seed,P.spots);
      if (!spots) spots = window.AhaAnalyze.autoPick(P.baseCanvas, { count: diffCount(d, seed), r: d.r, strength: d.strength, contrast: d.contrast, seed, avoid: P.spots });
      if (spotsSig(spots) !== oldSig) break;
      seed = (seed + 104729) % 1e9;
    }
    const prevDur = Math.max(5, Math.min(60, P.startDur || 30));
    P.seed = seed; P.diffKey = d.key;
    P.spots = stagger(spots);
    P._fresh = true;
    enterPlay();          // rebuilds the stage + patches for the new spots
    startRun(prevDur);    // straight into the run — no extra tap needed
    refreshPlayLabels();
  }
  /* v1.0.3: bottom 「戻る」 — back to the previous screen (gallery / home / library …) */
  function clearBack() {
    goBack();
  }

  /* ---------- SHARE ---------- */
  function renderShareFriends() {
    const box = $('#shareFriendChips'); if (!box) return;
    const friends = window.Friends.list();
    if (S.shareFriendId && !friends.some(f => f.id === S.shareFriendId)) S.shareFriendId = null;
    box.innerHTML = '';
    if (!friends.length) {
      const p = document.createElement('span'); p.className = 'hint'; p.textContent = t('share.noFriends');
      box.appendChild(p);
      return;
    }
    const none = document.createElement('button');
    none.className = 'chip' + (!S.shareFriendId ? ' active' : '');
    none.textContent = t('share.anyoneOr');
    none.addEventListener('click', () => { S.shareFriendId = null; window.Audio2.se('tap'); renderShareFriends(); });
    box.appendChild(none);
    friends.forEach(f => {
      const b = document.createElement('button');
      b.className = 'chip' + (S.shareFriendId === f.id ? ' active' : '');
      b.dataset.id = f.id;
      b.textContent = '👤 ' + f.name;
      b.addEventListener('click', () => { S.shareFriendId = f.id; window.Audio2.se('tap'); renderShareFriends(); });
      box.appendChild(b);
    });
  }
  function composedShareText() {
    const msg = (($('#shareMsg') && $('#shareMsg').value) || '').trim() || t('share.defaultMsg');
    const f = S.shareFriendId ? window.Friends.list().find(x => x.id === S.shareFriendId) : null;
    const head = f ? t('share.msgTo', { name: f.name }) + '\n' : '';
    return head + msg + '\n\n' + S.shareCode;
  }
  async function copySendText() {
    const text = composedShareText();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove();
      }
      toast(t('share.sendDone')); window.Audio2.se('tap');
    } catch (e) { toast(t('share.sendDone')); }
  }
  async function buildProblemFromPlay() {
    const P = S.play;
    if (P.scene) return { scene: P.scene, dur: P.dur, spots: P.spots, title: '' };
    return { img: window.AhaShare.toJpegDataURL(P.baseCanvas, 640, 0.58), spots: P.spots, dur: P.dur, title: P.title || '' };
  }
  async function openShare(probLite) {
    S.share = probLite;
    S.shareCode = '';
    nav('share');
  }
  async function renderShare() {
    const prob = S.share; if (!prob) return;
    $('#shareCode').value = t('receive.loading');
    $('#qrNote').textContent = '';
    let code = '';
    try { code = await window.AhaShare.encode(prob); } catch (e) { toast(t('receive.bad')); }
    S.shareCode = code;
    $('#shareCode').value = code;
    const qc = $('#qrCanvas');
    let ok = false;
    if (code && code.length <= 2200) ok = window.AhaShare.drawQR(qc, code);
    if (!ok) {
      const ctx = qc.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, qc.width, qc.height);
      ctx.fillStyle = '#c9c5dd'; ctx.font = '900 64px system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('QR', qc.width / 2, qc.height / 2);
    }
    $('#qrNote').textContent = t(ok ? 'share.qrReady' : 'share.qrTooBig');
    renderShareFriends();
  }
  async function copyShareCode() {
    const code = S.shareCode; if (!code) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(code); }
      else {
        const ta = $('#shareCode'); ta.focus(); ta.select();
        document.execCommand('copy');
      }
      toast(t('common.copied')); window.Audio2.se('tap');
    } catch (e) { toast(t('common.copied')); }
  }
  async function nativeShare() {
    const text = composedShareText();
    if (navigator.share) {
      try { await navigator.share({ title: t('app.name'), text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    await copySendText();
  }
  function saveMine() {
    const prob = S.share; if (!prob || !S.shareCode) return;
    let thumb, title, kind;
    if (prob.scene) {
      const base = sceneCache[prob.scene];
      thumb = window.AhaShare.toJpegDataURL(base, 200, 0.55);
      const sc = SCENES.find(x => x.id === prob.scene);
      title = prob.title || (sc ? t(sc.key) : ''); kind = 'sample';
    } else {
      thumb = prob.img; title = prob.title || t('create.title'); kind = 'photo';
    }
    // same key as the ☆ favorite so the same puzzle is never stored twice
    const key = prob.scene ? ('S0:' + prob.scene + ':' + spotsSig(prob.spots)) : ('P:' + title + ':' + spotsSig(prob.spots));
    const ok = window.Library.add({ id: 'm' + Date.now() + Math.floor(Math.random() * 900 + 100), key, title, thumb, code: S.shareCode, kind, scene: prob.scene || null, createdAt: Date.now() });
    toast(ok ? t('share.saved') : t('library.full'));
  }

  /* ---------- RECEIVE ---------- */
  async function playFromCode(code) {
    code = (code || '').trim();
    if (!code) { S.receiveMsg = t('receive.empty'); $('#receiveMsg').textContent = S.receiveMsg; return; }
    try {
      const p = await window.AhaShare.decode(code);
      if (p.kind === 'sample') {
        const sc = SCENES.find(x => x.id === p.scene);
        if (!sc) throw new Error('scene');
        await openSample(p.scene, { spots: p.spots, dur: p.dur, title: p.title || t(sc.key), diffKey: 'normal', received: true });
      } else {
        const img = await loadImage(p.img);
        const base = imageToCanvas(img, 960);
        const dur = clampDur(p.dur || 30);
        S.play = { baseCanvas: base, spots: stagger(p.spots), dur, startDur: dur, puzDur: dur, speedIdx: speedIdxOf(dur), title: p.title || t('receive.title'), scene: null, photoImg: p.img, received: true, _fresh: true };
        nav('play');
      }
    } catch (e) {
      S.receiveMsg = t('receive.bad');
      $('#receiveMsg').textContent = S.receiveMsg;
    }
  }
  function insertDemoCode() {
    $('#receiveCode').value = 'JW1S|beach|10|0.24,0.58,0.07,hue,0.8,1,0|';
    $('#receiveMsg').textContent = '';
  }

  /* ---------- VIDEO (v1.0.3: 3 real moving samples + gradual/sudden difficulty rules) ---------- */
  let videoRaf = 0;

  function stopVideoLoop() { if (videoRaf) { cancelAnimationFrame(videoRaf); videoRaf = 0; } }
  function setVideoSoundUI() {
    const V = S.video;
    const show = !!(V && V.soundBlocked && V.phase === 'playing');
    $('#btnVideoSound').classList.toggle('hidden', !show);
  }
  /* Leaving the video screen: stop sound, silence the element, give the speakers back to BGM. */
  function exitVideoPlayback() {
    const V = S.video; if (!V || !V.el) return;
    S.video = null;
    stopVideoLoop();
    V.abort.abort();
    V.el.pause(); V.el.muted = true;
    V.el.removeAttribute('src'); V.el.load();
    if (V.src.startsWith('blob:')) URL.revokeObjectURL(V.src);
    V.canvas.width = V.W;
    setVideoSoundUI();
    window.Audio2.release();
  }
  /* Video Aha finished (found / reveal): freeze the video and put BGM back as it was. */
  function pauseVideoForResult() {
    const V = S.video; if (!V || !V.el) return;
    try { V.el.pause(); } catch (e) { }
    // Some objects enter late or are briefly obscured. Compare the same clear frame.
    if ((V.phase==='found'||V.phase==='reveal') && V.spots.some(sp=>sp.t) && V.el.currentTime < V.dur*.95) {
      V.el.currentTime=V.dur*.96;
      V.dirty=true;
    }
    setVideoSoundUI();
    window.Audio2.release();
  }
  function setVideoMode(mode) {
    S.videoMode = mode;
    $$('#videoModes button').forEach(b => {
      const selected = b.dataset.mode === mode;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    $('#videoModeHint').textContent = t(mode === 'solve' ? 'video.solveHint' : 'video.msgPick');
    renderVideoDiffChips();
  }
  function enterVideo() {
    exitVideoPlayback();
    setVideoMode('solve');
    $('#videoStage').classList.add('hidden');
    $('#videoPick').classList.remove('hidden');
    $('#videoPlayControls').classList.add('hidden');
    $('#videoPickControls').classList.remove('hidden');
    renderVideoSamples();
  }
  function renderVideoSamples() {
    const grid = $('#videoSampleGrid'); if (!grid) return;
    grid.innerHTML = '';
    VIDEO_SAMPLES.forEach(vs => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'scene-card video-card';
      card.dataset.video = vs.id;
      card.innerHTML = '<img alt="" src="' + vs.thumb + '"><div class="sc-name">' + escapeHtml(t(vs.key)) +
        '<span class="sc-sub">' + escapeHtml(t('video.sampleSub')) + '</span></div><span class="vc-play" aria-hidden="true">▶</span>';
      card.addEventListener('click', async () => {
        window.Audio2.se('tap');
        try { await setupVideo(vs.src, { sampleId: vs.id, title: t(vs.key) }); }
        catch (e) { toast(t('video.readErr')); }
      });
      grid.appendChild(card);
    });
  }
  function renderVideoDiffChips() {
    const order = difficultyOrder();
    if (order.indexOf(S.videoDiff) < 0 && order.length) S.videoDiff = order[0];
    const html = order.map(k => {
      const p = DIFFICULTY_PROFILES[k];
      return '<button type="button" class="chip' + (k === S.videoDiff ? ' active' : '') + '" data-vdiff="' + escapeHtml(k) + '">' + escapeHtml(t(p.labelKey || k)) + '</button>';
    }).join('');
    ['#videoDiffChips', '#videoStageDiffChips'].forEach(sel => {
      const box = $(sel); if (!box) return;
      box.innerHTML = html;
      box.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => setVideoDiff(c.dataset.vdiff)));
    });
    const ruleKey = (S.videoMode === 'solve' ? 'create.rule' : 'video.rule') + capFirst(S.videoDiff);
    ['#videoRule', '#videoStageRule'].forEach(sel => { const el = $(sel); if (el) el.textContent = t(ruleKey); });
  }
  function setVideoDiff(k) {
    window.Audio2.se('tap');
    S.videoDiff = k;
    renderVideoDiffChips();
    const V = S.video;
    if (V && !V._busy && V.phase === 'ready' && k !== V.diffKey) {
      rememberVideoPlan(V);
      V.diffKey = k;
      V.seed = Math.floor(Math.random() * 1e9);
      planVideoSpots(V, { avoidPrev: true });
      V.phase = V.spots.length ? 'ready' : 'pick';
      refreshVideoLabels();
    }
  }
  /* Remember the last roll's spots so the next re-roll (「自動でえらぶ」 / difficulty switch) lands elsewhere.
     Only the most recent roll is kept: that guarantees a fresh place each time without starving the
     occlusion-peak cells on repeated rolls. */
  function rememberVideoPlan(V) {
    if (V && V.spots && V.spots.length) {
      V.seen = V.spots.map(sp => ({ x: sp.x, y: sp.y }));
      V.prevEffects = V.spots.map(sp => sp.effect || 'bright');
    }
  }
  /* Same natural radius as the photo engine (easy .105 / normal .080 / hard .058). */
  function videoSpotRadius(d) { return d.r; }
  // Colour temperature and local exposure preserve moving subjects.
  const VIDEO_EFFECTS = ['tint', 'tintCool', 'dark', 'bright'];
  function vPickWeighted(items, weights, rng) {
    let total = 0; for (const w of weights) total += w;
    let x = rng() * total;
    for (let i = 0; i < items.length; i++) { x -= weights[i]; if (x <= 0) return items[i]; }
    return items[items.length - 1];
  }
  function vPosFarFrom(pos, list, gap) {
    if (!list || !list.length) return true;
    for (const p of list) {
      if (p && Math.hypot(pos.x - p.x, (pos.y - p.y) * 0.9) < (gap || 0.12)) return false;
    }
    return true;
  }
  /* Weighted random cell from the sampled motion map (prefer textured areas with moderate motion),
     interior cells only (so the spot circle + label stay inside the 16:9 canvas), steering
     away from `avoid` positions when possible. */
  function pickMotionCell(V, rng, avoid) {
    const cols = 12, rows = 7;
    const mot = V.motion;
    const all = [];
    for (let gy = 1; gy < rows - 1; gy++) for (let gx = 1; gx < cols - 1; gx++) {
      const m = mot ? mot[gy * cols + gx] : 0.5;
      const cx = (gx + 0.5) / cols, cy = (gy + 0.5) / rows;
      const center = 1 - Math.min(1, Math.hypot(cx - 0.5, (cy - 0.5) * 0.8) / 0.62);
      all.push({ gx, gy, cx, cy, w: (0.18 + (V.detail ? V.detail[gy * cols + gx] : 0.5)) * (1 - 0.65 * m) * (0.55 + 0.45 * Math.max(0, center)) });
    }
    const avoidList = avoid || [];
    const ok = all.filter(c => vPosFarFrom({ x: c.cx, y: c.cy }, avoidList, 0.13));
    const pool = ok.length ? ok : all;
    return vPickWeighted(pool, pool.map(c => Math.max(0.0001, c.w)), rng);
  }
  /* Use actual aspect ratio for landscape and portrait uploads. */
  function vCellPos(cell, rng, r, aspect) {
    const rr = r == null ? 0.08 : r;
    const yPad = Math.min(0.40, rr * aspect + 0.012);
    const xPad = Math.min(0.40, rr + 0.012);
    const x = cell.cx + (rng() - 0.5) * 0.03, y = cell.cy + (rng() - 0.5) * 0.04;
    return {
      x: +Math.min(1 - xPad, Math.max(xPad, x)).toFixed(4),
      y: +Math.min(1 - yPad, Math.max(yPad, y)).toFixed(4)
    };
  }
  /* Occlusion peaks: transient frame-difference spikes — a person / car / shadow crossing the region. */
  function videoOcclusionPeaks(V) {
    const occ = (V && V.occ) || [];
    return occ.filter(c => c.transient && c.frac >= 0.10 && c.frac <= 0.90).sort((a, b) => b.score - a.score);
  }
  function vPeakInterior(c) { return c.gx >= 1 && c.gx <= 10 && c.gy >= 1 && c.gy <= 5; }
  function pickVideoEffect(rng, prev) {
    const pool = VIDEO_EFFECTS;
    let e = pool[Math.floor(rng() * pool.length)];
    if (e === prev && pool.length > 1) e = pool[(pool.indexOf(e) + 1 + Math.floor(rng() * (pool.length - 1))) % pool.length];
    return e;
  }
  /* Spot plan for the current difficulty:
       easy   : gradual x1
       normal : gradual x1 + sudden x1
       hard   : gradual x1 + sudden x1 + (gradual or sudden, random) x1
     v1.0.4: every roll uses the random play seed and a WEIGHTED RANDOM pick on the motion map,
     so spots & change types differ every play and avoid the last roll's places (avoidPrev).
     A sudden spot takes the strongest occlusion peak in the frame (someone/something crossing)
     and transitions around the peak; if the clip has no crossing, the switch falls back to
     42–60% of the run. Radius / strength / contrast are the same natural values as the photos. */
  function planVideoSpots(V, opts) {
    opts = opts || {};
    const d = resolveDifficulty(V.diffKey || S.videoDiff);
    const kinds = videoPlanKinds(d.key, V.seed);
    const radius = videoSpotRadius(d);
    const seen = opts.avoidPrev ? (V.seen || []) : [];
    const prevEff = opts.avoidPrev ? (V.prevEffects || []) : [];
    if (V.mode==='solve' && V.sampleId) {
      V.spots=AhaObjects.video(V.sampleId,d,kinds,V.seed,prevEff);
      V.planKinds=V.spots.map(s=>s.kind);
      return;
    }
    const selected=V.mode==='solve'&&V.subjects ?
      AhaSubjects.plan(V.subjects,V.W,V.H,d,kinds,V.seed,seen,true) : [];
    if(selected.length===kinds.length){
      V.spots=selected;V.planKinds=selected.map(s=>s.kind);return;
    }
    const occAll = videoOcclusionPeaks(V);
    const cols = 12, rows = 7;

    function attempt(rng) {
      const spots = [];
      const taken = selected.slice();
      for (let i = 0; i < kinds.length; i++) {
        const kind = kinds[i];
        let cell, at = null, onOcc = false, effect;
        if (kind === 'sudden') {
          // interior cells first (ring + label stay inside the frame); fall back to any peak if needed
          const blocked = taken.concat(seen);
          const far = (c2) => vPosFarFrom({ x: (c2.gx + 0.5) / cols, y: (c2.gy + 0.5) / rows }, blocked, 0.14);
          let cands = occAll.filter(c => vPeakInterior(c) && far(c));
          if (!cands.length) cands = occAll.filter(c => far(c));
          if (cands.length) {
            const top = cands.slice(0, Math.min(5, cands.length));
            const pick = vPickWeighted(top, top.map(c => Math.max(0.05, c.score)), rng);
            cell = { gx: pick.gx, gy: pick.gy, cx: (pick.gx + 0.5) / cols, cy: (pick.gy + 0.5) / rows };
            at = +Math.min(0.90, Math.max(0.10, pick.frac)).toFixed(3);
            onOcc = true;
          } else {
            cell = pickMotionCell(V, rng, blocked);
            at = +(0.42 + rng() * 0.18).toFixed(3);     // fallback: 42%–60% of the run
          }
          effect = pickVideoEffect(rng, prevEff[i]);
        } else {
          cell = pickMotionCell(V, rng, taken.concat(seen));
          effect = pickVideoEffect(rng, prevEff[i]);
        }
        const pos = vCellPos(cell, rng, radius, V.W / V.H);
        taken.push(pos);
        const sp = { x: pos.x, y: pos.y, r: radius, kind, found: false, start: 0, effect, s: d.strength, c: d.contrast };
        if (kind === 'sudden') { sp.at = at; sp.occ = onOcc; }
        spots.push(sp);
      }
      const gCount = spots.filter(sp => sp.kind === 'gradual').length;
      if (gCount > 1) { let gi = 0; for (const sp of spots) if (sp.kind === 'gradual') sp.start = +Math.min(0.2, gi++ * 0.12).toFixed(2); }
      return spots;
    }

    let best = null, bestScore = -1;
    for (let t = 0; t < 30; t++) {
      const rng = window.AhaAnalyze.mulberry32(((V.seed >>> 0) ^ ((0xabc983 + t * 0x9e3779b1) >>> 0)) >>> 0);
      const spots = attempt(rng);
      // Distances in image space, including portrait uploads.
      const disjoint = spots.every((a,i) => spots.slice(i+1).every(b =>
        Math.hypot(a.x-b.x, (a.y-b.y)*V.H/V.W) > 2.08 * radius));
      const fresh = spots.every(p => vPosFarFrom(p, seen, 0.12));
      const effDiff = prevEff.length === 0 || spots.map(p => p.effect).join(',') !== prevEff.join(',');
      const sc = (disjoint ? 4 : 0) + (fresh ? 2 : 0) + (effDiff ? 1 : 0);
      if (sc > bestScore) { best = spots; bestScore = sc; }
      if (sc === 7) break;
    }
    V.spots = AhaSubjects.complete(selected,best,V.H/V.W);
    V.planKinds = V.spots.map(s=>s.kind);
  }
  /* Sample frames evenly across the puzzle interval and measure frame-to-frame change on a 12x7 grid.
     Returns { motion: Float32Array (0..1 normalised), occ: [...] } where occ holds each cell's
     strongest transient change spike (occlusion: a person / car / shadow crossing the region). */
  function waitMedia(el, event, signal, timeout, start) {
    return new Promise((resolve, reject) => {
      const done = () => finish(true);
      const fail = () => finish(false);
      const timer = setTimeout(fail, timeout);
      function finish(ok) {
        clearTimeout(timer);
        el.removeEventListener(event, done);
        el.removeEventListener('error', fail);
        signal.removeEventListener('abort', fail);
        if (ok) resolve(); else reject(new Error('video ' + event));
      }
      if (signal.aborted) return fail();
      el.addEventListener(event, done);
      el.addEventListener('error', fail);
      signal.addEventListener('abort', fail);
      try { start(); } catch (e) { fail(); }
    });
  }
  async function analyzeVideoMotion(V) {
    const el = V.el, signal = V.abort.signal;
    const seek = (time, ms) => waitMedia(el, 'seeked', signal, ms, () => { el.currentTime = time; });
    const cols = 12, rows = 7, gw = cols * 8, gh = rows * 8;
    const cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const dur = V.dur;
    const building = window.__AHA_ENABLE_TESTS__ && window.__AHA_BUILD_MAPS__;
    const N = building ? 20 : 12;
    const deadline = performance.now() + (building ? 90000 : 5500);
    const frames = [];
    for (let k = 0; k < N; k++) {
      const t = Math.min(Math.max(0, dur - 0.06), dur * k / (N - 1));
      if (k || el.currentTime > 0) {
        const left = deadline - performance.now();
        if (left <= 0) break;
        try { await seek(t, Math.min(left, building ? 6000 : 1800)); } catch (e) {
          if (signal.aborted || el.error) throw e;
          break;
        }
      }
      if (!el.videoWidth) continue;
      try { cx.drawImage(el, 0, 0, gw, gh); frames.push(cx.getImageData(0, 0, gw, gh).data); } catch (e) { }
    }
    if (el.currentTime > 0 || el.seeking) await seek(0, 3500);
    if (!frames.length) return null;
    // Even a slow file supplies tone and texture. Do not infer a crossing
    // time from an incomplete scan or rescale it to the entire clip.
    const complete = frames.length === N;
    const sampled = frames.length;
    const steps = frames.length - 1;
    const series = Array.from({ length: cols * rows }, () => new Float32Array(steps));
    for (let f = 1; f < frames.length; f++) {
      const a = frames[f - 1], b = frames[f];
      for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
        let sum = 0, n = 0;
        for (let y = gy * 8; y < gy * 8 + 8; y++) for (let x = gx * 8; x < gx * 8 + 8; x++) {
          const i = (y * gw + x) * 4;
          sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
          n++;
        }
        series[gy * cols + gx][f - 1] = sum / (n * 3);
      }
    }
    const mot = new Float32Array(cols * rows);
    let max = 1e-6;
    for (let c = 0; c < cols * rows; c++) {
      let sum = 0; for (let k = 0; k < steps; k++) sum += series[c][k];
      mot[c] = sum / Math.max(1,steps);
      if (mot[c] > max) max = mot[c];
    }
    for (let i = 0; i < mot.length; i++) mot[i] = mot[i] / max;
    const occ = [];
    for (let c = 0; c < cols * rows; c++) {
      if (!complete) break;
      const srt = Array.from(series[c]).sort((x, y) => x - y);
      const med = srt[Math.floor(srt.length / 2)];
      let pk = -1, pi = 0;
      for (let k = 0; k < steps; k++) if (series[c][k] > pk) { pk = series[c][k]; pi = k; }
      const prom = pk - med;
      const spike = pk / (med + 1.5);
      occ.push({
        cell: c, gx: c % cols, gy: Math.floor(c / cols),
        peak: +pk.toFixed(2), med: +med.toFixed(2), prom: +prom.toFixed(2), spike: +spike.toFixed(2),
        frac: +((pi + 1) / steps).toFixed(3),
        transient: prom >= 30 && spike >= 3.5 && prom * Math.min(12, spike) >= 150,
        score: +(prom * Math.min(12, spike)).toFixed(2)
      });
    }
    // Sample tones over time so one passing object cannot set the exposure.
    const tones = new Float32Array(cols*rows), detail = new Float32Array(cols*rows);
    for (const data of frames) {
      for (let y=0; y<gh; y++) for (let x=0; x<gw; x++) {
        const i = (y*gw+x)*4, cell = (y>>3)*cols+(x>>3);
        tones[cell] += (data[i]*0.299 + data[i+1]*0.587 + data[i+2]*0.114) / (sampled*64);
        if (x%8) detail[cell] += Math.abs(data[i+1]-data[i-3]) / (sampled*56*24);
      }
    }
    for (let i=0; i<detail.length; i++) detail[i] = Math.min(1, detail[i]);
    const subjects=complete&&!V.sampleId&&V.mode==='solve'
      ? AhaSubjects.scan(V.canvas,frames) : [];
    return { motion: mot, occ, tones, detail, complete, subjects };
  }
  function refreshVideoLabels() {
    const V = S.video; if (!V) return;
    V.dirty = true;
    const ready = V.phase === 'ready', solve = V.mode === 'solve';
    const result = V.phase === 'found' || V.phase === 'reveal';
    const loading=V.phase==='loading', picking=ready||loading;
    const msgKey = picking ? (solve ? 'video.solveHint' : 'video.msgPick') :
      V.phase === 'playing' ? 'video.msgPlaying' : V.phase === 'ended' ? 'play.msgDone' :
      V.phase === 'found' ? 'video.msgFound' : 'video.msgReveal';
    $('#videoMsg').textContent = t(msgKey);
    $('#btnVideoStart').textContent = t(solve ? 'play.tapStart' : 'video.spotSet');
    $('#btnVideoAuto').textContent = t(solve ? 'clearbar.new' : 'video.auto');
    // Reserve control space while the clip loads. Otherwise the back-to-picker
    // button jumps under the player's finger when the first frame becomes ready.
    $('#videoStage').classList.toggle('loading-clip',loading);
    $('#videoPickControls').classList.toggle('hidden', !picking);
    $('#videoPlayControls').classList.toggle('hidden', !result && V.phase !== 'playing' && V.phase !== 'ended');
    $('#btnVideoReveal').classList.toggle('hidden', result);
    $('#btnVideoNew').classList.toggle('hidden', !result || !solve);
    $('#videoCompare').classList.toggle('hidden', !result);
    $$('#videoCompare button').forEach(b => {
      const on = V.before === (b.dataset.before === '1');
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $('#videoProgress').classList.toggle('hidden', V.phase !== 'playing' && V.phase !== 'ended');
    $('#btnFavVideo').classList.toggle('hidden', !V.sampleId);
    setVideoSoundUI();
    const pips = $('#videoPips');
    const targets=loading ? videoPlanKinds(V.diffKey,V.seed).map(()=>({})) : V.spots;
    if (pips) pips.innerHTML = targets.map(sp => '<i class="pip' + (sp.found ? ' found' : '') + '"></i>').join('');
    $('#videoStageDiff').classList.toggle('hidden', !picking);
    $('#videoStageRule').classList.toggle('hidden', !picking);
    renderVideoAnswer();
    refreshFavButtons();
  }
  /* Answer panel: one row per spot with its change kind (じわじわ変化 / 急に変化) in all 20 languages */
  function renderVideoAnswer() {
    const box = $('#videoAnswer'); if (!box) return;
    const V = S.video;
    const show = !!(V && (V.phase === 'found' || V.phase === 'reveal'));
    box.classList.toggle('hidden', !show);
    if (!show) { $('#videoAnswerList').textContent = ''; $('#videoAnswerTitle').textContent = ''; return; }
    $('#videoAnswerTitle').textContent = t('video.answerTitle');
    $('#videoAnswerList').innerHTML = V.spots.map((sp, i) => {
      const kind = sp.kind === 'sudden' ? 'sudden' : 'gradual';
      return '<li class="va-row" data-kind="' + kind + '"><span class="va-num">' + (i + 1) + '</span>' +
        '<span class="va-txt"><b>' + escapeHtml(t(kind === 'sudden' ? 'video.kindSudden' : 'video.kindGradual')) + '</b>' +
        '<small>' + escapeHtml(t(sp.occ && sp.cut ? 'effect.cover' : sp.cut ? 'effect.cut' : kind === 'sudden' ? 'video.kindSuddenDesc' : 'video.kindGradualDesc')) + '</small></span></li>';
    }).join('');
  }
  async function setupVideo(src, opts) {
    exitVideoPlayback();
    const o = opts || {}, saved = o.saved;
    const el = $('#videoEl');
    if (saved && saved.diffKey) S.videoDiff = resolveDifficulty(saved.diffKey).key;
    const V = S.video = {
      el, canvas: $('#videoCanvas'), src, W: 640, H: 360, spots: [], phase: 'loading', patches: [],
      q: 0, dur: 10, before: false, soundBlocked: false, diffKey: S.videoDiff,
      seed: saved && saved.seed != null ? saved.seed : Math.floor(Math.random()*1e9),
      seen: [], prevEffects: [], sampleId: o.sampleId || null, _busy: true,
      mode: saved ? 'solve' : S.videoMode, abort: new AbortController()
    };
    $('#videoPick').classList.add('hidden');
    $('#videoStage').classList.remove('hidden');
    $('#videoToast').classList.add('hidden');
    V.canvas.width = V.W; V.canvas.height = V.H;
    V.ctx = V.canvas.getContext('2d', {willReadFrequently:true});
    refreshVideoLabels();
    el.classList.remove('hidden');
    el.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
    el.muted = true; el.playsInline = true; el.loop = false;
    try {
      await waitMedia(el, 'loadeddata', V.abort.signal, 15000, () => { el.src = src; el.load(); });
      if (S.video !== V) return;
      el.pause();
      const vw = el.videoWidth, vh = el.videoHeight;
      if (!vw || !vh || !isFinite(el.duration) || el.duration <= 0) throw new Error('video');
      const k = Math.min(1, 640/vw, 1138/vh);
      V.W = V.canvas.width = Math.round(vw*k); V.H = V.canvas.height = Math.round(vh*k);
      V.videoDur = el.duration;
      V.dur = Math.min(10, el.duration);
      V.ctx.drawImage(el, 0, 0, V.W, V.H);
      const sample = VIDEO_SAMPLES.find(v => v.id === V.sampleId && v.src === src);
      const cached = sample && window.AhaVideoMaps && window.AhaVideoMaps[sample.id];
      const analyzed = cached || await analyzeVideoMotion(V);
      if (S.video !== V) return;
      Object.assign(V, analyzed);
      const stored = saved && (saved.spots && saved.spots.length ? saved.spots : saved.spot ? [saved.spot] : null);
      if (stored) V.spots = stored.map(sp => Object.assign({kind:'gradual'}, sp, {found:false}));
      else planVideoSpots(V);
      V._busy = false;
      V.phase = 'ready';
      renderVideoDiffChips();
      refreshVideoLabels();
      videoLoop();
    } catch (e) {
      if (S.video !== V) return;
      enterVideo();
      throw e;
    }
  }
  function videoAutoSpot() {
    const V = S.video; if (!V || V._busy || V.phase !== 'ready') return;
    rememberVideoPlan(V);
    V.seed = Math.floor(Math.random() * 1e9);
    planVideoSpots(V, { avoidPrev: true });
    V.phase = 'ready';
    refreshVideoLabels();
  }
  function videoTap(ev) {
    const V = S.video; if (!V || S.screen !== 'video') return;
    const cv = V.canvas; const r = cv.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    if (V.phase === 'ready' && V.mode === 'make') {
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      const W = V.W, H = V.H;
      let near = -1, nearD = 1e9;
      V.spots.forEach((sp, i) => { const d = Math.hypot((x - sp.x) * W, (y - sp.y) * H); if (d < nearD) { nearD = d; near = i; } });
      if (V.spots.length && near >= 0 && nearD <= Math.max(V.spots[near].r * W * 1.6, W * 0.06)) {
        V.spots[near].x = +x.toFixed(4); V.spots[near].y = +y.toFixed(4);       // drag a spot to a new place
      } else if (V.spots.length >= videoPlanKinds(V.diffKey, V.seed).length) {
        if (near >= 0) { V.spots[near].x = +x.toFixed(4); V.spots[near].y = +y.toFixed(4); }
      } else {
        const kinds = videoPlanKinds(V.diffKey, V.seed);
        const d = resolveDifficulty(V.diffKey);
        const kind = kinds[V.spots.length] || 'gradual';
        const rng = window.AhaAnalyze.mulberry32((Math.floor(Math.random() * 1e9)) >>> 0);
        const sp = { x: +x.toFixed(4), y: +y.toFixed(4), r: videoSpotRadius(d), kind, found: false, start: 0, effect: pickVideoEffect(rng, null), s: d.strength, c: d.contrast };
        if (kind === 'sudden') {
          // nearest occlusion peak (someone crossing here) → switch at that moment, else 42–60%
          const occ = videoOcclusionPeaks(V).filter(c => Math.hypot((c.gx + 0.5) / 12 - x, (c.gy + 0.5) / 7 - y) < 0.3);
          if (occ.length) { sp.at = +Math.min(0.90, Math.max(0.10, occ[0].frac)).toFixed(3); sp.occ = true; }
          else { sp.at = +(0.42 + rng() * 0.18).toFixed(3); sp.occ = false; }
        }
        V.spots.push(sp);
      }
      V.phase = 'ready'; window.Audio2.se('tap'); refreshVideoLabels();
    } else if (V.phase === 'playing' || V.phase === 'ended') {
      const W = V.W, H = V.H;
      let hit = null, best = 1e9;
      V.spots.forEach(sp => {
        if (sp.found) return;
        const d = Math.hypot((x - sp.x) * W, (y - sp.y) * H);
        if (d <= Math.max(sp.r * W * 1.18, 0.045 * W) && d < best) { best = d; hit = sp; }
      });
      if (hit) {
        hit.found = true;
        window.Audio2.se('found'); window.Audio2.vibrate(30);
        showBurst($('#videoToast'), t('video.msgFound'));
        if (V.spots.every(sp => sp.found)) {
          V.phase = 'found'; V.q = 1;
          pauseVideoForResult();
          $('#videoPlayControls').classList.remove('hidden');
        }
        refreshVideoLabels();
      } else {
        window.Audio2.se('wrong');
      }
    }
  }
  function resetVideo(newPuzzle) {
    const V = S.video;
    if (!V || V._busy) return;
    V.run = null;
    V.phase = 'ready'; V.q = 0; V.before = false; V.soundBlocked = false;
    V.patches = [];
    V.el.pause(); V.el.muted = true;
    V.ctx.clearRect(0, 0, V.W, V.H);
    $('#videoToast').classList.add('hidden');
    try { V.el.currentTime = 0; } catch (e) { }
    V.spots.forEach(sp => { sp.found = false; });
    window.Audio2.release();
    if (newPuzzle) videoAutoSpot();
    else refreshVideoLabels();
  }
  async function videoStart() {
    const V = S.video; if (!V || V.phase !== 'ready' || !V.spots.length || V._busy) return;
    const el = V.el;
    const run = V.run = {};
    V.patches = V.spots.map(sp => {
      const cell = Math.min(6, Math.floor(sp.y*7))*12 + Math.min(11, Math.floor(sp.x*12));
      return AhaObjects.compile(sp,V.W,V.H,true) || window.AhaRender.livePatch(V.W, V.H, sp, V.tones ? V.tones[cell] : 128);
    });
    V.anchored=false; V.phase = 'playing'; V.q = 0; V.before = false; V.soundBlocked = false;
    $('#videoBar').style.width = '0%';
    refreshVideoLabels();
    V.ctx.clearRect(0,0,V.W,V.H);
    if (el.currentTime > 0) el.currentTime = 0;
    // Video Aha: auto-pause BGM and play the video with its own sound.
    // el.play() is called synchronously inside the tap gesture so iOS allows sound.
    window.Audio2.hold();
    el.muted = false;
    try { el.volume = 1; } catch (e) { }
    try {
      await el.play();
    } catch (e) {
      if (S.video !== V || V.run !== run || V.phase !== 'playing') return;
      V.soundBlocked = true;
      el.muted = true;
      try { await el.play(); } catch (err) {
        if (S.video === V && V.run === run && V.phase === 'playing') {
          resetVideo(false); toast(t('video.readErr'));
        }
        return;
      }
    }
    if (S.video === V && V.run === run) setVideoSoundUI();
  }
  function vRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function vNumberBadge(ctx, x, y, r, col, txt) {
    const rr = Math.max(11, r);
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 ' + Math.max(14, Math.round(rr * 1.3)) + 'px system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, y + 1);
  }
  function vKindTag(ctx, x, y, txt, col) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const fs = Math.max(13, Math.round(W * 0.027));
    ctx.font = '900 ' + fs + 'px system-ui,sans-serif';
    const tw = ctx.measureText(txt).width;
    const pw = tw + fs * 1.1, ph = fs * 1.55;
    let px = x - pw / 2; if (px < 4) px = 4; if (px + pw > W - 4) px = W - 4 - pw;
    let py = y - ph; if (py < 4) py = y + 8;
    if (py + ph > H - 4) py = H - 4 - ph;
    if (py < 4) py = 4;
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    vRoundRect(ctx, px, py, pw, ph, ph / 2); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; vRoundRect(ctx, px, py, pw, ph, ph / 2); ctx.stroke();
    ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, px + pw / 2, py + ph / 2 + 1);
  }
  /* Put the kind label above the ring when it fits, otherwise under it (never clipped at the canvas edge). */
  function vTagAnchor(ctx, cy, rr) {
    const fs = Math.max(13, Math.round(ctx.canvas.width * 0.027)), ph = fs * 1.55;
    const above = cy - rr - 10;
    return (above - ph >= 4) ? above : (cy + rr + 10 + ph);
  }
  function videoLoop() {
    const V = S.video; if (!V || S.screen !== 'video') { videoRaf = 0; return; }
    const ctx = V.ctx, el = V.el;
    // Skip repeated paints of the same paused image (also on the answer screen).
    if (V.phase !== 'playing' && V.lastPaint === V.phase && !V.dirty && !el.seeking) {
      videoRaf = requestAnimationFrame(videoLoop); return;
    }
    // Drive the effect with decoded media time. A stalled frame never keeps
    // changing. At the end keep the final image playable without revealing it.
    if (el.seeking || el.readyState < 2) {
      videoRaf = requestAnimationFrame(videoLoop); return;
    }
    if (V.phase === 'playing') {
      // Avoid duplicate canvas reads at 60/120 Hz, especially on battery-powered devices.
      if (!V.dirty && !el.ended && el.currentTime < V.dur && Math.floor(el.currentTime*30)===V.lastTick) {
        videoRaf = requestAnimationFrame(videoLoop);return;
      }
      V.lastTick=Math.floor(el.currentTime*30);
      V.q = el.ended ? 1 : Math.min(1, el.currentTime / V.dur);
      $('#videoBar').style.width = (100 * V.q) + '%';
      if (V.q >= 1) {
        V.phase = 'ended';
        pauseVideoForResult(); refreshVideoLabels();
      }
    }
    V.lastPaint = V.phase; V.dirty = false;
    ctx.drawImage(el, 0, 0, V.W, V.H);
    if (V.phase==='playing' && V.q<.1 && !V.sampleId && !V.anchored){
      AhaObjects.anchor(ctx,V.patches);
      V.anchored=true;
    }
    if (V.q > 0 && !V.before) window.AhaRender.drawLive(ctx, V.patches, V.q);
    const marking = V.mode === 'make' && V.phase === 'ready';
    const result = V.phase === 'found' || V.phase === 'reveal';
    const showNumbers = V.spots.length > 1;
    if (marking || result) V.spots.forEach((sp, i) => {
      const cx = sp.x * V.W, cy = sp.y * V.H, rr = sp.r * V.W;
      const sudden = sp.kind === 'sudden';
      const col = sudden ? '#ff3d7f' : '#ffb400';
      const kindLabel = t(sudden ? 'video.kindSudden' : 'video.kindGradual');
      if (marking) {
        ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 5; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, rr * 0.94, 0, Math.PI * 2);
        ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.setLineDash(sudden ? [7, 8] : [13, 10]); ctx.stroke(); ctx.setLineDash([]);
        if (showNumbers) vNumberBadge(ctx, cx + rr * 0.72, cy - rr * 0.72, rr * 0.3, col, String(i + 1));
        vKindTag(ctx, cx, vTagAnchor(ctx, cy, rr), (showNumbers ? (i + 1) + '. ' : '') + kindLabel, col);
      } else if (result) {
        const ring = 1.06;
        ctx.beginPath(); ctx.arc(cx, cy, rr * ring, 0, Math.PI * 2);
        ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, rr * ring, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 3; ctx.stroke();
        if (showNumbers) vNumberBadge(ctx, cx + rr * 0.72, cy - rr * 0.72, rr * 0.3, col, String(i + 1));
        // Details are in the numbered list. Keep adjacent answers unobstructed.
      }
    });
    videoRaf = requestAnimationFrame(videoLoop);
  }

  /* ---------- BATTLE ---------- */
  let battleRaf = 0;
  function stopBattleLoop() {
    if (battleRaf) { cancelAnimationFrame(battleRaf); battleRaf = 0; }
    if (S.battle && S.battle.timer) { clearTimeout(S.battle.timer); S.battle.timer = 0; }
  }
  function enterBattle() {
    $('#battleIntro').classList.remove('hidden');
    $('#battleStage').classList.add('hidden');
    $('#battleOverRow').classList.add('hidden');
  }
  function refreshBattleLabels() {
    const B = S.battle; if (!B) return;
    if (B.phase === 'running') $('#battleMsg').textContent = t('battle.msgWatch');
    $('#battleRound').textContent = B.round ? t('battle.round', { n: B.round }) + ' ・ ' + t('battle.first5') : t('battle.first5');
  }
  function startBattle() {
    S.battle = { p1: 0, p2: 0, round: 0, phase: 'idle', turn: 0, switched: false, answerUntil: 0, spots: [], stage: null, dur: 7, t0: 0, q: 0, timer: 0 };
    $('#battleIntro').classList.add('hidden');
    $('#battleStage').classList.remove('hidden');
    $('#battleOverRow').classList.add('hidden');
    $('#battleMsg').textContent = '';
    $('#battleStage').classList.add('hidden');
    requestAnimationFrame(() => { $('#battleStage').classList.remove('hidden'); });
    $('#battleStage').classList.remove('hidden');
    S.battle.stage = new window.AhaRender.Stage($('#battleCanvas'));
    stopBattleLoop();
    battleRaf = requestAnimationFrame(battleLoop);
    nextRound();
  }
  async function nextRound() {
    const B = S.battle; if (!B) return;
    B.round++; B.phase = 'wait'; B.turn = 0; B.switched = false;
    const sc = SCENES[Math.floor(Math.random() * SCENES.length)];
    try {
      const base = await getSceneCanvas(sc.id);
      if (S.battle !== B) return;
      const seed = Math.floor(Math.random() * 1e9);
      const spots = AhaObjects.photo(sc.id,resolveDifficulty('easy'),1,seed)||
        window.AhaAnalyze.autoPick(base, { count: 1, r: 0.085, strength: 0.85, seed });
      spots[0].found = false;
      B.scene = sc.id; B.seed = seed;
      B.spots = spots;
      B.stage.setProblem(base, spots);
      B.q = 0; B.t0 = performance.now(); B.phase = 'running'; B.noBuzzUntil = performance.now() + B.dur * 1000 + 5000;
      $('#battleMsg').textContent = t('battle.msgWatch');
      $('#battleRound').textContent = t('battle.round', { n: B.round });
      $('#scoreP1').textContent = B.p1; $('#scoreP2').textContent = B.p2;
      $('#btnBuzz1').disabled = false; $('#btnBuzz2').disabled = false;
    } catch (e) { toast(t('create.readErr')); }
  }
  function battleLoop(now) {
    const B = S.battle; if (!B || S.screen !== 'battle') { battleRaf = 0; return; }
    if (B.phase === 'running' || B.phase === 'answer' || B.phase === 'result' || B.phase === 'over') {
      B.q = Math.min(1, (now - B.t0) / (B.dur * 1000));
      $('#battleBar').style.width = Math.round(B.q * 100) + '%';
      if (B.phase === 'running' && now > B.noBuzzUntil) { battleReveal('battle.msgTimeout'); }
      if (B.phase === 'answer') {
        const left = Math.max(0, (B.answerUntil - now) / 1000);
        if (B.phase === 'answer') $('#battleMsg').textContent = t('battle.msgAnswer', { p: B.turn + 'P', s: Math.ceil(left) });
        if (now > B.answerUntil) {
          if (!B.switched) {
            B.switched = true; B.turn = 3 - B.turn; B.answerUntil = now + 3500;
            $('#battleMsg').textContent = t('battle.msgWrong', { p: B.turn + 'P' });
          } else {
            battleReveal('battle.msgTimeout');
          }
        }
      }
      if (B.stage) {
        B.stage.render(B.q);
        const ctx = B.stage.ctx, W = B.stage.W, H = B.stage.H;
        const sp = B.spots[0];
        if (sp && (B.phase === 'result' || B.phase === 'over' || (B.phase === 'answer' && sp.found))) {
          ctx.beginPath(); ctx.arc(sp.x * W, sp.y * H, sp.r * W * 1.05, 0, Math.PI * 2);
          ctx.strokeStyle = '#ffb400'; ctx.lineWidth = Math.max(6, W * 0.008); ctx.stroke();
        }
      }
    } else if (B.stage && B.spots.length) {
      B.stage.render(B.q);
    }
    battleRaf = requestAnimationFrame(battleLoop);
  }
  function buzz(player) {
    const B = S.battle; if (!B || B.phase !== 'running') return;
    B.phase = 'answer'; B.turn = player; B.switched = false; B.answerUntil = performance.now() + 4000;
    window.Audio2.se('buzz'); window.Audio2.vibrate(20);
    $('#btnBuzz1').disabled = true; $('#btnBuzz2').disabled = true;
    $(player === 1 ? '#btnBuzz1' : '#btnBuzz2').classList.add('pressed');
    $('#battleMsg').textContent = t('battle.msgAnswer', { p: player + 'P', s: 4 });
  }
  function onBattleTap(ev) {
    const B = S.battle; if (!B || S.screen !== 'battle' || B.phase !== 'answer') return;
    const cv = $('#battleCanvas'); const r = cv.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    const sp = B.spots[0]; if (!sp || sp.found) return;
    const W = cv.width, H = cv.height;
    const d = Math.hypot((x - sp.x) * W, (y - sp.y) * H);
    if (d <= Math.max(sp.r * W * 1.2, 0.05 * W)) {
      sp.found = true;
      if (B.turn === 1) B.p1++; else B.p2++;
      $('#scoreP1').textContent = B.p1; $('#scoreP2').textContent = B.p2;
      window.Audio2.se('found'); window.Audio2.vibrate(30);
      $('#battleMsg').textContent = t('battle.msgCorrect', { p: B.turn + 'P' });
      if (B.p1 >= 5 || B.p2 >= 5) {
        B.phase = 'over';
        B.winner = B.p1 >= 5 ? 1 : 2;
        $('#battleMsg').textContent = t('battle.win', { p: B.winner + 'P' });
        $('#battleOverRow').classList.remove('hidden');
        window.Audio2.se('clear');
      } else {
        B.phase = 'result';
        B.timer = setTimeout(() => { if (S.battle === B) nextRound(); }, 1400);
      }
    } else {
      window.Audio2.se('wrong');
      if (!B.switched) {
        B.switched = true; B.turn = 3 - B.turn; B.answerUntil = performance.now() + 3500;
        $('#battleMsg').textContent = t('battle.msgWrong', { p: B.turn + 'P' });
      } else {
        battleReveal('battle.msgTimeout');
      }
    }
  }
  function battleReveal(msgKey) {
    const B = S.battle; if (!B) return;
    const sp = B.spots[0]; if (sp) sp.found = true;
    B.phase = 'result';
    $('#battleMsg').textContent = t('battle.msgReveal');
    B.timer = setTimeout(() => { if (S.battle === B) nextRound(); }, 1600);
  }

  /* ---------- EXPORT: SNS vertical video (9:16, PRO, no watermark) ---------- */
  const EX = { scene: null, base: null, spots: null, stage: null, work: null, url: null, busy: false, sec: 8 };
  function drawCover(ctx, src, dx, dy, dw, dh) {
    const sw = src.width, sh = src.height;
    const sAsp = sw / sh, dAsp = dw / dh;
    let sx, sy, cw, ch;
    if (sAsp > dAsp) { ch = sh; cw = sh * dAsp; sx = (sw - cw) / 2; sy = 0; }
    else { cw = sw; ch = sw / dAsp; sx = 0; sy = (sh - ch) / 2; }
    ctx.drawImage(src, sx, sy, cw, ch, dx, dy, dw, dh);
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawExportFrame(q) {
    const cv = $('#exportCanvas'); const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#ffd0e4'); g.addColorStop(0.55, '#fff8fb'); g.addColorStop(1, '#fff0c0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff3d7f'; ctx.font = '900 64px "M PLUS Rounded 1c","Hiragino Maru Gothic ProN",sans-serif';
    ctx.fillText(t('app.name'), W / 2, 86);
    ctx.fillStyle = '#8b6482'; ctx.font = '800 26px system-ui,sans-serif';
    // shrink the tagline until it fits inside the 9:16 frame
    let tag = t('app.tagline');
    let fs = 26;
    while (fs > 16 && ctx.measureText(tag).width > W - 56) { fs -= 2; ctx.font = '800 ' + fs + 'px system-ui,sans-serif'; }
    ctx.fillText(tag, W / 2, 142);
    if (EX.stage) {
      EX.stage.render(q);
      const ax = 20, ay = 190, aw = W - 40, ah = 500;
      ctx.save(); roundRectPath(ctx, ax, ay, aw, ah, 28); ctx.clip();
      drawCover(ctx, EX.work, ax, ay, aw, ah);
      ctx.restore();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
      roundRectPath(ctx, ax, ay, aw, ah, 28); ctx.stroke();
    }
    ctx.fillStyle = '#ffe1ec'; roundRectPath(ctx, 60, 730, W - 120, 18, 9); ctx.fill();
    ctx.fillStyle = '#ff4f8f'; roundRectPath(ctx, 60, 730, Math.max(18, (W - 120) * q), 18, 9); ctx.fill();
    ctx.fillStyle = '#43203d'; ctx.font = '900 34px system-ui,sans-serif';
    ctx.fillText(t('export.cap1'), W / 2, 806);
    ctx.fillStyle = '#dd2f6f'; ctx.font = '800 26px system-ui,sans-serif';
    ctx.fillText(t('export.cap2'), W / 2, 852);
    EX.lastWatermark = !window.Settings.get().pro;
    if (EX.lastWatermark) {
      ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = '900 22px system-ui,sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(t('app.name'), W - 26, H - 24);
    }
  }
  function prepareExport() {
    const grid = $('#exportScenes');
    grid.innerHTML = '';
    SCENES.forEach(sc => {
      const b = document.createElement('button');
      b.className = 'export-scene' + (EX.scene === sc.id ? ' active' : '');
      b.dataset.scene = sc.id;
      b.innerHTML = '<img alt="" src="' + sc.img + '"><span>' + escapeHtml(t(sc.key)) + '</span>';
      b.addEventListener('click', () => { window.Audio2.se('tap'); selectExportScene(sc.id); });
      grid.appendChild(b);
    });
    $('#exportResult').classList.add('hidden');
    $('#exportMsg').textContent = t('export.wm');
    $('#exportSec').value = EX.sec;
    $('#exportSecVal').textContent = EX.sec + 's';
    selectExportScene(EX.scene || SCENES[0].id);
  }
  async function selectExportScene(id) {
    EX.scene = id;
    $$('#exportScenes .export-scene').forEach(b => b.classList.toggle('active', b.dataset.scene === id));
    try {
      EX.base = await getSceneCanvas(id);
      EX.spots = AhaObjects.photo(id,resolveDifficulty('easy'),1,Math.floor(Math.random()*1e9))||
        window.AhaAnalyze.autoPick(EX.base, { count: 1, r: 0.085, strength: 0.85, seed: Math.floor(Math.random() * 1e9) });
      EX.work = document.createElement('canvas'); EX.work.width = EX.base.width; EX.work.height = EX.base.height;
      EX.stage = new window.AhaRender.Stage(EX.work);
      EX.stage.setProblem(EX.base, EX.spots);
      drawExportFrame(0.5);
    } catch (e) { /* ignore */ }
  }
  function startExport() {
    if (EX.busy) return;
    if (!EX.stage) { toast(t('export.needScene')); return; }
    if (typeof MediaRecorder === 'undefined' || !$('#exportCanvas').captureStream) { $('#exportMsg').textContent = t('export.err'); return; }
    EX.busy = true;
    $('#exportResult').classList.add('hidden');
    $('#exportMsg').textContent = t('export.recording');
    const cv = $('#exportCanvas');
    let rec;
    const stream = cv.captureStream(30);
    let mime = 'video/webm;codecs=vp9';
    if (!MediaRecorder.isTypeSupported(mime)) mime = 'video/webm;codecs=vp8';
    if (!MediaRecorder.isTypeSupported(mime)) mime = 'video/webm';
    try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2500000 }); }
    catch (e) { EX.busy = false; $('#exportMsg').textContent = t('export.err'); return; }
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      if (EX.url) URL.revokeObjectURL(EX.url);
      EX.url = URL.createObjectURL(blob);
      $('#exportVideo').src = EX.url;
      $('#exportDownload').href = EX.url;
      $('#exportResult').classList.remove('hidden');
      EX.lastSize = blob.size;
      $('#exportMsg').textContent = t('export.done') + ' (' + Math.round(blob.size / 1024) + 'KB) · ' + mime;
      EX.busy = false;
    };
    rec.start();
    const secs = EX.sec; const t0 = performance.now();
    const step = now => {
      const el = (now - t0) / 1000;
      drawExportFrame(Math.min(1, el / secs));
      if (el < secs + 0.6) requestAnimationFrame(step);
      else { try { rec.stop(); } catch (e) { } }
    };
    requestAnimationFrame(step);
    EX.rec = rec;
  }

  /* ---------- HOWTO / PRIVACY ---------- */
  function renderHowto() {
    $('#howtoBody').innerHTML = t('howto.body');
  }
  function renderPrivacy() {
    $('#privacyBody').innerHTML = t('privacy.body');
  }

  /* ---------- EVENTS ---------- */
  function bind() {
    // opening
    $('#btnOpeningStart').addEventListener('click', () => {
      $('#opening').classList.add('gone');
      // v1.0.8: bright「アハっ！」voice on the first tap (inside the gesture so iOS allows playback).
      window.Audio2.voice('opening-aha');
      window.Audio2.unlock(); window.Audio2.sync();
    });
    document.addEventListener('pointerdown', () => window.Audio2.unlock(), { once: true, passive: true });

    // topbar
    $('#btnBack').addEventListener('click', () => { window.Audio2.se('tap'); goBack(); });
    $('#btnTopSettings').addEventListener('click', () => { if (S.screen !== 'settings') nav('settings'); });

    // home
    $('#btnSample').addEventListener('click', () => { window.Audio2.se('tap'); nav('gallery'); });
    $('#btnCreate').addEventListener('click', () => { window.Audio2.se('tap'); nav('create'); });
    $('#btnReceive').addEventListener('click', () => { window.Audio2.se('tap'); nav('receive'); });
    $('#btnLibrary').addEventListener('click', () => { window.Audio2.se('tap'); nav('library'); });
    $('#btnFriends').addEventListener('click', () => { window.Audio2.se('tap'); nav('friends'); });
    $('#btnMineAll').addEventListener('click', () => { window.Audio2.se('tap'); nav('library'); });
    $('#btnLibHome').addEventListener('click', () => { window.Audio2.se('tap'); nav('home'); });
    const proBtn = $('#btnPro'); if (proBtn) proBtn.addEventListener('click', () => { window.Audio2.se('tap'); nav('pro'); });
    $$('[data-goto]').forEach(b => b.addEventListener('click', () => { window.Audio2.se('tap'); nav(b.dataset.goto); }));

    // favorites (☆)
    $('#btnFavPlay').addEventListener('click', toggleFavPlay);
    $('#btnFavCreate').addEventListener('click', toggleFavCreate);
    const favVideoBtn = $('#btnFavVideo'); if (favVideoBtn) favVideoBtn.addEventListener('click', toggleFavVideo);
    // friends
    $('#btnFriendSave').addEventListener('click', saveFriendForm);
    $('#btnFriendCancel').addEventListener('click', () => { window.Audio2.se('tap'); resetFriendForm(); });

    // gallery: difficulty chips are rendered from DIFFICULTY_PROFILES in renderDiffChips()

    // create
    $('#filePhoto').addEventListener('change', onCreateFile);
    $('#filePhoto2').addEventListener('change', onCreateFile);
    $('#btnPurposePlay').addEventListener('click', createPlayRandom);
    $('#btnPurposeMake').addEventListener('click', () => {
      const ed = S.editor; if (!ed.base) return;
      window.Audio2.se('tap');
      if (ed.purpose !== 'make') {
        ed.purpose = 'make';
        if (ed.mode === 'manual') ed.spots = [];
        else { ed.seed = Math.floor(Math.random() * 1e9); runAutoSpots(); }
      }
      updateCreateMode(); drawEditor();
    });
    $$('#createModeSeg .seg-btn').forEach(b => b.addEventListener('click', () => {
      const mode = b.dataset.mode;
      if (S.editor.mode === mode) return;
      S.editor.mode = mode;
      $$('#createModeSeg .seg-btn').forEach(x => x.classList.toggle('active', x === b));
      window.Audio2.se('tap');
      if (mode === 'auto') { runAutoSpots(); }
      else { S.editor.spots = []; updateCreateMode(); drawEditor(); }
    }));
    $$('#typeChips .chip').forEach(c => c.addEventListener('click', () => {
      S.editor.type = c.dataset.type;
      $$('#typeChips .chip').forEach(x => x.classList.toggle('active', x === c));
      window.Audio2.se('tap');
    }));
    $('#brushRange').addEventListener('input', ev => {
      S.editor.brushR = (+ev.target.value) / 1000;
      const bv = $('#brushVal'); if (bv) bv.textContent = (S.editor.brushR * 100).toFixed(1) + '%';
    });
    // v1.0.9: strength of the change + change time (10/20/30 s or custom 5–60 s) for created puzzles
    $('#strengthRange').addEventListener('input', ev => {
      S.editor.strength = Math.max(0.2, Math.min(1, (+ev.target.value) / 100));
      const sv = $('#strengthVal'); if (sv) sv.textContent = Math.round(S.editor.strength * 100) + '%';
    });
    $('#createDurChips').addEventListener('click', ev => {
      const b = ev.target.closest('.chip'); if (!b) return;
      S.editor.dur = clampDur(+b.dataset.dur); window.Audio2.se('tap'); refreshCreateDurUI();
    });
    $('#createDurRange').addEventListener('input', ev => { S.editor.dur = clampDur(+ev.target.value); refreshCreateDurUI(); });
    $('#editCanvas').addEventListener('click', onEditorTap);
    $('#btnUndoSpot').addEventListener('click', () => { S.editor.spots.pop(); drawEditor(); refreshCreateLabels(); window.Audio2.se('tap'); });
    $('#btnClearSpots').addEventListener('click', () => { S.editor.spots = []; drawEditor(); refreshCreateLabels(); window.Audio2.se('tap'); });
    $('#btnReroll').addEventListener('click', () => { S.editor.seed = Math.floor(Math.random() * 1e9); runAutoSpots(); window.Audio2.se('tap'); });
    $('#btnCreatePlay').addEventListener('click', editorToPlay);
    $('#btnCreateShare').addEventListener('click', editorToShare);
    $('#titleInput').addEventListener('input', () => refreshFavButtons());

    // play
    $('#playCanvas').addEventListener('click', onPlayTap);
    $('#btnPlayStart').addEventListener('click', () => {
      const P = S.play; if (!P || P.phase !== 'ready') return;
      window.Audio2.se('tap');
      startRun(P.startDur || 30);
    });
    $$('#speedChips .chip').forEach(c => c.addEventListener('click', () => {
      const P = S.play; if (!P || P.phase !== 'ready') return;
      P.startDur = +c.dataset.sec; window.Audio2.se('tap'); updateSpeedUI();
    }));
    $('#btnPlayFaster').addEventListener('click', () => {
      const P = S.play; if (!P) return;
      window.Audio2.se('tap');
      const nextSec = +($('#btnPlayFaster').dataset.sec || SPEEDS[Math.min(2, P.speedIdx + 1)]);
      startRun(nextSec);
    });
    $('#btnHint').addEventListener('click', () => {
      const P = S.play; if (!P) return;
      P.hint = true; showHintDir(P); $('#playMsg').textContent = t('play.hintOn'); window.Audio2.se('tap');
    });
    // v1.0.9: shortcuts shown while a puzzle is running — back to the start screen, home, settings
    $('#btnPlayBackReady').addEventListener('click', () => { window.Audio2.se('tap'); resetPlay(); });
    $('#btnPlayHome').addEventListener('click', () => {
      window.Audio2.se('tap');
      const P = S.play; if (P && P.phase === 'running') resetPlay();
      S.stack.length = 0; go('home');
    });
    $('#btnPlaySettings').addEventListener('click', () => {
      window.Audio2.se('tap');
      const P = S.play; if (P && P.phase === 'running') resetPlay();
      nav('settings');
    });
    $('#btnReveal').addEventListener('click', () => { window.Audio2.se('tap'); finishClear(true); });
    $('#btnClearNew').addEventListener('click', () => { window.Audio2.se('tap'); newPuzzleSameSource(); });
    $('#btnClearSame').addEventListener('click', () => { window.Audio2.se('tap'); resetPlay(); });
    $('#btnClearBack').addEventListener('click', () => { window.Audio2.se('tap'); clearBack(); });
    $('#btnPlayShare2').addEventListener('click', async () => { window.Audio2.se('tap'); openShare(await buildProblemFromPlay()); });
    $$('#cmpViewSeg .seg-btn').forEach(b => b.addEventListener('click', () => {
      const P = S.play; if (!P) return;
      P.cmpView = b.dataset.view || 'side';
      window.Audio2.se('tap');
      renderAnswerReview(P);
    }));
    $('#btnCmpBox').addEventListener('click', () => {
      const P = S.play; if (!P) return;
      P.cmpBoxes = P.cmpBoxes === false;
      window.Audio2.se('tap');
      renderAnswerReview(P);
    });

    // share
    $('#btnCopyCode').addEventListener('click', copyShareCode);
    $('#btnSendCopy').addEventListener('click', copySendText);
    $('#btnNativeShare').addEventListener('click', nativeShare);
    $('#btnSaveMine').addEventListener('click', saveMine);
    $('#btnShareAddFriend').addEventListener('click', () => { window.Audio2.se('tap'); nav('friends'); });

    // receive
    $('#btnReceiveLoad').addEventListener('click', () => playFromCode($('#receiveCode').value));
    $('#btnReceiveDemo').addEventListener('click', insertDemoCode);

    // PRO / battle / export / video screens are hidden for now (PRO_UI_ENABLED = false).
    // Their handlers stay dormant so the future paid upgrade can be re-attached.
    if (PRO_UI_ENABLED) {
      const goVideo = $('#btnGoVideo'); if (goVideo) goVideo.addEventListener('click', () => { window.Audio2.se('tap'); requirePro('promodal.fVideo', () => nav('video')); });
      const goBattle = $('#btnGoBattle'); if (goBattle) goBattle.addEventListener('click', () => { window.Audio2.se('tap'); requirePro('promodal.fBattle', () => { enterBattle(); nav('battle'); }); });
      const goExport = $('#btnGoExport'); if (goExport) goExport.addEventListener('click', () => { window.Audio2.se('tap'); requirePro('promodal.fExport', () => { nav('export'); }); });
      const goRoom = $('#btnGoRoom'); if (goRoom) goRoom.addEventListener('click', ev => { ev.preventDefault(); window.Audio2.se('tap'); toast(t('pro.soon')); });
      $$('.js-pro-buy').forEach(b => b.addEventListener('click', () => {
        window.Audio2.se('tap');
        const inModal = !!b.closest('#proModal');
        const act = inModal ? proModalAction : null;
        purchasePro(act);
      }));
      $$('.js-pro-restore').forEach(b => b.addEventListener('click', () => {
        window.Audio2.se('tap');
        const inModal = !!b.closest('#proModal');
        const act = inModal ? proModalAction : null;
        restorePro(act);
      }));
      const lockBtn = $('#btnProLockLocal'); if (lockBtn) lockBtn.addEventListener('click', () => { window.Audio2.se('tap'); lockProLocal(); });
      const restoreBtn = $('#btnProRestore'); if (restoreBtn) restoreBtn.addEventListener('click', () => { window.Audio2.se('tap'); restorePro(null); });
      const closeBtn = $('#btnProClose'); if (closeBtn) closeBtn.addEventListener('click', () => { window.Audio2.se('tap'); closeProModal(); });
      const modal = $('#proModal'); if (modal) modal.addEventListener('click', ev => { if (ev.target === modal) closeProModal(); });
    }
    window.addEventListener('prochange', () => { refreshProUI(); });

    // custom seconds (PRO)
    $('#customSecRange').addEventListener('input', ev => {
      const P = S.play; if (!P || P.phase !== 'ready') return;
      P.startDur = +ev.target.value; updateSpeedUI();
    });

    // export (SNS vertical video) — hidden for now, re-attached when PRO_UI_ENABLED becomes true
    if (PRO_UI_ENABLED) {
      const exportSec = $('#exportSec'); if (exportSec) exportSec.addEventListener('input', ev => { EX.sec = +ev.target.value; $('#exportSecVal').textContent = EX.sec + 's'; });
      const exportStart = $('#btnExportStart'); if (exportStart) exportStart.addEventListener('click', () => { window.Audio2.se('tap'); startExport(); });
    }

    if (VIDEO_FEATURE_ENABLED) {
      // video
      $$('#videoModes button').forEach(b => b.addEventListener('click', () => setVideoMode(b.dataset.mode)));
      $('#btnVideoChoose').addEventListener('click', enterVideo);
      $('#btnVideoNew').addEventListener('click', () => resetVideo(true));
      $$('#videoCompare button').forEach(b => b.addEventListener('click', () => {
        const V = S.video;
        if (!V || (V.phase !== 'found' && V.phase !== 'reveal')) return;
        V.before = b.dataset.before === '1';
        refreshVideoLabels();
      }));
      $('#fileVideo').addEventListener('change', async ev => {
        const f = ev.target.files && ev.target.files[0]; ev.target.value = '';
        if (!f) return;
        try { await setupVideo(URL.createObjectURL(f)); } catch (e) { toast(t('video.readErr')); }
      });
      $('#videoCanvas').addEventListener('click', videoTap);
      $('#btnVideoAuto').addEventListener('click', () => { window.Audio2.se('tap'); videoAutoSpot(); });
      $('#btnVideoStart').addEventListener('click', () => { window.Audio2.se('tap'); videoStart(); });
      $('#btnVideoReveal').addEventListener('click', () => {
        const V = S.video; if (!V) return;
        if (V.phase !== 'playing' && V.phase !== 'ended') return;
        V.phase = 'reveal'; V.q = 1; window.Audio2.se('tap'); pauseVideoForResult(); refreshVideoLabels();
      });
      $('#btnVideoAgain').addEventListener('click', () => { resetVideo(false); window.Audio2.se('tap'); });
      $('#btnVideoSound').addEventListener('click', async () => {
        const V = S.video; if (!V || V.phase !== 'playing') return;
        V.soundBlocked = false;
        V.el.muted = false;
        try { V.el.volume = 1; } catch (e) { }
        window.Audio2.hold();
        const run = V.run;
        try { await V.el.play(); } catch (e) {
          if (S.video !== V || V.run !== run || V.phase !== 'playing') return;
          V.soundBlocked = true; V.el.muted = true;
        }
        setVideoSoundUI();
        window.Audio2.se('tap');
      });
    }

    // battle — hidden with the PRO screen for now (PRO_UI_ENABLED = false)
    if (PRO_UI_ENABLED) {
      const bStart = $('#btnBattleStart'); if (bStart) bStart.addEventListener('click', () => { window.Audio2.se('tap'); startBattle(); });
      const bAgain = $('#btnBattleAgain'); if (bAgain) bAgain.addEventListener('click', () => { window.Audio2.se('tap'); startBattle(); });
      const buzz1 = $('#btnBuzz1'); if (buzz1) buzz1.addEventListener('click', () => buzz(1));
      const buzz2 = $('#btnBuzz2'); if (buzz2) buzz2.addEventListener('click', () => buzz(2));
      const bCanvas = $('#battleCanvas'); if (bCanvas) bCanvas.addEventListener('click', onBattleTap);
    }

    // settings
    buildLangGrid();
    $$('#sizeSeg .seg-btn').forEach(b => b.addEventListener('click', () => { window.Settings.set('size', b.dataset.size); refreshSettingsUI(); }));
    $('#tgBgm').addEventListener('click', () => { const s = window.Settings.get(); window.Settings.set('bgm', !s.bgm); refreshSettingsUI(); });
    $('#tgSe').addEventListener('click', () => { const s = window.Settings.get(); window.Settings.set('se', !s.se); refreshSettingsUI(); window.Audio2.se('tap'); });
    $('#tgVib').addEventListener('click', () => { const s = window.Settings.get(); window.Settings.set('vib', !s.vib); refreshSettingsUI(); });
    $('#tgFx').addEventListener('click', () => { const s = window.Settings.get(); window.Settings.set('fx', !s.fx); refreshSettingsUI(); });
    $('#rgBgm').addEventListener('input', ev => window.Settings.set('bgmVol', +ev.target.value));
    $('#rgSe').addEventListener('input', ev => window.Settings.set('seVol', +ev.target.value));
    $('#btnResetSettings').addEventListener('click', () => { window.Settings.reset(); refreshSettingsUI(); applySettings(); toast(t('settings.reset')); });
  }

  /* ---------- INIT ---------- */
  applySettings();
  bind();
  renderGallery();
  refreshSettingsUI();
  go('home');

  /* test hook (used by automated Playwright checks) */
  if (window.__AHA_ENABLE_TESTS__ === true) window.__AHA_TEST__ = {
    screen: () => S.screen,
    playSpots: () => S.play ? S.play.spots.map(s => ({ x: s.x, y: s.y, r: s.r, t: s.t, s: s.s, c: s.c, found: !!s.found })) : null,
    playInfo: () => S.play ? { phase: S.play.phase, q: S.play.q, title: S.play.title, scene: S.play.scene, dur: S.play.dur, startDur: S.play.startDur, speedIdx: S.play.speedIdx, ladderVisible: !$('#playLadder').classList.contains('hidden'), fasterLabel: $('#btnPlayFaster').textContent, seed: S.play.seed, diffKey: S.play.diffKey, received: !!S.play.received, hintDir: S.play.hintDir || null, hintVisible: !$('#playHintDir').classList.contains('hidden'), reviewVisible: !$('#answerReview').classList.contains('hidden'), cmpView: S.play.cmpView || 'side', cmpBoxes: S.play.cmpBoxes !== false, clearVisible: !$('#clearActions').classList.contains('hidden'), clearLabels: { new: $('#btnClearNew').textContent, same: $('#btnClearSame').textContent, back: $('#btnClearBack').textContent }, shareVisible: !$('#playControlsDone').classList.contains('hidden'), shareLabel: $('#btnPlayShare2').textContent, navVisible: !$('#playControlsDuring').classList.contains('hidden'), navLabels: { start: $('#btnPlayBackReady').textContent, home: $('#btnPlayHome').textContent, settings: $('#btnPlaySettings').textContent } } : null,
    hintText: () => ($('#playHintDir') || {}).textContent || '',
    hintHalf: (spots) => window.AhaAnalyze.directionHint(spots),
    comparisonInfo: () => {
      const P = S.play; const before = $('#cmpBefore'), after = $('#cmpAfter');
      if (!P || !before || !after || !before.width || !after.width) return null;
      const bd = before.getContext('2d').getImageData(0, 0, before.width, before.height).data;
      const ad = after.getContext('2d').getImageData(0, 0, after.width, after.height).data;
      let sum = 0, n = 0, changed = 0;
      for (let i = 0; i < bd.length; i += 16) {
        const d = Math.abs(bd[i] - ad[i]) + Math.abs(bd[i + 1] - ad[i + 1]) + Math.abs(bd[i + 2] - ad[i + 2]);
        sum += d; if (d > 12) changed++; n++;
      }
      return {
        visible: !$('#answerReview').classList.contains('hidden'), view: P.cmpView || 'side', boxes: P.cmpBoxes !== false,
        w: before.width, h: before.height, diffMean: +(sum / n / 3).toFixed(3), changedPixels: changed,
        beforeVisible: getComputedStyle(before.closest('.cmp-fig')).display !== 'none',
        afterVisible: getComputedStyle(after.closest('.cmp-fig')).display !== 'none',
        boxPressed: $('#btnCmpBox').getAttribute('aria-pressed'), boxLabel: $('#btnCmpBox').textContent
      };
    },
    scenes: () => SCENES.map(s => s.id),
    diff: () => ({ profiles: DIFFICULTY_PROFILES, order: difficultyOrder() }),
    addDifficulty: (key, profile) => { DIFFICULTY_PROFILES[key] = Object.assign({ order: 99, enabled: true, labelKey: 'diff.' + key, minCount: 1, maxCount: 1, r: 0.1, strength: 0.8, contrast: 1 }, profile || {}); DIFFICULTY_PROFILES[key].key = key; return DIFFICULTY_PROFILES[key]; },
    removeDifficulty: (key) => { delete DIFFICULTY_PROFILES[key]; },
    proInfo: () => ({
      pro: !!window.Settings.get().pro,
      storeKit: window.Pro ? window.Pro.storeKitAvailable() : false,
      price: window.Pro ? window.Pro.currentPrice() : null,
      productId: window.Pro ? window.Pro.PRODUCT_ID : null,
      entitlement: window.Pro ? window.Pro.entitlement() : null,
      priceAt: (ms) => window.Pro ? window.Pro.currentPrice(ms) : null
    }),
    shareText: () => composedShareText(),
    favKeys: () => ({ play: S.play ? playFavKey(S.play) : null }),
    home: () => { S.stack.length = 0; go('home'); },
    skipToEnd: () => { if (S.play) S.play.t0 = performance.now() - S.play.dur * 1000 - 50; },
    canvasDiff: () => {
      const P = S.play; if (!P || !P.stage) return null;
      const cv = P.stage.canvas, b = P.stage.base;
      const a = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      const bb = b.getContext('2d').getImageData(0, 0, b.width, b.height).data;
      let sum = 0, n = 0;
      for (let i = 0; i < a.length; i += 16) { sum += Math.abs(a[i] - bb[i]) + Math.abs(a[i + 1] - bb[i + 1]) + Math.abs(a[i + 2] - bb[i + 2]); n++; }
      return +(sum / n / 3).toFixed(3);
    },
    editorSpots: () => S.editor.spots.map(s => ({ x: s.x, y: s.y, r: s.r, t: s.t, s: s.s, c: s.c, dir: s.dir })),
    editorDiff: () => { const ed = S.editor; if (!ed.base) return null; const c = document.getElementById('editCanvas'); if (!c.width) return null; const b = document.createElement('canvas'); b.width = c.width; b.height = c.height; b.getContext('2d').drawImage(ed.base, 0, 0); const ad = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const bd = b.getContext('2d').getImageData(0, 0, b.width, b.height).data; let n = 0; for (let i = 0; i < ad.length; i += 16) { if (Math.abs(ad[i] - bd[i]) + Math.abs(ad[i + 1] - bd[i + 1]) + Math.abs(ad[i + 2] - bd[i + 2]) > 12) n++; } return n; },
    createInfo: () => ({ purpose: S.editor.purpose, diff: S.editor.diff, mode: S.editor.mode, makePaneVisible: !$('#makePane').classList.contains('hidden'), purposePlayLabel: $('#btnPurposePlay b').textContent, purposePlayDesc: $('#btnPurposePlay small').textContent, purposeMakeLabel: $('#btnPurposeMake b').textContent, purposeMakeDesc: $('#btnPurposeMake small').textContent, rule: $('#createDiffRule').textContent, hint: $('#createHint').textContent, favVisible: !$('#btnFavCreate').classList.contains('hidden'), diffChips: Array.from(document.querySelectorAll('#createDiffChips .chip')).map(c => c.dataset.cdiff), types: Array.from(document.querySelectorAll('#typeChips .chip')).map(c => c.dataset.type), type: S.editor.type, brushR: S.editor.brushR, strength: S.editor.strength, dur: S.editor.dur, durChips: Array.from(document.querySelectorAll('#createDurChips .chip')).map(c => +c.dataset.dur), durVal: $('#createDurVal').textContent, strengthVal: $('#strengthVal').textContent, typeIcons: Array.from(document.querySelectorAll('#typeChips .chip')).map(c => c.textContent.trim()) }),
    shareCode: () => S.shareCode,
    measurements: () => {
      const v = S.video;
      if (!v || !v.complete) return null;
      const trim = a => Array.from(a, x => +x.toFixed(4));
      return {motion:trim(v.motion), occ:v.occ.filter(c => c.transient), detail:trim(v.detail), tones:trim(v.tones)};
    },
    videoInfo: () => S.video ? { mode:S.video.mode, phase: S.video.phase, W: S.video.W, H: S.video.H, spots: S.video.spots.map(sp => ({ x: sp.x, y: sp.y, r: sp.r, kind: sp.kind, at: sp.at == null ? null : sp.at, effect: sp.effect || null, s: sp.s == null ? null : sp.s, occ: !!sp.occ, found: !!sp.found, start: sp.start || 0 })), q: S.video.q, muted: S.video.el.muted, paused: S.video.el.paused, volume: S.video.el.volume, soundBlocked: !!S.video.soundBlocked, diffKey: S.video.diffKey, seed: S.video.seed, src: S.video.src, sampleId: S.video.sampleId, videoDur: S.video.videoDur, motion: !!S.video.motion, occPeaks: videoOcclusionPeaks(S.video).length, occTop: videoOcclusionPeaks(S.video).slice(0, 16).map(c => ({ gx: c.gx, gy: c.gy, frac: c.frac, prom: c.prom, spike: c.spike, score: c.score })), occAll: videoOcclusionPeaks(S.video).map(c => ({ gx: c.gx, gy: c.gy, frac: c.frac })), occFracs: Array.from(new Set(videoOcclusionPeaks(S.video).map(c => c.frac))).slice(0, 24), patches: S.video.patches.length, answerVisible: !$('#videoAnswer').classList.contains('hidden'), answerTitle: $('#videoAnswerTitle').textContent, answerRows: Array.from(document.querySelectorAll('#videoAnswerList .va-row')).map(r => ({ kind: r.dataset.kind, label: r.querySelector('b').textContent, desc: r.querySelector('small').textContent })), ruleText: $('#videoStageRule').textContent, pickRuleText: $('#videoRule').textContent, diffChipsVisible: !$('#videoStageDiff').classList.contains('hidden'), pips: $('#videoPips').querySelectorAll('.pip').length, foundPips: $('#videoPips').querySelectorAll('.pip.found').length } : null,
    audioInfo: () => window.Audio2.state(),
    audioConfig: () => window.Audio2.config(),
    voiceInfo: () => window.Audio2.voiceInfo(),
    videoSamples: () => VIDEO_SAMPLES.map(v => ({ id: v.id, src: v.src, thumb: v.thumb, key: v.key })),
    videoPlan: (diffKey, seed) => videoPlanKinds(diffKey, seed),
    videoSeekQ: q => { const V = S.video; if (V) V.el.currentTime = window.AhaRender.clamp01(q)*V.dur; },
    videoAlphas: () => {
      const V = S.video; if (!V) return null;
      return V.patches.map(p => ({kind: p.kind, at: p.at,
        alpha: +window.AhaRender.videoAlpha(p, V.el.currentTime/V.dur).toFixed(4)}));
    },
    battleInfo: () => S.battle ? { phase: S.battle.phase, turn: S.battle.turn, p1: S.battle.p1, p2: S.battle.p2, spots: S.battle.spots.map(s => ({ x: s.x, y: s.y, r: s.r })) } : null,
    isPro: () => !!window.Settings.get().pro,
    exportInfo: () => ({ busy: EX.busy, url: EX.url || '', size: EX.lastSize || 0, sec: EX.sec, watermarked: EX.lastWatermark !== false }),
    openSample,
    playFromCode
  };
})();
