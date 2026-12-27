// AMÉ hero film: a pre-keyed image sequence scrubbed by scroll.
//
// Film seconds: 0–0.84 the stream falls in (played once on load) · 1.1–2.0 push-in ·
// 2.1–2.4 crema fills the frame · 2.5–2.9 droplet crown · 3.0–3.3 the sphere rises · 3.3–5.16 vortex.
// Frames are WebP with alpha, so page text can sit *behind* the coffee.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export const INTRO_END = 0.84;
const FPS = 25, SRC_W = 1920, SRC_H = 1080, CROP_W = 760;

const range = (a, b, step) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);
const SETS = {
  // full 16:9 frames
  d: { ids: [...range(1, 83, 1), ...range(85, 130, 2)], cropped: false },
  // portrait phones: a 760px-wide window that follows the subject
  m: { ids: [...range(1, 9, 1), ...range(10, 83, 2), ...range(85, 130, 3)], cropped: true },
};
const pan = (id) => smooth(1.1, 2.1, (id - 1) / FPS);           // cup (left of frame) → vortex (centre)
const cropX = (id) => lerp(552, 960, pan(id)) - CROP_W / 2;

export function createFilm(canvas) {
  const g = canvas.getContext('2d');
  const set = innerWidth / innerHeight < 0.62 ? 'm' : 'd';
  const { ids, cropped } = SETS[set];
  const blobs = new Map();      // id → compressed frame
  const bitmaps = new Map();    // id → Promise<ImageBitmap>, small window around the playhead
  let shown = null, wanted = 0, time = 0, centreX = 0.5;

  const nearest = (t) => {
    const f = t * FPS + 1;
    let best = ids[0];
    for (const id of ids) if (Math.abs(id - f) < Math.abs(best - f)) best = id;
    return best;
  };
  const nearestLoaded = (id) => {
    let best = null;
    for (const k of blobs.keys()) if (best === null || Math.abs(k - id) < Math.abs(best - id)) best = k;
    return best;
  };

  /* ---------- loading ---------- */
  const load = async (id) => {
    if (blobs.has(id)) return;
    try {
      const r = await fetch(`/film/${set}/${String(id).padStart(3, '0')}.webp`);
      if (!r.ok) return;
      blobs.set(id, await r.blob());
      if (Math.abs(id - wanted) <= Math.abs((shown?.id ?? 1e6) - wanted)) draw();
    } catch { /* offline: the nearest loaded frame stands in */ }
  };
  const loadAll = async (list) => {
    const queue = [...list];
    await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await load(queue.shift()); }));
  };
  const introIds = ids.filter((id) => id <= INTRO_END * FPS + 2);
  const introReady = loadAll(introIds);
  // the rest arrives coarse-to-fine, so fast scrolling always has something close by
  function loadRest() {
    const rest = ids.filter((id) => !introIds.includes(id));
    return introReady.then(() => loadAll([8, 4, 2, 1].flatMap((n) => rest.filter((_, i) => i % n === 0))));
  }

  /* ---------- drawing ---------- */
  function bitmap(id) {
    if (!bitmaps.has(id)) {
      bitmaps.set(id, createImageBitmap(blobs.get(id)));
      if (bitmaps.size > 14) {
        const [old, p] = bitmaps.entries().next().value;
        bitmaps.delete(old);
        p.then((b) => { if (shown?.bmp !== b) b.close(); }, () => {});
      }
    }
    return bitmaps.get(id);
  }

  function paint() {
    if (!shown) return;
    const W = canvas.width, H = canvas.height, { id, bmp } = shown;
    const portrait = W < H, k = pan(id);
    // portrait starts a little smaller so the whole cup fits, then pushes in to full bleed
    const s = Math.max(W / SRC_W, H / SRC_H) * (portrait ? lerp(0.72, 1, k) : 1);
    const fw = SRC_W * s, fh = SRC_H * s;
    const focus = lerp(0.345, 0.5, k), at = lerp(portrait ? 0.62 : 0.345, 0.5, k);
    // landscape opens nudged to the left, leaving clear space for the headline
    const nudge = portrait ? 0 : W * 0.075 * (1 - smooth(0.88, 1.2, (id - 1) / FPS));
    const x = clamp(W * at - fw * focus, W - fw, 0) - nudge;
    const y = portrait ? H - fh : (H - fh) / 2;
    centreX = (x + fw / 2) / W;
    const dx = cropped ? x + cropX(id) * s : x, dw = cropped ? CROP_W * s : fw;
    g.clearRect(0, 0, W, H);
    g.drawImage(bmp, dx, y, dw, fh);
    // where the frame starts below the top edge, continue the falling stream upward (mirrored, so it joins cleanly)
    if (y > 1) {
      g.save();
      g.translate(0, y + 0.5);
      g.scale(1, -1);
      g.drawImage(bmp, 0, 0, bmp.width, (bmp.height * y) / fh, dx, 0, dw, y + 1);
      g.restore();
    }
  }

  async function draw() {
    wanted = nearest(time);
    const id = blobs.has(wanted) ? wanted : nearestLoaded(wanted);
    if (id === null || id === shown?.id) return;
    try {
      const bmp = await bitmap(id);
      // a newer request may have overtaken this one while decoding
      if (shown && Math.abs(shown.id - wanted) < Math.abs(id - wanted)) return;
      const prev = shown;
      shown = { id, bmp };
      paint();
      if (prev && !bitmaps.has(prev.id)) prev.bmp.close();
    } catch { bitmaps.delete(id); }
  }

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, cropped ? 2 : 1.5);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    paint();
  }
  resize();

  return {
    introReady, loadRest, resize,
    seek(t) { time = t; draw(); },
    get centreX() { return centreX; },
  };
}

