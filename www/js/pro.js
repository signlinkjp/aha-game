/* PRO entitlement: one-time purchase + restore.
   - StoreKit (App Store IAP) adapter: product id jp.tmaks.aha.pro
     The native side exposes a Capacitor plugin named `AhaStoreKit`
     (window.Capacitor.Plugins.AhaStoreKit) with:
       getProducts({ productIds })  → { products: [{ productId, price, title }] }
       purchase({ productId })      → { active: true, productId, transactionId }
                                      or { active: false, cancelled: true } / rejects
       restore({ productId })       → { active: true, productIds: [productId] }
     Any of those methods may also live on window.AhaStoreKit (plain WKWebView bridge).
   - Without the native bridge (Web / TestFlight build before IAP is wired) the purchase is
     recorded locally on this device exactly like a non-consumable entitlement, so buying,
     restoring, locking for tests and all PRO features work end to end.
   - Price: ¥300 one-time until 2027-01-31 (JST); ¥500 from 2027-02-01 (JST). */
(function () {
  const STORE_KEY = 'ahamaker.pro.v1';
  const PRODUCT_ID = 'jp.tmaks.aha.pro';
  const PRICE_LAUNCH = 300;
  const PRICE_REGULAR = 500;
  /* 2027-02-01T00:00:00+09:00 */
  const PRICE_CHANGE_AT = Date.UTC(2027, 0, 31, 15, 0, 0);

  function bridge() {
    try {
      const cap = window.Capacitor;
      const p = cap && cap.Plugins && cap.Plugins.AhaStoreKit;
      if (p && typeof p.purchase === 'function') return p;
    } catch (e) { }
    try {
      const w = window.AhaStoreKit;
      if (w && typeof w.purchase === 'function') return w;
    } catch (e) { }
    return null;
  }

  function readEnt() {
    try {
      const e = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      return e && typeof e === 'object' ? e : null;
    } catch (e) { return null; }
  }
  function writeEnt(ent) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(ent)); } catch (e) { }
  }
  function emit() {
    try { window.dispatchEvent(new CustomEvent('prochange')); } catch (e) { }
  }
  function apply(active, source, extra) {
    // Settings.pro is the single gate every PRO feature reads.
    if (!!window.Settings.get().pro !== !!active) window.Settings.set('pro', !!active);
    const ent = Object.assign({ purchased: true, active: !!active, source: source || 'local', productId: PRODUCT_ID, at: Date.now() }, extra || {});
    writeEnt(ent);
    emit();
  }

  function syncFromStore() {
    const e = readEnt();
    if (!e || !e.purchased) return;
    if (!!window.Settings.get().pro !== !!e.active) window.Settings.set('pro', !!e.active);
  }

  const Pro = {
    STORE_KEY,
    PRODUCT_ID,
    STOREKIT: { plugin: 'AhaStoreKit', productId: PRODUCT_ID, priceTier: PRICE_LAUNCH, methods: ['getProducts', 'purchase', 'restore'] },
    currentPrice(now) {
      const ms = now == null ? Date.now() : (now instanceof Date ? now.getTime() : Number(now));
      return ms < PRICE_CHANGE_AT ? PRICE_LAUNCH : PRICE_REGULAR;
    },
    isUnlocked() { return !!window.Settings.get().pro; },
    storeKitAvailable() { return !!bridge(); },
    entitlement() {
      const e = readEnt();
      return e ? { purchased: !!e.purchased, active: !!e.active, source: e.source || '', productId: e.productId || PRODUCT_ID, at: e.at || 0 } : null;
    },
    /* Buy PRO. With the native StoreKit bridge it waits for the App Store result first;
       otherwise it records the one-time entitlement on this device. */
    async purchase(now) {
      const price = this.currentPrice(now);
      const b = bridge();
      if (b) {
        let res;
        try { res = await b.purchase({ productId: PRODUCT_ID, price }); }
        catch (err) { throw new Error((err && err.message) || 'purchase_failed'); }
        const ok = res && (res.active === true || res.state === 'purchased' || res.owned === true);
        if (!ok) throw new Error((res && res.message) || 'purchase_not_completed');
        apply(true, 'storekit', { transactionId: res.transactionId || null });
        return { ok: true, source: 'storekit', price };
      }
      apply(true, 'local', { price });
      return { ok: true, source: 'local', price };
    },
    /* Restore a previous purchase (new device / reinstall / after a test lock). */
    async restore() {
      const b = bridge();
      if (b && typeof b.restore === 'function') {
        let res;
        try { res = await b.restore({ productId: PRODUCT_ID }); }
        catch (err) { res = null; }
        const ok = res && (res.active === true || (Array.isArray(res.productIds) && res.productIds.indexOf(PRODUCT_ID) >= 0));
        if (ok) { apply(true, 'storekit'); return { ok: true, source: 'storekit' }; }
        const cur = readEnt();
        if (cur && cur.purchased) { apply(true, cur.source || 'local'); return { ok: true, source: cur.source || 'local' }; }
        return { ok: false, source: 'storekit' };
      }
      const e = readEnt();
      if (e && e.purchased) {
        apply(true, e.source || 'local', { restoredAt: Date.now() });
        return { ok: true, source: e.source || 'local' };
      }
      return { ok: false, source: 'local' };
    },
    /* Local test switch: return to the free state while keeping the purchase record,
       so "Restore purchase" brings it right back. */
    lockLocal() {
      const e = readEnt();
      writeEnt({ purchased: e ? !!e.purchased : false, active: false, source: e ? (e.source || 'local') : 'local', productId: PRODUCT_ID, at: Date.now() });
      window.Settings.set('pro', false);
      emit();
    },
    /* Forget this device's local entitlement entirely (used by clean-state tests). */
    clearLocal() {
      try { localStorage.removeItem(STORE_KEY); } catch (e) { }
      window.Settings.set('pro', false);
      emit();
    }
  };

  window.Pro = Pro;
  syncFromStore();
})();
