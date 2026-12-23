/* Share code encode/decode + QR (photo: compressed base64; sample: compact text code) */
(function () {
  function b64urlEncode(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function deflate(bytes) {
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter();
    w.write(bytes); w.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  async function inflate(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter();
    w.write(bytes); w.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }
  const enc = new TextEncoder(), dec = new TextDecoder();

  function round(v, n) { const m = Math.pow(10, n); return Math.round(v * m) / m; }
  function spotsToArr(spots) {
    return spots.map(s => [round(s.x, 4), round(s.y, 4), round(s.r, 3), s.t || 'hue', s.s == null ? 0.7 : round(s.s, 2), s.dir || 1, s.start || 0]);
  }
  function arrToSpots(arr) {
    return arr.map(a => ({ x: +a[0], y: +a[1], r: +a[2], t: a[3] || 'hue', s: a[4] == null ? 0.7 : +a[4], dir: +a[5] || 1, start: +a[6] || 0 }));
  }

  function encodeSample(prob) {
    const sp = spotsToArr(prob.spots).map(a => a.join(',')).join(';');
    return ['JW1S', prob.scene, prob.dur || 10, sp, encodeURIComponent(prob.title || '')].join('|');
  }
  function decodeSample(code) {
    const p = code.split('|');
    if (p.length < 4) throw new Error('bad sample code');
    const spots = p[3] ? arrToSpots(p[3].split(';').map(s => s.split(','))) : [];
    return { kind: 'sample', scene: p[1], dur: +p[2] || 10, spots, title: p[4] ? decodeURIComponent(p[4]) : '' };
  }

  async function encodePhoto(prob) {
    const obj = { v: 1, k: 'p', img: prob.img, s: spotsToArr(prob.spots), d: prob.dur || 10, ti: prob.title || '' };
    const bytes = enc.encode(JSON.stringify(obj));
    if (typeof CompressionStream !== 'undefined') {
      try {
        const z = await deflate(bytes);
        return 'JW1P.' + b64urlEncode(z);
      } catch (e) { /* fall through */ }
    }
    return 'JW0P.' + b64urlEncode(bytes);
  }
  async function decodePhoto(code) {
    const compressed = code.startsWith('JW1P.');
    const bytes = b64urlDecode(code.slice(5));
    const raw = compressed ? await inflate(bytes) : bytes;
    const obj = JSON.parse(dec.decode(raw));
    return { kind: 'photo', img: obj.img, spots: arrToSpots(obj.s || []), dur: obj.d || 10, title: obj.ti || '' };
  }

  async function encode(prob) {
    if (prob.scene) return encodeSample(prob);
    return encodePhoto(prob);
  }
  async function decode(code) {
    code = (code || '').trim();
    if (code.startsWith('JW1S|')) return decodeSample(code);
    if (code.startsWith('JW1P.') || code.startsWith('JW0P.')) return decodePhoto(code);
    throw new Error('unknown code');
  }

  /* QR: returns true if drawn */
  function drawQR(canvas, text) {
    if (typeof qrcode === 'undefined') return false;
    try {
      const qr = qrcode(0, 'L');
      qr.addData(text);
      qr.make();
      const n = qr.getModuleCount();
      const size = canvas.width;
      const margin = 8;
      const cell = Math.floor((size - margin * 2) / n);
      const off = Math.floor((size - cell * n) / 2);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#1d1838';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /* Downscale a canvas/image to a JPEG dataURL (for sharing). Optional watermark text (free tier). */
  function toJpegDataURL(source, maxW, quality, watermark) {
    const sw = source.naturalWidth || source.width, sh = source.naturalHeight || source.height;
    const w = Math.min(maxW, sw), h = Math.round(sh * w / sw);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.drawImage(source, 0, 0, w, h);
    if (watermark) {
      const fs = Math.max(10, Math.round(w * 0.045));
      x.font = '900 ' + fs + 'px system-ui,sans-serif';
      x.textAlign = 'right'; x.textBaseline = 'bottom';
      x.lineWidth = Math.max(2, fs * 0.18); x.strokeStyle = 'rgba(0,0,0,.35)'; x.strokeText(watermark, w - fs, h - fs * 0.5);
      x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText(watermark, w - fs, h - fs * 0.5);
    }
    return c.toDataURL('image/jpeg', quality);
  }

  window.AhaShare = { encode, decode, drawQR, toJpegDataURL, spotsToArr, arrToSpots };
})();
