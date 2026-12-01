/* Pixel "dither" artwork: every person gets a unique blue planet with clouds,
   and uploaded photos are turned into the same blue pixel style. */
window.GM = window.GM || {};
GM.dither = (() => {
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const INK = [37, 71, 244], WHITE = [255, 255, 255], TOP = [221, 228, 238], BOT = [238, 240, 242];
  const cache = new Map();
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h || 1; };
  const rng = seed => { let s = hash(seed) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };

  /* smooth value noise for planet texture */
  function noise(seed) {
    const r = rng(seed + "n"), G = 9, v = Array.from({ length: (G + 1) * (G + 1) }, r);
    const at = (i, j) => v[(j % (G + 1)) * (G + 1) + (i % (G + 1))];
    const sm = t => t * t * (3 - 2 * t);
    return (x, y) => {
      x = Math.max(0, Math.min(.9999, x)) * G; y = Math.max(0, Math.min(.9999, y)) * G;
      const i = x | 0, j = y | 0, fx = sm(x - i), fy = sm(y - j);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * fx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
      return a + (b - a) * fy;
    };
  }

  /* draw a field(x,y) -> {d: blue amount, c: white cloud amount} with ordered dithering */
  function paint(W, H, px, field) {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"), img = g.createImageData(W, H), D = img.data;
    const cols = Math.ceil(W / px), rows = Math.ceil(H / px), jit = rng(W + "x" + H + px);
    for (let j = 0; j < rows; j++) {
      const ty = j / rows, bg = TOP.map((t, k) => t + (BOT[k] - t) * ty);
      for (let i = 0; i < cols; i++) {
        const t = Math.min(.98, Math.max(.02, BAYER[(j & 3) * 4 + (i & 3)] + (jit() - .5) * .22)), f = field((i + .5) / cols, (j + .5) / rows);
        const col = f.c > t ? WHITE : f.d > t ? INK : bg;
        for (let y = j * px; y < Math.min(H, (j + 1) * px); y++) for (let x = i * px; x < Math.min(W, (i + 1) * px); x++) {
          const o = (y * W + x) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return cv.toDataURL("image/png");
  }

  /* clouds along the bottom edge */
  function clouds(seed, aspect, height = 1) {
    const r = rng(seed + "c"), n = 5 + (r() * 3 | 0);
    const puffs = Array.from({ length: n }, (_, k) => ({ x: (k + r() * .8) / (n - 1) * aspect, y: 1.02 - r() * .08 * height, R: (.12 + r() * .14) * height }));
    return (X, Y) => {
      let c = 0;
      for (const p of puffs) { const d = Math.hypot(X - p.x, (Y - p.y) * 1.25); if (d < p.R) c = Math.max(c, .55 + .45 * Math.min(1, (p.R - d) / (p.R * .35))); }
      return c;
    };
  }

  /* one or more lit spheres with noisy "continents" and a dissolving rim */
  function planets(seed, W, H, spheres) {
    const aspect = W / H, N = noise(seed), C = clouds(seed, aspect);
    const L = [-.48, -.55, .68];
    return (x, y) => {
      const X = x * aspect, Y = y;
      const c = C(X, Y);
      let d = 0;
      for (const s of spheres) {
        const nx = (X - s.x) / s.R, ny = (Y - s.y) / s.R, rr = nx * nx + ny * ny;
        if (rr < 1) {
          const nz = Math.sqrt(1 - rr), lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
          const tex = ((N(x * 2.2 + s.k, y * 2.6) - .5) * .5 + (N(x * 7 + s.k, y * 7) - .5) * .18) * Math.min(1, s.R / .32);
          d = Math.max(d, Math.min(1, Math.max(.3, .2 + .85 * Math.pow(1 - lam, 1.15) + tex)) * (s.dim || 1));
        } else if (rr < 1.18 && s.R > .2) {
          const edge = (1.18 - rr) / .18;
          if (N(x * 6 + s.k, y * 6) > .55) d = Math.max(d, .35 * edge);
        }
      }
      return { d, c };
    };
  }

  function orb(seed, W = 480, H = 360, px = 3) {
    const key = ["o", seed, W, H, px].join("|");
    if (cache.has(key)) return cache.get(key);
    const r = rng(seed), aspect = W / H;
    const R = .36 + r() * .12;
    const s = [{ x: aspect * (.36 + r() * .28), y: .4 + r() * .12, R, k: r() * 3 }];
    const url = paint(W, H, px, planets(seed, W, H, s));
    cache.set(key, url); return url;
  }

  /* a small constellation, one planet per member */
  function group(seeds, W = 480, H = 360, px = 3) {
    const list = (seeds && seeds.length ? seeds : ["g"]).slice(0, 5);
    const key = ["g", list.join(","), W, H, px].join("|");
    if (cache.has(key)) return cache.get(key);
    const aspect = W / H, n = list.length, r = rng(list.join(""));
    const s = list.map((sd, k) => {
      const rr = rng(sd);
      const R = (n === 1 ? .38 : n === 2 ? .27 : n === 3 ? .22 : .18) * (.85 + rr() * .3);
      return { x: aspect * ((k + .5) / n) * .86 + aspect * .07, y: .42 + (k % 2 ? .06 : -.04) + r() * .05, R, k: rr() * 3 };
    });
    const url = paint(W, H, px, planets(list.join(""), W, H, s));
    cache.set(key, url); return url;
  }

  /* uploaded photo -> blue pixel portrait (falls back to null if the browser blocks reading it) */
  function photo(src, W = 480, H = 360, px = 3) {
    const key = ["p", src, W, H, px].join("|");
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    return new Promise(res => {
      const img = new Image();
      if (!/^data:/.test(src)) img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const cols = Math.ceil(W / px), rows = Math.ceil(H / px);
          const cv = document.createElement("canvas"); cv.width = cols; cv.height = rows;
          const g = cv.getContext("2d");
          const k = Math.max(cols / img.width, rows / img.height), w = img.width * k, h = img.height * k;
          g.drawImage(img, (cols - w) / 2, (rows - h) / 2.6, w, h);
          const D = g.getImageData(0, 0, cols, rows).data, lum = new Float32Array(cols * rows);
          for (let i = 0; i < lum.length; i++) lum[i] = (D[i * 4] * .299 + D[i * 4 + 1] * .587 + D[i * 4 + 2] * .114) / 255;
          const sorted = Array.from(lum).sort((a, b) => a - b), lo = sorted[(lum.length * .04) | 0], hi = sorted[(lum.length * .96) | 0] || 1;
          const C = clouds(src, W / H, .8);
          const url = paint(W, H, px, (x, y) => {
            const i = Math.min(cols - 1, x * cols | 0), j = Math.min(rows - 1, y * rows | 0);
            const v = Math.max(0, Math.min(1, (lum[j * cols + i] - lo) / Math.max(.05, hi - lo)));
            return { d: Math.pow(1 - v, .9) * .95, c: y > .72 ? C(x * W / H, y) : 0 };
          });
          cache.set(key, url); res(url);
        } catch (e) { res(null); }
      };
      img.onerror = () => res(null);
      img.src = src;
    });
  }

  /* a composed illustration: spheres given as {x: 0..1 of width, y: 0..1 of height, r: radius as share of height, dim} */
  function scene(seed, W, H, list, px = 3) {
    const key = ["s", seed, W, H, px].join("|");
    if (cache.has(key)) return cache.get(key);
    const aspect = W / H, r = rng(seed);
    const url = paint(W, H, px, planets(seed, W, H, list.map(o => ({ x: o.x * aspect, y: o.y, R: o.r, k: r() * 3, dim: o.dim }))));
    cache.set(key, url); return url;
  }

  return { orb, group, photo, scene };
})();
