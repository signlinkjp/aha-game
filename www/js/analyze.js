/* On-device auto puzzle generation: saliency grid (edges + saturation + center bias) */
(function () {
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (mx === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h, s, l];
  }

  /**
   * autoPick(source: HTMLImageElement|HTMLCanvasElement, opts)
   * opts: { count, r, strength, contrast, seed, avoid }
   *   avoid: optional [{x,y}] positions (0..1) to steer away from — used by
   *          「場所を変えてもう一問」 so the next puzzle really moves the spots.
   * returns spots: [{x,y,r,t,s,c,dir}] with x,y in 0..1 of image, r fraction of width
   */
  function autoPick(src, opts) {
    opts = opts || {};
    const count = opts.count || 1;
    const radius = opts.r || 0.075;
    const strength = opts.strength == null ? 0.7 : opts.strength;
    const contrast = opts.contrast == null ? 1 : opts.contrast;
    const avoid = opts.avoid || [];
    const avoidR = opts.avoidR == null ? 0.16 : opts.avoidR;
    const rng = mulberry32((opts.seed == null ? Math.floor(Math.random() * 1e9) : opts.seed) >>> 0);

    const sw = src.naturalWidth || src.width;
    const sh = src.naturalHeight || src.height;
    const W = 128, H = Math.max(48, Math.round(W * sh / sw));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;

    const lum = new Float32Array(W * H), sat = new Float32Array(W * H);
    for (let i = 0, p = 0; i < W * H; i++, p += 4) {
      const r = d[p], g = d[p + 1], b = d[p + 2];
      lum[i] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      sat[i] = mx === 0 ? 0 : (mx - mn) / mx;
    }
    // sobel edge magnitude
    const edge = new Float32Array(W * H);
    for (let yy = 1; yy < H - 1; yy++) {
      for (let xx = 1; xx < W - 1; xx++) {
        const i = yy * W + xx;
        const gx = -lum[i - W - 1] - 2 * lum[i - 1] - lum[i + W - 1] + lum[i - W + 1] + 2 * lum[i + 1] + lum[i + W + 1];
        const gy = -lum[i - W - 1] - 2 * lum[i - W] - lum[i - W + 1] + lum[i + W - 1] + 2 * lum[i + W] + lum[i + W + 1];
        edge[i] = Math.sqrt(gx * gx + gy * gy);
      }
    }

    const cols = 8, rows = Math.max(4, Math.round(cols * H / W));
    const cw = W / cols, ch = H / rows;
    const cells = [];
    let maxE = 1e-6, maxS = 1e-6;
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        let se = 0, ss = 0, sl = 0, n = 0;
        const x0 = Math.floor(gx * cw), x1 = Math.floor((gx + 1) * cw);
        const y0 = Math.floor(gy * ch), y1 = Math.floor((gy + 1) * ch);
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
          const i = yy * W + xx; se += edge[i]; ss += sat[i]; sl += lum[i]; n++;
        }
        const cell = { gx, gy, e: se / n, s: ss / n, l: sl / n };
        maxE = Math.max(maxE, cell.e); maxS = Math.max(maxS, cell.s);
        cells.push(cell);
      }
    }
    for (const cell of cells) {
      const eN = cell.e / maxE, sN = cell.s / maxS;
      const cx = (cell.gx + 0.5) / cols, cy = (cell.gy + 0.5) / rows;
      const centerBias = 1 - Math.min(1, Math.hypot(cx - 0.5, (cy - 0.5) * 0.9) / 0.62);
      const border = (cell.gx === 0 || cell.gx === cols - 1 || cell.gy === 0 || cell.gy === rows - 1) ? 0.14 : 0;
      cell.eN = eN; cell.sN = sN;
      // prefer textured, colorful, mid-frame cells; small deterministic jitter from rng
      cell.score = 0.52 * eN + 0.30 * sN + 0.18 * centerBias - border + rng() * 0.24;
    }
    cells.sort((a, b) => b.score - a.score);

    const picked = [];
    const minSep = 1.9; // in cells
    const nearAvoid = (cell) => {
      const cx0 = (cell.gx + 0.5) / cols, cy0 = (cell.gy + 0.5) / rows;
      for (const a of avoid) {
        if (a == null) continue;
        if (Math.hypot(cx0 - a.x, (cy0 - a.y) * 0.85) < avoidR) return true;
      }
      return false;
    };
    for (let pass = 0; pass < 2 && picked.length < count; pass++) {
      const skipAvoid = pass === 0;   // pass 1: steer away from avoid spots, pass 2: allow anything
      for (const cell of cells) {
        if (picked.length >= count) break;
        if (skipAvoid && avoid.length && nearAvoid(cell)) continue;
        let ok = true;
        for (const p of picked) {
          if (Math.hypot(cell.gx - p.gx, cell.gy - p.gy) < minSep) { ok = false; break; }
        }
        if (ok) picked.push(cell);
      }
    }
    // fallback if image too uniform
    while (picked.length < count) {
      picked.push({ gx: Math.floor(rng() * cols), gy: Math.floor(rng() * rows), eN: 0.2, sN: 0.3, score: 0 });
    }

    const spots = picked.map((cell, idx) => {
      const cx = (cell.gx + 0.5) / cols + (rng() - 0.5) * 0.04;
      const cy = (cell.gy + 0.5) / rows + (rng() - 0.5) * 0.06;
      // Use tone and colour for automatic puzzles. A geometric warp or
      // heavy blur often gives away a circular patch, especially on faces.
      // Manual editing still offers all six effects.
      const t = cell.s > 0.10 && rng() < 0.66 ? 'hue' : 'bright';
      return {
        x: Math.min(0.92, Math.max(0.08, cx)),
        y: Math.min(0.9, Math.max(0.1, cy)),
        r: Math.round(radius * 1000) / 1000,
        t,
        s: Math.round(strength * 100) / 100,
        c: Math.round(contrast * 100) / 100,
        dir: rng() < 0.5 ? -1 : 1,
        start: 0
      };
    });
    // stagger starts so multiple spots change at different times
    spots.forEach((sp, i) => { sp.start = count > 1 ? +(i * (0.4 / count)).toFixed(3) : 0; });
    return spots;
  }

  /**
   * directionHint(spots) — the half-of-the-image hint, computed from real spot coordinates.
   * The canvas shows the original image un-mirrored even in RTL layouts, so "left" always
   * means the image's own left side (x < 0.5) and "right" means x >= 0.5.
   * Main spot = the strongest remaining change (largest r × s) among spots not found yet
   * (so with several spots the hint follows the player's progress).
   * returns { horizontal: 'left'|'right', vertical: 'top'|'bottom', x, y, spot }
   */
  function directionHint(spots) {
    if (!spots || !spots.length) return null;
    const remaining = spots.filter(s => !s.found);
    const pool = remaining.length ? remaining : spots;
    const target = pool.slice().sort((a, b) => ((b.r || 0) * (b.s == null ? 1 : b.s)) - ((a.r || 0) * (a.s == null ? 1 : a.s)))[0];
    return {
      horizontal: target.x < 0.5 ? 'left' : 'right',
      vertical: target.y < 0.5 ? 'top' : 'bottom',
      x: target.x, y: target.y, spot: target
    };
  }

  window.AhaAnalyze = { autoPick, rgb2hsl, mulberry32, directionHint };
})();
