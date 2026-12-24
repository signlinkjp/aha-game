/* Settings + Favorites/My Library + Friends (localStorage) */
(function () {
  const KEY = 'ahamaker.settings.v1';
  const LIB = 'ahamaker.library.v1';
  const MINE = 'ahamaker.mine.v1';   // legacy key (older "my works" items)
  const FRI = 'ahamaker.friends.v1';
  function initialLang() {
    const tag = navigator.language || (navigator.languages && navigator.languages[0]) || '';
    return (window.detectLang && window.detectLang(tag)) || 'en';
  }
  const DEFAULTS = {
    lang: initialLang(),
    size: 'std',
    bgm: true,
    bgmVol: 50,
    se: true,
    seVol: 60,
    vib: true,
    fx: true,
    pro: false
  };
  let cur = Object.assign({}, DEFAULTS);
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) cur = Object.assign(cur, JSON.parse(raw));
  } catch (e) { /* ignore */ }
  if (window.isSupportedLang && !window.isSupportedLang(cur.lang)) cur.lang = DEFAULTS.lang;

  function emit() {
    try { window.dispatchEvent(new CustomEvent('settingschange')); } catch (e) { }
  }
  window.Settings = {
    get() { return cur; },
    set(k, v) {
      if (k === 'lang' && window.isSupportedLang && !window.isSupportedLang(v)) v = 'en';
      cur[k] = v;
      try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) { }
      emit();
    },
    reset() {
      // keep the language and a purchased PRO entitlement across "reset settings"
      cur = Object.assign({}, DEFAULTS, { lang: cur.lang, pro: cur.pro });
      try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) { }
      emit();
    }
  };

  function readArr(key) {
    try { const a = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }

  /* ---------- Favorites / My Library ----------
     item: { id, key, kind:'sample'|'photo'|'received'|'video', title, thumb(dataURL),
             code(share code), scene, seed, src(video), spot(video), createdAt } */
  window.Library = {
    list() {
      let arr = readArr(LIB);
      // migrate legacy "my works" items once
      const legacy = readArr(MINE);
      if (legacy.length) {
        legacy.forEach(it => {
          if (!arr.some(x => x.id === it.id)) arr.push(Object.assign({ key: 'M:' + it.id, kind: it.kind || 'photo' }, it));
        });
        try { localStorage.removeItem(MINE); } catch (e) { }
        this._save(arr);
      }
      return arr;
    },
    _save(arr) { try { localStorage.setItem(LIB, JSON.stringify(arr)); return true; } catch (e) { return false; } },
    add(item) {
      const arr = this.list();
      if (item.key && arr.some(x => x.key === item.key)) return true;
      arr.unshift(item);
      while (arr.length > 16) arr.pop();
      for (let tries = 0; tries < 10; tries++) {
        if (this._save(arr)) return true;
        // storage full → drop the oldest heavy photo/video item, else the oldest item
        let idx = -1;
        for (let i = arr.length - 1; i >= 0; i--) if (arr[i].kind === 'photo' || arr[i].kind === 'received' || arr[i].kind === 'video') { idx = i; break; }
        if (idx < 0 && arr.length > 1) idx = arr.length - 1;
        if (idx < 0) return false;
        arr.splice(idx, 1);
      }
      return false;
    },
    remove(id) { this._save(this.list().filter(x => x.id !== id)); },
    find(key) { return this.list().find(x => x.key === key) || null; },
    has(key) { return this.list().some(x => x.key === key); },
    /* returns true if saved now, false if removed, null on failure */
    toggle(item) {
      const arr = this.list();
      const i = arr.findIndex(x => x.key === item.key);
      if (i >= 0) { arr.splice(i, 1); this._save(arr); return false; }
      if (!this.add(item)) return null;
      return true;
    }
  };
  /* Back-compat alias used by the share screen ("save to my works") */
  window.Mine = {
    list() { return window.Library.list(); },
    add(item) { return window.Library.add(Object.assign({ key: 'M:' + item.id }, item)); },
    remove(id) { window.Library.remove(id); }
  };

  /* ---------- Simple friends list ----------
     friend: { id, name, memo, createdAt } */
  window.Friends = {
    list() { return readArr(FRI); },
    _save(arr) { try { localStorage.setItem(FRI, JSON.stringify(arr)); return true; } catch (e) { return false; } },
    add(name, memo) {
      name = String(name || '').trim().slice(0, 20);
      if (!name) return null;
      const arr = this.list();
      const it = { id: 'f' + Date.now() + Math.floor(Math.random() * 900 + 100), name, memo: String(memo || '').trim().slice(0, 60), createdAt: Date.now() };
      arr.unshift(it);
      this._save(arr);
      return it;
    },
    update(id, name, memo) {
      name = String(name || '').trim().slice(0, 20);
      if (!name) return false;
      const arr = this.list();
      const f = arr.find(x => x.id === id);
      if (!f) return false;
      f.name = name; f.memo = String(memo || '').trim().slice(0, 60);
      this._save(arr);
      return true;
    },
    remove(id) { this._save(this.list().filter(x => x.id !== id)); }
  };
})();
