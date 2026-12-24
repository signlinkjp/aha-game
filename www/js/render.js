/* Canvas gradual-change engine (no AI / no server): local pixel transforms + crossfade */
(function () {
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(t) { t = clamp01(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function hsl2rgb(h, s, l) {
    h = ((h % 1) + 1) % 1;
    const a = s * Math.min(l, 1 - l);
    const f = n => {
      const k = (n + h * 12) % 12;
      return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
    };
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }

  function bilinear(data, W, H, fx, fy, out) {
    fx = Math.max(0, Math.min(W - 1.001, fx));
    fy = Math.max(0, Math.min(H - 1.001, fy));
    const x0 = fx | 0, y0 = fy | 0;
    const dx = fx - x0, dy = fy - y0;
    const i00 = (y0 * W + x0) * 4, i10 = i00 + 4, i01 = i00 + W * 4, i11 = i01 + 4;
    const w00 = (1 - dx) * (1 - dy), w10 = dx * (1 - dy), w01 = (1 - dx) * dy, w11 = dx * dy;
    out[0] = data[i00] * w00 + data[i10] * w10 + data[i01] * w01 + data[i11] * w11;
    out[1] = data[i00 + 1] * w00 + data[i10 + 1] * w10 + data[i01 + 1] * w01 + data[i11 + 1] * w11;
    out[2] = data[i00 + 2] * w00 + data[i10 + 2] * w10 + data[i01 + 2] * w01 + data[i11 + 2] * w11;
    return out;
  }

  /* separable box blur over a w*h RGB region of the full image */
  function blurRegion(fullData, W, H, ex0, ey0, ew, eh, r) {
    r = Math.max(1, Math.min(r, Math.floor(Math.min(ew, eh) / 2) - 1));
    const n = ew * eh;
    const src = new Float32Array(n * 3), tmp = new Float32Array(n * 3), out = new Float32Array(n * 3);
    for (let y = 0; y < eh; y++) {
      for (let x = 0; x < ew; x++) {
        const gi = ((ey0 + y) * W + (ex0 + x)) * 4, di = (y * ew + x) * 3;
        src[di] = fullData[gi]; src[di + 1] = fullData[gi + 1]; src[di + 2] = fullData[gi + 2];
      }
    }
    const win = 2 * r + 1;
    // horizontal
    for (let y = 0; y < eh; y++) {
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (let x = -r; x <= r; x++) { const xx = Math.max(0, Math.min(ew - 1, x)); sum += src[(y * ew + xx) * 3 + ch]; }
        for (let x = 0; x < ew; x++) {
          tmp[(y * ew + x) * 3 + ch] = sum / win;
          const addX = Math.min(ew - 1, x + r + 1), subX = Math.max(0, x - r);
          sum += src[(y * ew + addX) * 3 + ch] - src[(y * ew + subX) * 3 + ch];
        }
      }
    }
    // vertical
    for (let x = 0; x < ew; x++) {
      for (let ch = 0; ch < 3; ch++) {
        let sum = 0;
        for (let y = -r; y <= r; y++) { const yy = Math.max(0, Math.min(eh - 1, y)); sum += tmp[(yy * ew + x) * 3 + ch]; }
        for (let y = 0; y < eh; y++) {
          out[(y * ew + x) * 3 + ch] = sum / win;
          const addY = Math.min(eh - 1, y + r + 1), subY = Math.max(0, y - r);
          sum += tmp[(addY * ew + x) * 3 + ch] - tmp[(subY * ew + x) * 3 + ch];
        }
      }
    }
    return out;
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  /* Build one masked "after" patch for a spot */
  function buildPatch(full, W, H, spot) {
    const data = full.data;
    const cx = spot.x * W, cy = spot.y * H, rr = Math.max(6, spot.r * W);
    const pad = Math.ceil(rr * 1.05);
    const x0 = Math.max(0, Math.floor(cx - pad)), y0 = Math.max(0, Math.floor(cy - pad));
    const x1 = Math.min(W, Math.ceil(cx + pad)), y1 = Math.min(H, Math.ceil(cy + pad));
    const bw = x1 - x0, bh = y1 - y0;
    const patch = makeCanvas(bw, bh);
    const pctx = patch.getContext('2d');
    const img = pctx.createImageData(bw, bh);
    const out = img.data;
    const s = spot.s == null ? 0.7 : spot.s;
    const t = spot.t || 'hue';
    const dir = spot.dir || 1;
    // contrast/visibility multiplier from the difficulty profile (1 = standard)
    const c = spot.c == null ? 1 : Math.max(0.4, Math.min(1.6, spot.c));

    let blurred = null, bEx0 = 0, bEy0 = 0, bEw = 0;
    if (t === 'vanish' || t === 'blur') {
      const margin = Math.ceil(rr * (t === 'vanish' ? 0.95 : 0.5));
      bEx0 = Math.max(0, x0 - margin); bEy0 = Math.max(0, y0 - margin);
      const bEx1 = Math.min(W, x1 + margin), bEy1 = Math.min(H, y1 + margin);
      bEw = bEx1 - bEx0; const bEh = bEy1 - bEy0;
      const R = t === 'vanish' ? Math.max(4, Math.round(rr * (0.42 + 0.25 * s) * c)) : Math.max(2, Math.round(rr * (0.10 + 0.08 * s) * c));
      blurred = blurRegion(data, W, H, bEx0, bEy0, bEw, bEh, R);
    }
    let meanL = 0, cnt = 0;
    if (t === 'bright') {
      for (let gy = y0; gy < y1; gy += 2) for (let gx = x0; gx < x1; gx += 2) {
        const i = (gy * W + gx) * 4;
        meanL += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255; cnt++;
      }
      meanL = cnt ? meanL / cnt : 0.5;
    }
    const hueDeg = (95 + 120 * s) * dir * c;
    const tmp = [0, 0, 0];
    const growK = 1 + (0.24 + 0.20 * s) * c;
    const ang = (0.42 + 0.30 * s) * c * (dir >= 0 ? 1 : -1);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const brightF = meanL > 0.5 ? Math.max(0.35, 1 - 0.28 * (0.55 + 0.45 * s) * c) : 1 + 0.55 * (0.6 + 0.4 * s) * c;

    for (let py = 0; py < bh; py++) {
      const gy = y0 + py;
      for (let px = 0; px < bw; px++) {
        const gx = x0 + px;
        const di = (py * bw + px) * 4;
        // radial mask
        const dist = Math.hypot(gx + 0.5 - cx, gy + 0.5 - cy);
        let a;
        if (dist <= rr * 0.66) a = 1;
        else if (dist >= rr) a = 0;
        else { const u = (rr - dist) / (rr * 0.34); a = u * u * (3 - 2 * u); }
        if (a <= 0) { out[di + 3] = 0; continue; }

        let r, g, b;
        if (t === 'hue') {
          const si = (gy * W + gx) * 4;
          const hsl = AhaAnalyze.rgb2hsl(data[si], data[si + 1], data[si + 2]);
          if (hsl[1] < 0.06) { // grayish → brightness instead
            const f = brightF;
            r = data[si] * f; g = data[si + 1] * f; b = data[si + 2] * f;
          } else {
            const cc = hsl2rgb(hsl[0] + hueDeg / 360, Math.min(1, hsl[1] * (1.35 * c) + 0.08 * c), Math.max(0.05, Math.min(0.95, hsl[2] + (hsl[2] < 0.5 ? 0.05 : -0.03) * c)));
            r = cc[0]; g = cc[1]; b = cc[2];
          }
        } else if (t === 'bright') {
          const si = (gy * W + gx) * 4;
          r = data[si] * brightF; g = data[si + 1] * brightF; b = data[si + 2] * brightF;
        } else if (t === 'grow') {
          bilinear(data, W, H, cx + (gx + 0.5 - cx) / growK - 0.5, cy + (gy + 0.5 - cy) / growK - 0.5, tmp);
          r = tmp[0]; g = tmp[1]; b = tmp[2];
        } else if (t === 'rotate') {
          const dx = gx + 0.5 - cx, dy = gy + 0.5 - cy;
          bilinear(data, W, H, cx + dx * ca + dy * sa - 0.5, cy - dx * sa + dy * ca - 0.5, tmp);
          r = tmp[0]; g = tmp[1]; b = tmp[2];
        } else if (t === 'vanish' || t === 'blur') {
          const bi = ((gy - bEy0) * bEw + (gx - bEx0)) * 3;
          r = blurred[bi]; g = blurred[bi + 1]; b = blurred[bi + 2];
        } else {
          const si = (gy * W + gx) * 4; r = data[si]; g = data[si + 1]; b = data[si + 2];
        }
        out[di] = Math.max(0, Math.min(255, r));
        out[di + 1] = Math.max(0, Math.min(255, g));
        out[di + 2] = Math.max(0, Math.min(255, b));
        out[di + 3] = Math.round(a * 255);
      }
    }
    pctx.putImageData(img, 0, 0);
    return { canvas: patch, x: x0, y: y0, cx, cy, rr, start: spot.start || 0 };
  }

  /* Masked snapshot patch for video Aha spots (the same radial mask as the photo
     engine: solid up to 0.66 r, feathered out to 1.0 r).
     opts (optional — every video change type goes through here):
       gain:  brightness multiplier (e.g. 0.7 = darker, 1.3 = brighter)
       tint:  [r, g, b, alpha] colour wash mixed into the frozen frame
       blurK: blur radius as a fraction of r (e.g. 0.5 → soft / vanished) */
  function buildSnapshotPatch(snapCanvas, spot, opts) {
    const o = opts || {};
    const gain = o.gain == null ? 1 : o.gain;
    const tint = o.tint || null;
    const W = snapCanvas.width, H = snapCanvas.height;
    const cx = spot.x * W, cy = spot.y * H, rr = Math.max(6, spot.r * W);
    const pad = Math.ceil(rr * 1.05);
    const x0 = Math.max(0, Math.floor(cx - pad)), y0 = Math.max(0, Math.floor(cy - pad));
    const x1 = Math.min(W, Math.ceil(cx + pad)), y1 = Math.min(H, Math.ceil(cy + pad));
    const bw = x1 - x0, bh = y1 - y0;
    const patch = makeCanvas(bw, bh);
    const pctx = patch.getContext('2d');
    pctx.drawImage(snapCanvas, x0, y0, bw, bh, 0, 0, bw, bh);
    const img = pctx.getImageData(0, 0, bw, bh);
    const d = img.data;
    let blurred = null;
    if (o.blurK) {
      const full = snapCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H);
      const R = Math.max(2, Math.round(rr * o.blurK));
      blurred = blurRegion(full.data, W, H, x0, y0, bw, bh, R);
    }
    for (let py = 0; py < bh; py++) {
      for (let px = 0; px < bw; px++) {
        const dist = Math.hypot(x0 + px + 0.5 - cx, y0 + py + 0.5 - cy);
        let a;
        if (dist <= rr * 0.66) a = 1;
        else if (dist >= rr) a = 0;
        else { const u = (rr - dist) / (rr * 0.34); a = u * u * (3 - 2 * u); }
        const i = (py * bw + px) * 4;
        d[i + 3] = Math.round(a * d[i + 3]);
        if (a > 0) {
          let r = d[i], g = d[i + 1], b = d[i + 2];
          if (blurred) { const bi = (py * bw + px) * 3; r = blurred[bi]; g = blurred[bi + 1]; b = blurred[bi + 2]; }
          if (gain !== 1) { r *= gain; g *= gain; b *= gain; }
          if (tint) { r = r * (1 - tint[3]) + tint[0] * tint[3]; g = g * (1 - tint[3]) + tint[1] * tint[3]; b = b * (1 - tint[3]) + tint[2] * tint[3]; }
          d[i] = Math.max(0, Math.min(255, Math.round(r)));
          d[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
          d[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
        }
      }
    }
    pctx.putImageData(img, 0, 0);
    return { canvas: patch, x: x0, y: y0, cx, cy, rr, start: spot.start || 0 };
  }

  function Stage(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.base = null; this.patches = []; this.W = 0; this.H = 0;
  }
  Stage.prototype.setProblem = function (baseCanvas, spots) {
    this.base = baseCanvas;
    this.W = baseCanvas.width; this.H = baseCanvas.height;
    this.canvas.width = this.W; this.canvas.height = this.H;
    const full = baseCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, this.W, this.H);
    this.patches = spots.map(sp => buildPatch(full, this.W, this.H, sp));
  };
  Stage.prototype.render = function (q) {
    const ctx = this.ctx;
    ctx.globalAlpha = 1;
    ctx.drawImage(this.base, 0, 0);
    for (const p of this.patches) {
      const local = p.start >= 1 ? 1 : clamp01((q - p.start) / (1 - p.start));
      const a = ease(local);
      if (a <= 0.001) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(p.canvas, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  };

  window.AhaRender = { Stage, buildPatch, buildSnapshotPatch, makeCanvas, ease, clamp01 };
})();
