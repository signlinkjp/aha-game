/* Canvas gradual-change engine (no AI / no server): local pixel transforms + crossfade */
(function () {
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  // Short smooth ramps with a long constant-speed middle. Peak speed is 1.14x.
  function ease(t) {
    t = clamp01(t);
    const ramp = 0.12, x = Math.min(t, 1 - t);
    const y = (x < ramp ? x * x / (2 * ramp) : x - ramp / 2) / (1 - ramp);
    return t < 0.5 ? y : 1 - y;
  }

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

  // A broad falloff with a slightly asymmetric contour. No hard circular edge.
  function feather(dx, dy, side) {
    const r2 = dx * dx + dy * dy;
    if (r2 >= 1) return 0;
    const u = clamp01((1 - r2 * (1.12 + 0.21 * side * dx + 0.28 * dy * dy)) / 0.93);
    return u * u * (3 - 2 * u);
  }
  function light(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }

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
    // Estimate the material in the centre. Pixels of a very different tone
    // receive less of the change, so that surrounding objects keep their edges.
    let sum = 0, cnt = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
      if ((x-cx)**2 + (y-cy)**2 > (rr * 0.38)**2) continue;
      const i = (y * W + x) * 4;
      sum += light(data[i], data[i+1], data[i+2]); cnt++;
    }
    const mean = cnt ? sum / cnt : 128;
    const power = Math.min(1.1, (0.16 + 0.84 * s) * c);
    const hueDeg = (10 + 26 * power) * dir;
    const tmp = [0, 0, 0];
    const exposure = (mean > 142 ? -1 : 1) * (10 + 29 * power);

    for (let py = 0; py < bh; py++) {
      const gy = y0 + py;
      for (let px = 0; px < bw; px++) {
        const gx = x0 + px;
        const di = (py * bw + px) * 4;
        const dx = gx + 0.5 - cx, dy = gy + 0.5 - cy;
        let a = feather(dx / rr, dy / rr, dir);
        if (!a) continue;
        const si = (gy * W + gx) * 4;
        const R = data[si], G = data[si + 1], B = data[si + 2];
        const L = light(R, G, B);
        const affinity = 1 / (1 + ((L - mean) / 77)**2);
        let r, g, b;
        if (t === 'hue' || t === 'bright') {
          a *= 0.54 + 0.46 * affinity;
          const shift = exposure * (0.74 + 0.26 * (1 - Math.abs(L - 128) / 128));
          r = R; g = G; b = B;
          let delta = shift;
          if (t === 'hue') {
            const hsl = AhaAnalyze.rgb2hsl(R, G, B);
            const rgb = hsl2rgb(hsl[0] + hueDeg / 360, hsl[1], hsl[2]);
            const offset = L - light(...rgb);
            const change = rgb.map((v,i) => v + offset - data[si+i]);
            // Bound hue shifts and smoothly substitute exposure on neutral pixels.
            const chroma = Math.max(...change.map(Math.abs));
            const scale = Math.min(1, (18 + 34 * power) / (chroma || 1));
            delta *= 1 - 0.76 * clamp01(chroma / 45);
            r += scale * change[0]; g += scale * change[1]; b += scale * change[2];
          }
          r += delta; g += delta; b += delta;
        } else if (t === 'grow' || t === 'rotate') {
          // Taper the displacement itself to zero at the boundary.
          const k = t === 'grow' ? 1 / (1 + a * power * 0.19) : 1;
          const ang = t === 'rotate' ? a * dir * power * 0.21 : 0;
          const ca = Math.cos(ang) * k, sa = Math.sin(ang) * k;
          bilinear(data, W, H, cx + dx * ca + dy * sa - 0.5, cy - dx * sa + dy * ca - 0.5, tmp);
          r = tmp[0]; g = tmp[1]; b = tmp[2];
          a = 1;
        } else if (t === 'vanish' || t === 'blur') {
          const bi = ((gy - bEy0) * bEw + (gx - bEx0)) * 3;
          a *= (t === 'vanish' ? 0.98 : 0.84) * (0.45 + 0.55 * power);
          r = blurred[bi]; g = blurred[bi + 1]; b = blurred[bi + 2];
        } else if (t === 'shape') {
          // v1.0.9: 形 — pinch the middle and bulge the sides (waist-like warp), tapered at the edge.
          const kx = 1 + a * power * 0.30 * Math.cos(dy * 2.1) - a * power * 0.10;
          const ky = 1 - a * power * 0.24 * (1 - dx * dx);
          bilinear(data, W, H, cx + dx * kx - 0.5, cy + dy * ky - 0.5, tmp);
          r = tmp[0]; g = tmp[1]; b = tmp[2];
          a = 1;
        } else if (t === 'add') {
          // v1.0.9: 出現 — a copy of what sits beside the spot appears inside it (clone stamp).
          bilinear(data, W, H, gx + dir * rr * 2.15 - 0.5, gy - rr * 0.15 - 0.5, tmp);
          r = tmp[0]; g = tmp[1]; b = tmp[2];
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

  // Cache only the falloff and exposure settings, NEVER old video pixels.
  // Work on the decoded frame's small bounding box, with no per-pixel allocations.
  function livePatch(W, H, sp, mean) {
    const rr = Math.max(4, sp.r * W), cx = sp.x * W, cy = sp.y * H;
    const x = Math.max(0, Math.floor(cx - rr)), y = Math.max(0, Math.floor(cy - rr));
    const w = Math.min(W, Math.ceil(cx + rr)) - x, h = Math.min(H, Math.ceil(cy + rr)) - y;
    const mask = new Float32Array(w * h);
    const side = sp.effect === 'tintCool' || sp.effect === 'dark' ? -1 : 1;
    for (let j=0; j<h; j++) for (let i=0; i<w; i++) {
      mask[j*w+i] = feather((x+i+0.5-cx)/rr, (y+j+0.5-cy)/rr, side);
    }
    // Fix direction once per spot, never switch polarity during playback.
    const sign = mean < 80 ? 1 : mean > 175 ? -1 : side;
    const warm = sp.effect === 'tint' ? 1 : sp.effect === 'tintCool' ? -1 : 0;
    const amount = (9 + 28 * (sp.s == null ? 0.75 : sp.s)) * (sp.kind === 'sudden' ? 0.86 : 1);
    return { x, y, w, h, mask, sign, warm, amount, kind: sp.kind,
      start: sp.start || 0, at: sp.at == null ? 0.5 : sp.at };
  }
  function videoAlpha(p, q) {
    if (p.cut) return q >= p.at ? 1 : 0;
    if (p.kind !== 'sudden') return ease((q - p.start) / Math.max(0.001, 1 - p.start));
    // A brief, continuous change around a crossing instead of a one-frame flash.
    const u = clamp01((q - p.at) / 0.16 + 0.5);
    return u * u * (3 - 2 * u);
  }
  function drawLive(ctx, patches, q) {
    // Collect live sources BEFORE overwriting any target, including both halves of swaps.
    const inputs=patches.map(p=>{
      if(!AhaObjects.needsSource(p)||videoAlpha(p,q)<=0)return null;
      const s=p.src;return ctx.getImageData(s.x,s.y,s.w,s.h);
    });
    for (let idx=0;idx<patches.length;idx++) {
      const p=patches[idx];
      const a = videoAlpha(p, q);
      if (a <= 0 || p.w <= 0 || p.h <= 0) continue;
      if(p.object){
        // Reuse the already decoded target when this or another remap read it.
        const k=inputs.findIndex((data,j)=>{
          if(!data)return false;
          const r=patches[j].src;
          return r.x===p.x&&r.y===p.y&&r.w===p.w&&r.h===p.h;
        });
        AhaObjects.draw(ctx,p,a,inputs[idx],inputs[k]);continue;
      }
      const img = ctx.getImageData(p.x, p.y, p.w, p.h), d = img.data;
      const shift = p.sign * (p.warm ? 0.68 : 1);
      for (let n=0, i=0; i<d.length; n++, i+=4) {
        if (!p.mask[n]) continue;
        const l = light(d[i], d[i+1], d[i+2]) / 255;
        // Soft highlight/shadow roll-off, retaining the live texture and motion.
        const k = a * p.amount * p.mask[n] * (0.60 + 1.6 * l * (1 - l));
        d[i] += k * (shift + 0.72 * p.warm);
        d[i+1] += k * shift;
        d[i+2] += k * (shift - 0.82 * p.warm);
      }
      ctx.putImageData(img, p.x, p.y);
    }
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
    this.patches = spots.map(sp => (window.AhaObjects && AhaObjects.still(full,this.W,this.H,sp)) || buildPatch(full, this.W, this.H, sp));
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

  window.AhaRender = { Stage, buildPatch, livePatch, drawLive, videoAlpha, makeCanvas, ease, clamp01 };
})();
