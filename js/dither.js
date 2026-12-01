/* Blue pixel ("dither") artwork. Shapes are drawn in greyscale on a small canvas,
   then turned into electric-blue pixels: dark = blue, pure white = white paper, transparent = background.
   People are lottery balls with their initials; illustrations follow the "don't leave it to luck" theme. */
window.GM = window.GM || {};
GM.dither = (() => {
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const INK = [37, 71, 244], WHITE = [255, 255, 255], TOP = [223, 229, 239], BOT = [238, 240, 243];
  const cache = new Map();
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h || 1; };
  const rng = seed => { let s = hash(seed) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
  const FONT = "Inter, system-ui, -apple-system, sans-serif";

  /* draw(g, W, H) paints in full-size coordinates; the result is dithered at `px` pixel size */
  function render(key, W, H, px, draw, clear) {
    if (cache.has(key)) return cache.get(key);
    const cols = Math.ceil(W / px), rows = Math.ceil(H / px);
    const lo = document.createElement("canvas"); lo.width = cols; lo.height = rows;
    const g = lo.getContext("2d"); g.scale(cols / W, rows / H);
    draw(g, W, H);
    const S = g.getImageData(0, 0, cols, rows).data;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const out = cv.getContext("2d"), img = out.createImageData(W, H), D = img.data, jit = rng(key);
    for (let j = 0; j < rows; j++) {
      const ty = j / rows, bg = TOP.map((t, k) => t + (BOT[k] - t) * ty);
      for (let i = 0; i < cols; i++) {
        const o = (j * cols + i) * 4, a = S[o + 3] / 255, lum = (S[o] + S[o + 1] + S[o + 2]) / 765;
        const t = Math.min(.97, Math.max(.03, BAYER[(j & 3) * 4 + (i & 3)] + (jit() - .5) * .16));
        const white = a > .5 && lum > .9, d = a * (1 - lum);
        const col = white ? WHITE : d > t ? INK : clear ? null : bg;
        for (let y = j * px; y < Math.min(H, (j + 1) * px); y++) for (let x = i * px; x < Math.min(W, (i + 1) * px); x++) {
          const q = (y * W + x) * 4; if (col) { D[q] = col[0]; D[q + 1] = col[1]; D[q + 2] = col[2]; D[q + 3] = 255; }
        }
      }
    }
    out.putImageData(img, 0, 0);
    const url = cv.toDataURL("image/png");
    cache.set(key, url); return url;
  }

  /* ---------- drawing pieces ---------- */
  const shadow = (g, x, y, rx, ry) => { g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const text = (g, t, x, y, size, color = "#000", weight = 700) => { g.fillStyle = color; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };
  function ball(g, cx, cy, R, label, o = {}) {
    if (!o.noShadow) shadow(g, cx, cy + R * 1.04, R * .78, R * .14);
    const k = o.dim ? .45 : 1, gr = g.createRadialGradient(cx - R * .38, cy - R * .42, R * .08, cx, cy, R);
    gr.addColorStop(0, `rgba(0,0,0,${.22 * k})`); gr.addColorStop(.55, `rgba(0,0,0,${.62 * k})`); gr.addColorStop(1, `rgba(0,0,0,${.96 * k})`);
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    const lx = cx - R * .1, ly = cy - R * .08, lr = R * (o.bigLabel ? .64 : .5);
    g.fillStyle = "#fff"; g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.fill();
    if (label) text(g, label, lx, ly + lr * .04, lr * (String(label).length > 2 ? .62 : .8));
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(cx - R * .56, cy - R * .56, R * .11, R * .06, -.7, 0, 7); g.fill();
  }
  function die(g, cx, cy, s, n, rot) {
    g.save(); g.translate(cx, cy); g.rotate(rot);
    g.fillStyle = "rgba(0,0,0,.55)"; rrect(g, -s / 2 + s * .07, -s / 2 + s * .09, s, s, s * .2); g.fill();
    g.fillStyle = "#fff"; rrect(g, -s / 2, -s / 2, s, s, s * .2); g.fill();
    g.fillStyle = "#000";
    const P = n === 1 ? [[0, 0]] : [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]];
    P.forEach(([x, y]) => { g.beginPath(); g.arc(x * s * .25, y * s * .27, s * (n === 1 ? .13 : .09), 0, 7); g.fill(); });
    g.restore();
  }

  /* one person: a lottery ball with their initials */
  function orb(seed, W = 480, H = 360, px = 3, label = "", clear = false) {
    return render(["b", seed, label, W, H, px, clear].join("|"), W, H, px, g => {
      const r = rng(seed);
      ball(g, clear ? W / 2 : W * (.44 + r() * .12), H * .47, H * (clear ? .4 : .3 + r() * .05), label, { bigLabel: clear });
    }, clear);
  }
  /* a group: one ball per member, side by side. items: [{seed, label}] or seeds */
  function group(items, W = 480, H = 360, px = 3) {
    const list = (items && items.length ? items : ["g"]).slice(0, 5).map(x => typeof x === "string" ? { seed: x, label: "" } : x);
    return render(["g", list.map(x => x.seed + ":" + x.label).join(","), W, H, px].join("|"), W, H, px, g => {
      const n = list.length, R = Math.min(H * (n === 1 ? .32 : n === 2 ? .27 : .22), W / (n * 2.35));
      list.forEach((x, k) => ball(g, W / 2 + (k - (n - 1) / 2) * R * 2.3, H * (k % 2 ? .52 : .45), R, x.label));
    });
  }

  /* themed illustrations */
  const ART = {
    scratch: (g, W, H) => { // a scratch card where every field is a question mark
      shadow(g, W / 2, H * .9, W * .3, H * .05);
      g.save(); g.translate(W / 2, H * .5); g.rotate(-.05);
      g.fillStyle = "#fff"; rrect(g, -W * .3, -H * .36, W * .6, H * .72, 12); g.fill();
      g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 3; rrect(g, -W * .3, -H * .36, W * .6, H * .72, 12); g.stroke();
      [-1, 0, 1].forEach(i => { g.fillStyle = "rgba(0,0,0,.8)"; g.beginPath(); g.arc(i * W * .17, H * .02, H * .2, 0, 7); g.fill(); text(g, "?", i * W * .17, H * .03, H * .24, "#fff"); });
      g.restore();
    },
    soldout: (g, W, H) => { // a lottery ticket that's already gone
      shadow(g, W / 2, H * .9, W * .32, H * .05);
      g.save(); g.translate(W / 2, H * .48); g.rotate(.04);
      const w = W * .62, h = H * .66;
      g.fillStyle = "#fff"; rrect(g, -w / 2, -h / 2, w, h, 10); g.fill();
      g.globalCompositeOperation = "destination-out";
      [-1, 1].forEach(s => { g.beginPath(); g.arc(s * w / 2, 0, h * .14, 0, 7); g.fill(); });
      g.globalCompositeOperation = "source-over";
      for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) { g.fillStyle = (r * 7 + c) % 3 ? "rgba(0,0,0,.35)" : "rgba(0,0,0,.85)"; g.beginPath(); g.arc(-w * .36 + c * w * .12, -h * .25 + r * h * .25, h * .075, 0, 7); g.fill(); }
      g.rotate(-.18); g.fillStyle = "#000"; rrect(g, -w * .42, -h * .17, w * .84, h * .34, 6); g.fill();
      text(g, "SOLD OUT", 0, 2, h * .22, "#fff", 800);
      g.restore();
    },
    short: (g, W, H) => { // three balls and an empty spot
      [7, 12, 23].forEach((n, i) => ball(g, W * (.18 + i * .2), H * .47, H * .21, String(n)));
      text(g, "?", W * .78, H * .48, H * .2, "rgba(0,0,0,.85)");
      g.strokeStyle = "rgba(0,0,0,.85)"; g.setLineDash([10, 9]); g.lineWidth = 5; g.beginPath(); g.arc(W * .78, H * .47, H * .21, 0, 7); g.stroke(); g.setLineDash([]);
    },
    dice: (g, W, H) => { // two sixes and a one
      shadow(g, W / 2, H * .86, W * .3, H * .05);
      die(g, W * .3, H * .5, H * .5, 6, -.15); die(g, W * .5, H * .47, H * .5, 6, .08); die(g, W * .7, H * .53, H * .5, 1, .22);
    },
    form: (g, W, H) => { // a profile slip with ticks
      shadow(g, W / 2, H * .9, W * .25, H * .05);
      g.fillStyle = "#fff"; rrect(g, W * .27, H * .12, W * .46, H * .74, 10); g.fill();
      g.strokeStyle = "rgba(0,0,0,.5)"; g.lineWidth = 3; rrect(g, W * .27, H * .12, W * .46, H * .74, 10); g.stroke();
      [0, 1, 2].forEach(i => {
        const y = H * (.3 + i * .2);
        g.fillStyle = "rgba(0,0,0,.9)"; rrect(g, W * .32, y - H * .055, H * .11, H * .11, 3); g.fill();
        g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.moveTo(W * .32 + H * .025, y); g.lineTo(W * .32 + H * .05, y + H * .025); g.lineTo(W * .32 + H * .085, y - H * .03); g.stroke();
        g.fillStyle = "rgba(0,0,0,.45)"; rrect(g, W * .32 + H * .17, y - H * .025, W * (.24 - i * .04), H * .05, 3); g.fill();
      });
    },
    swipe: (g, W, H) => { // a stack of profile cards
      shadow(g, W / 2, H * .9, W * .22, H * .05);
      [[-.08, -.12, .5], [.08, .1, .7]].forEach(([dx, rot, k]) => { g.save(); g.translate(W / 2 + dx * W, H * .5); g.rotate(rot); g.fillStyle = `rgba(0,0,0,${k * .5})`; rrect(g, -W * .14, -H * .38, W * .28, H * .76, 10); g.fill(); g.restore(); });
      g.fillStyle = "#fff"; rrect(g, W * .36, H * .1, W * .28, H * .78, 10); g.fill();
      ball(g, W / 2, H * .42, H * .17, "AS", { noShadow: 1 });
      g.fillStyle = "rgba(0,0,0,.45)"; rrect(g, W * .41, H * .7, W * .18, H * .05, 3); g.fill();
    },
    match: (g, W, H) => { // two balls linked with a tick
      g.strokeStyle = "rgba(0,0,0,.7)"; g.lineWidth = 4; g.setLineDash([6, 7]); g.beginPath(); g.moveTo(W * .34, H * .47); g.lineTo(W * .66, H * .47); g.stroke(); g.setLineDash([]);
      ball(g, W * .3, H * .47, H * .24, "AS"); ball(g, W * .7, H * .47, H * .24, "ML");
      g.fillStyle = "#000"; g.beginPath(); g.arc(W / 2, H * .47, H * .12, 0, 7); g.fill();
      g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2 - H * .05, H * .47); g.lineTo(W / 2 - H * .01, H * .51); g.lineTo(W / 2 + H * .06, H * .43); g.stroke();
    }
  };
  const art = (name, W = 480, H = 150, px = 3) => render(["a", name, W, H, px].join("|"), W, H, px, ART[name]);

  /* uploaded photo -> blue pixel portrait (null if the browser won't let us read it) */
  function photo(src, W = 480, H = 360, px = 3) {
    const key = ["p", src, W, H, px].join("|");
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    return new Promise(res => {
      const img = new Image();
      if (!/^data:/.test(src)) img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          res(render(key, W, H, px, g => {
            const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
            g.filter = "grayscale(1) contrast(1.2)";
            g.drawImage(img, (W - w) / 2, (H - h) / 2.6, w, h);
          }));
        } catch (e) { res(null); }
      };
      img.onerror = () => res(null);
      img.src = src;
    });
  }

  return { orb, group, art, photo };
})();
