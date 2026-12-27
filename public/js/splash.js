// Opening: an amber coffee drop holds the AMÉ mark, a stream spirals in around it,
// tightens into a ring and bursts open onto the page. 2D canvas, about 2 s.
import { clamp, lerp, smooth } from './film.js';

const seg = (t, a, b) => clamp((t - a) / (b - a));
const HOLD = 0.42;   // the drop waits here, breathing, until the film's first frames are in

export function runSplash(cv, { ready, onOpen, onDone }) {
  const g = cv.getContext('2d');
  const PHI0 = -Math.PI / 2 - 0.7, UEND = Math.PI * 3.05 + 0.4, U0 = -1.2;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tailDrops = Array.from({ length: 12 }, () => ({ u: rnd() * 1.4, v: 0.3 + rnd() * 0.7, s: 0.05 + rnd() * 0.08, j: rnd() - 0.5 }));
  const ringDrops = Array.from({ length: 34 }, () => ({ a: rnd() * Math.PI * 2, v: 0.25 + rnd() * 0.6, s: 0.06 + rnd() * 0.12, d: rnd() * 0.25 }));
  // ring radius while it bursts, as a share of the half-diagonal
  const RK = [[1.16, 0.157], [1.24, 0.383], [1.32, 0.436], [1.4, 0.523], [1.48, 0.575], [1.56, 0.784], [1.64, 0.871], [1.8, 1.08], [2.05, 1.4]];
  const ringR = (t) => { for (let i = 1; i < RK.length; i++) if (t <= RK[i][0]) return lerp(RK[i - 1][1], RK[i][1], seg(t, RK[i - 1][0], RK[i][0])); return 1.4; };
  const spR = (u, Rd) => Rd * (1.45 + 3.4 * Math.exp(-u / 1.5));
  const spW = (u, Rd) => Rd * (0.16 + 0.4 * smooth(Math.PI * 0.8 + 0.4, Math.PI * 2.4 + 0.4, u));

  // glossy liquid along points [x, y, width, nx, ny]
  function liquid(L, closed) {
    if (L.length < 2) return;
    if (!closed) {
      const T = (i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1; return [-dy / m, dx / m]; };
      const e = L.length - 1, te = T(e), sg = te[0] * L[e][3] + te[1] * L[e][4] < 0 ? -1 : 1;
      L = L.map((p, i) => { const n = T(i); return [p[0], p[1], p[2], n[0] * sg, n[1] * sg]; });
    }
    const band = (scale, shift, col) => {
      const side = (sign) => L.map(([x, y, w, nx, ny]) => { const o = (sign * w * scale) / 2 + shift * w; return [x + nx * o, y + ny * o]; });
      const outer = side(1), inner = side(-1).reverse();
      g.beginPath();
      outer.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      if (closed) g.closePath();
      inner.forEach(([x, y], i) => (i || !closed ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = col;
      g.fill(closed ? 'evenodd' : 'nonzero');
    };
    band(1, 0, '#7a4420'); band(0.86, -0.03, '#c17a3c'); band(0.5, -0.1, '#e0a262'); band(0.14, -0.24, 'rgba(255,236,206,.92)');
  }
  function blob(x, y, s, a) {
    g.fillStyle = '#c17a3c'; g.beginPath(); g.ellipse(x, y, s * 1.35, s, a, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,236,206,.85)'; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.32, s * 0.28, 0, 7); g.fill();
  }
  function mark(cx, cy, Rd, alpha) {
    const w = Rd * 1.12, h = w * 0.36;
    g.globalAlpha = alpha; g.strokeStyle = g.fillStyle = '#fff6ea';
    g.lineWidth = Math.max(1, Rd * 0.026);
    g.strokeRect(cx - w / 2, cy - h / 2, w, h);
    g.font = `500 ${Rd * 0.25}px Montserrat, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    [['A', -0.31], ['M', 0], ['É', 0.31]].forEach(([c, o]) => g.fillText(c, cx + o * Rd, cy + Rd * 0.012));
    g.globalAlpha = 1;
  }

  let t = 0, last = null, go = false, opened = false;
  ready.then(() => { go = true; });

  function tick(now) {
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    t = go || t + dt < HOLD ? t + dt : HOLD;
    const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    cv.style.background = 'none';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, diag = Math.hypot(W, H) / 2, min = Math.min(W, H);
    const Rd = clamp(W * 0.06, min * 0.115, min * 0.14);
    const R = t < 1.16 ? 1.5 * Rd : Math.max(1.5 * Rd, ringR(t) * diag);
    const ringW = t < 1.16 ? 0 : lerp(0.5 * Rd, diag * lerp(0.12, 0.19, seg(t, 1.24, 1.9)), seg(t, 1.16, 1.24));
    const S = R / (1.5 * Rd);

    // dark room: full until the burst, then only outside the ring
    const bg = 1 - smooth(1.22, 1.55, t);
    if (bg > 0) {
      g.globalAlpha = bg; g.fillStyle = '#1e1713'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      if (t >= 1.16) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(cx, cy, Math.max(0, R - ringW * 0.3), 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }
    }
    // the drop
    const drop = smooth(0, 0.3, t) * (1 - smooth(1.16, 1.26, t));
    if (drop > 0) {
      const r = Rd * (lerp(0.86, 1, smooth(0, 0.3, t)) + 0.015 * Math.sin(now / 420));
      g.globalAlpha = drop;
      const sh = g.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.08, cx, cy, r);
      sh.addColorStop(0, '#e9ad68'); sh.addColorStop(0.55, '#b9702f'); sh.addColorStop(0.9, '#7d431b'); sh.addColorStop(1, '#a8652f');
      g.fillStyle = sh; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,226,180,.75)'; g.lineWidth = Math.max(1, r * 0.035); g.lineCap = 'round';
      g.beginPath(); g.arc(cx, cy, r * 0.9, Math.PI * 1.05, Math.PI * 1.45); g.stroke();
      mark(cx, cy, r, drop);
    }
    // the stream, falling in from the top edge and winding inward
    const head = t < HOLD ? U0 : t < 0.52 ? lerp(U0, 0, seg(t, HOLD, 0.52)) : UEND * seg(t, 0.52, 1.18) ** 1.1;
    const tail = lerp(U0, Math.PI * 1.1 + 0.4, smooth(0.95, 1.35, t));
    const spA = 1 - smooth(1.24, 1.5, t);
    if (head > U0 + 0.01 && spA > 0) {
      g.globalAlpha = spA;
      const L = [], n = Math.max(10, Math.ceil((head - tail) / 0.04)), thick = 1 + 0.55 * seg(t, 1, 1.2);
      for (let i = 0; i <= n; i++) {
        const u = tail + ((head - tail) * i) / n, phi = PHI0 - u, r = spR(u, Rd) * S;
        const taper = (tail > U0 + 0.01 ? smooth(0, 0.5, u - tail) : 1) * (0.75 + 0.25 * smooth(0, 0.25, head - u));
        L.push([cx + Math.cos(phi) * r, cy + Math.sin(phi) * r, spW(u, Rd) * thick * S ** 0.55 * Math.max(0.35, taper), Math.cos(phi), Math.sin(phi)]);
      }
      liquid(L, false);
      const hp = L[L.length - 1]; blob(hp[0], hp[1], hp[2] * 0.42, 0);
      g.globalAlpha = 1;
    }
    const tk = seg(t, 0.95, 1.5);
    if (tk > 0 && tk < 1) tailDrops.forEach((d) => {
      const phi = PHI0 - d.u + d.j * 0.3, r = spR(d.u, Rd) + Rd * d.v * 2.5 * tk;
      blob(cx + Math.cos(phi) * r, cy + Math.sin(phi) * r + Rd * 1.6 * tk * tk, Rd * d.s * (1 - tk * 0.6), phi);
    });
    // the ring bursts outward
    if (t >= 1.12) {
      g.globalAlpha = seg(t, 1.12, 1.16);
      const L = [];
      for (let i = 0; i <= 140; i++) {
        const phi = (i / 140) * Math.PI * 2, wob = 1 + 0.05 * Math.sin(phi * 3 + t * 5) + 0.025 * Math.sin(phi * 5 - t * 3.2);
        L.push([cx + Math.cos(phi) * R * wob, cy + Math.sin(phi) * R * wob, Math.max(0.5 * Rd, ringW) * (1 + 0.22 * Math.sin(phi * 2 + 1.3 + t * 2)), Math.cos(phi), Math.sin(phi)]);
      }
      liquid(L, true);
      g.globalAlpha = 1;
      ringDrops.forEach((d) => {
        const k = clamp((t - 1.2 - d.d * 0.5) / 0.7);
        if (k <= 0 || k >= 1) return;
        const r = R + ringW * 0.5 + diag * d.v * k * 0.6;
        blob(cx + Math.cos(d.a) * r, cy + Math.sin(d.a) * r, Rd * d.s * (1 - k * 0.5) * S ** 0.3, d.a);
      });
    }
    if (!opened && t > 1.16) { opened = true; onOpen(); }
    if (t < 2.05) requestAnimationFrame(tick); else onDone();
  }
  requestAnimationFrame(tick);
}