/* ---------- ribbons: flat bars set like spokes around the vortex, flying past the lens ----------
   Same idea as a camera at the origin looking down -z: each bar runs from an inner end (far) to an
   outer end (near), and turns to face the viewer. Plain DOM + matrix3d, so the type stays crisp. */
export function createRibbons(root) {
  const bars = [...root.querySelectorAll('[data-ribbon]')].map((el) => {
    const [a, rf, rn, dn, w] = el.dataset.ribbon.split(',').map(Number);
    const len = Math.hypot(rn - rf, dn);
    el.style.width = `${len}px`;
    el.style.height = `${w}px`;
    el.style.fontSize = `${w * 0.5}px`;
    return { el, a: (a * Math.PI) / 180, rf, rn, dn, w, len };
  });
  // shrink type that would run past the ends of its bar
  const fit = () => bars.forEach(({ el, w, len }) => {
    const span = el.firstElementChild;
    if (!span) return;
    el.style.fontSize = `${w * 0.5}px`;
    if (span.offsetWidth > len * 0.88) el.style.fontSize = `${(w * 0.5 * len * 0.88) / span.offsetWidth}px`;
  });
  fit();
  document.fonts?.ready.then(fit);
  const norm = (v) => { const m = Math.hypot(...v) || 1; return v.map((n) => n / m); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // t: 0 → 1 flight; centreX: where the vortex is, as a share of the width
  return function render(t, centreX) {
    const on = t > 0 && t < 1;
    root.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    const W = root.clientWidth, H = root.clientHeight, narrow = W < H;
    const f = H / 2 / Math.tan(((narrow ? 50 : 34) * Math.PI) / 360);   // CSS perspective = focal length
    root.style.opacity = String(smooth(0, 0.12, t) * (1 - smooth(0.86, 1, t)));
    root.style.perspective = `${f}px`;
    root.style.perspectiveOrigin = `${centreX * 100}% 50%`;
    const Z = t < 0.35 ? lerp(2600, 1150, 1 - (1 - t / 0.35) ** 3) : t < 0.8 ? lerp(1150, 700, (t - 0.35) / 0.45) : lerp(700, 440, (t - 0.8) / 0.2);
    const squeeze = narrow ? 0.62 : 1;
    bars.forEach((b) => {
      const a = b.a + (t - 0.4) * 0.3, cx = Math.cos(a) * squeeze, cy = -Math.sin(a);   // CSS y points down
      const A = [cx * b.rf, cy * b.rf, -Z], B = [cx * b.rn, cy * b.rn, -Z - b.dn];
      const flip = B[0] / -B[2] < A[0] / -A[2];                       // keep text left-to-right
      const [L, R] = flip ? [B, A] : [A, B];
      const X = norm([R[0] - L[0], R[1] - L[1], R[2] - L[2]]);
      const N = norm([-(L[0] + R[0]) / 2, -(L[1] + R[1]) / 2, -(L[2] + R[2]) / 2]);
      const Y = norm(cross(N, X)), Zv = cross(X, Y), k = Math.hypot(R[0] - L[0], R[1] - L[1], R[2] - L[2]) / b.len;
      // element is anchored at the vortex point with its left-middle as origin; world camera sits at z = f
      const o = [L[0] - (Y[0] * b.w) / 2, L[1] - (Y[1] * b.w) / 2, L[2] - (Y[2] * b.w) / 2 + f];
      b.el.style.left = `${centreX * 100}%`;
      b.el.style.transform = `matrix3d(${[X.map((n) => n * k), 0, Y, 0, Zv, 0, o, 1].flat().map((n) => n.toFixed(5)).join(',')})`;
    });
  };
}
