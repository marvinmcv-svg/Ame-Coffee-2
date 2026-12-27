// The ring of favourites the hero's circle opens onto. CSS 3D cards on an ellipse,
// a line of light that wraps the front card, and drag / click / dots / arrow keys to turn it.
import { clamp, lerp, smooth } from './film.js';

export function createRing(root, { gsap, reduced }) {
  const cards = [...root.querySelectorAll('[data-card]')];
  const dots = root.querySelector('[data-ring-dots]');
  const title = root.querySelector('[data-ring-title]');
  const note = root.querySelector('[data-ring-note]');
  const stage = root.querySelector('[data-ring-stage]');
  const lines = [...root.querySelectorAll('[data-orbit] path')];
  const N = cards.length, STEP = (Math.PI * 2) / N;
  const mod = (n) => ((n % N) + N) % N;
  const state = { turn: -1, line: 0, land: 0 };   // turn: which card is in front (fractional while moving)
  let active = 0, target = 0, landed = false;

  cards.forEach((card, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', card.dataset.title);
    b.addEventListener('click', () => goTo(i));
    dots.append(b);
  });

  function label() {
    active = mod(target);
    title.textContent = cards[active].dataset.title;
    note.textContent = cards[active].dataset.note;
    [...dots.children].forEach((b, i) => (i === active ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  }

  function layout() {
    const w = stage.clientWidth, cw = cards[0].offsetWidth;
    const rx = Math.max(cw * 1.28, Math.min(w * 0.36, cw * 1.95)), rz = cw * 2.2;
    cards.forEach((card, i) => {
      const a = (i - state.turn) * STEP, th = Math.atan2(Math.sin(a), Math.cos(a)), front = Math.cos(th);
      const vis = smooth(-0.2, 0.25, front);
      card.style.visibility = vis < 0.01 ? 'hidden' : 'visible';
      card.style.opacity = vis.toFixed(3);
      card.style.zIndex = String(Math.round(front * 100) + 100);
      card.style.transform = `translate(-50%,-50%) translate3d(${(rx * Math.sin(th)).toFixed(1)}px,0,${(rz * (front - 1)).toFixed(1)}px) rotateY(${(-th * 24).toFixed(2)}deg)`;
    });
  }

  // the line is three arcs (behind, in front, behind) drawn as one stroke
  const lens = lines.map((p) => p.getTotalLength()), total = lens.reduce((a, b) => a + b, 0);
  function drawLine() {
    let left = state.line * total;
    lines.forEach((p, i) => {
      const on = clamp(left, 0, lens[i]);
      p.style.strokeDasharray = `${on} ${lens[i] + 1}`;
      p.style.visibility = on > 0 ? 'visible' : 'hidden';
      left -= lens[i];
    });
  }

  function goTo(i) {
    let d = mod(i - mod(target));
    if (d > N / 2) d -= N;
    if (d) turn(d);
  }
  function turn(d) {
    target += d;
    if (reduced) { state.turn = target; label(); layout(); return; }
    gsap.to(state, { turn: target, duration: 0.85 + 0.15 * Math.abs(d), ease: 'power3.inOut', overwrite: 'auto', onUpdate: layout });
    gsap.timeline()
      .to([title, note], { opacity: 0, y: -8, duration: 0.22, ease: 'power2.in', overwrite: true })
      .add(label)
      .fromTo([title, note], { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: 0.05, immediateRender: false }, '+=0.12');
    gsap.fromTo(state, { line: 0 }, { line: 1, duration: 1.1, delay: 0.25, ease: 'power2.inOut', onUpdate: drawLine, immediateRender: false });
  }

  /* ---------- input ---------- */
  let downX = null, downCard = null;
  stage.addEventListener('pointerdown', (e) => { downX = e.clientX; downCard = e.target.closest('[data-card]'); });
  addEventListener('pointerup', (e) => {
    if (downX === null) return;
    const dx = e.clientX - downX; downX = null;
    if (Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1);
    else if (downCard) goTo(cards.indexOf(downCard));
  });
  addEventListener('pointercancel', () => { downX = null; });
  // touch: vertical scroll cancels the pointer (touch-action: pan-y), horizontal swipes arrive above
  addEventListener('keydown', (e) => {
    if (!landed || e.target.closest('input,textarea,select,[role="tab"],[contenteditable]')) return;
    const r = root.getBoundingClientRect();
    if (r.bottom < innerHeight * 0.5) return;
    if (e.key === 'ArrowRight') turn(1);
    if (e.key === 'ArrowLeft') turn(-1);
  });

  /* ---------- landing: plays once the circle has opened, rewinds fast when scrolling back ---------- */
  const landing = gsap.timeline({ paused: true });
  landing
    .fromTo(state, { turn: -1 }, { turn: 0, duration: 0.95, ease: 'power3.inOut', onUpdate: layout }, 0)
    .fromTo(state, { line: 0 }, { line: 1, duration: 1.3, ease: 'power2.inOut', onUpdate: drawLine }, 0.1)
    .fromTo(root.querySelectorAll('[data-land]'), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07 }, 0.45);

  label(); layout(); drawLine();
  addEventListener('resize', layout);

  return {
    layout,
    // rise: 0 → 1 while the circle opens
    setRise(v) { stage.style.transform = `translateY(${lerp(38, 0, 1 - (1 - v) ** 3).toFixed(2)}vh)`; },
    setLanded(on) {
      if (on === landed) return;
      landed = on;
      root.classList.toggle('is-landed', on);
      root.inert = !on;
      if (reduced) { landing.progress(1); return; }
      if (on) landing.timeScale(1).play();
      else if (target === 0) landing.timeScale(4).reverse();
    },
  };
}
