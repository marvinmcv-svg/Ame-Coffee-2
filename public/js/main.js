import { createFilm, createRibbons, clamp, lerp, smooth, INTRO_END } from './film.js';
import { createRing } from './ring.js';
import { runSplash } from './splash.js';

const { gsap, ScrollTrigger, Lenis } = window;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');
document.querySelector('[data-year]').textContent = new Date().getFullYear();

/* ---------- Smooth scroll (Lenis driven by GSAP's ticker so they never fight) ---------- */
gsap.registerPlugin(ScrollTrigger);
let lenis = null;
// Touch devices keep native scrolling (smoother and cheaper than JS smoothing).
const touch = window.matchMedia('(pointer: coarse)').matches;
ScrollTrigger.config({ ignoreMobileResize: true });
if (!reduced && !touch && Lenis) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const el = id.length > 1 && document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    closeMenu();
    lenis ? lenis.scrollTo(el, { offset: -60, duration: 1.4 }) : el.scrollIntoView({ behavior: 'smooth' });
  });
});

/* ---------- Nav ---------- */
const nav = document.querySelector('[data-nav]');
const toggle = document.querySelector('[data-nav-toggle]');
const mobileMenu = document.querySelector('[data-mobile-menu]');
function closeMenu() { mobileMenu.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
toggle.addEventListener('click', () => {
  const open = !mobileMenu.classList.contains('is-open');
  mobileMenu.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
});
const heroEl = document.querySelector('[data-hero]');
let lastY = 0;
ScrollTrigger.create({
  start: 0, end: 'max',
  onUpdate: (self) => {
    const y = self.scroll();
    const overHero = heroEl.getBoundingClientRect().bottom > 70;   // the film handles the nav while it is on screen
    nav.classList.toggle('is-light', overHero);
    document.documentElement.classList.toggle('over-hero', overHero);
    nav.classList.toggle('is-scrolled', !overHero);
    nav.classList.toggle('is-hidden', !overHero && y > lastY && !mobileMenu.classList.contains('is-open'));
    lastY = y;
  },
});

/* ---------- Hero film ----------
   Scroll through the tall .hero track, in screens: FILM (pour → vortex), DIVE (under the
   surface, then a circle opens onto the ring), HOLD (time to play with the ring). */
const FILM = 3.9, DIVE = 1.1, HOLD = 0.6;
const $ = (s) => heroEl.querySelector(s), $$ = (s) => [...heroEl.querySelectorAll(s)];
const film = createFilm($('[data-hero-canvas]'));
const ribbons = createRibbons($('[data-ribbons]'));
const ringEl = $('[data-ring]');
const ring = createRing(ringEl, { gsap, reduced });
const introEl = $('[data-hero-intro]'), scrollHint = $('.hero__scroll'), shade = $('[data-shade]'), filmCanvas = $('[data-hero-canvas]');
const barEls = $$('[data-bar]');
const timed = (sel) => $$(sel).map((el) => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
const chapters = timed('[data-chapter]'), words = timed('[data-word]');

// film progress → film seconds
const KNOTS = [[0, INTRO_END], [0.12, 1.1], [0.4, 2.1], [0.54, 2.6], [0.64, 2.95], [0.74, 3.3], [1, 5.16]];
const intro = { t: 0 };
function filmTime(p) {
  if (p <= 0) return intro.t;
  for (let i = 1; i < KNOTS.length; i++) {
    const [a, fa] = KNOTS[i - 1], [b, fb] = KNOTS[i];
    if (p <= b) return lerp(fa, fb, (p - a) / (b - a));
  }
  return KNOTS[KNOTS.length - 1][1];
}
// circle radius while it opens, as a share of the half-diagonal (a small pause before it takes over)
const IRIS = [[0.3, 0], [0.38, 0.13], [0.5, 0.19], [0.64, 0.34], [0.8, 0.58], [1, 1.04]];
function irisAt(q) {
  for (let i = 1; i < IRIS.length; i++) if (q <= IRIS[i][0]) return lerp(IRIS[i - 1][1], IRIS[i][1], clamp((q - IRIS[i - 1][0]) / (IRIS[i][0] - IRIS[i - 1][0])));
  return 1.04;
}

function renderHero(u) {   // u: screens scrolled into the hero
  const p = clamp(u / FILM), q = clamp((u - FILM) / DIVE), pq = u / FILM;
  film.seek(filmTime(p));

  const out = smooth(0.02, 0.1, p);
  introEl.style.opacity = String(1 - out);
  introEl.style.transform = `translateY(${-out * 40}px)`;
  introEl.style.visibility = out > 0.99 ? 'hidden' : 'visible';
  scrollHint.style.opacity = String(1 - smooth(0, 0.04, p));

  const bars = smooth(0.05, 0.12, p) * (1 - smooth(0.1, 0.35, q));
  barEls.forEach((el, i) => { el.style.transform = `translateY(${(i ? 1 : -1) * (1 - bars) * 101}%)`; });
  chapters.forEach(({ el, from, to }) => {
    const v = smooth(from, from + 0.03, pq) * (1 - smooth(to - 0.03, to, pq));
    el.style.opacity = v.toFixed(3);
    el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
    el.style.transform = `translateY(${((1 - v) * 14).toFixed(1)}px)`;
  });
  words.forEach(({ el, from, to }) => {
    const v = smooth(from, from + 0.06, p) * (1 - smooth(to - 0.05, to, p));
    el.style.opacity = v.toFixed(3);
    el.style.transform = `translateX(-50%) scale(${lerp(0.94, 1.06, clamp((p - from) / (to - from))).toFixed(4)})`;
  });
  ribbons((pq - 0.8) / 0.3, film.centreX);

  const dive = smooth(0, 0.35, q);
  filmCanvas.style.transform = dive ? `scale(${1 + 0.22 * dive})` : '';
  shade.style.opacity = (0.5 * dive).toFixed(3);

  const open = q >= 1;
  ringEl.style.visibility = q > 0.3 ? 'visible' : 'hidden';
  ringEl.style.clipPath = open ? 'none' : `circle(${(irisAt(q) * Math.hypot(ringEl.clientWidth, ringEl.clientHeight) / 2).toFixed(1)}px at 50% 50%)`;
  ring.setRise(clamp((q - 0.3) / 0.35));
  ring.setLanded(open);

  nav.classList.toggle('is-away', p > 0.05 && !open);
  document.documentElement.classList.toggle('film-playing', p > 0.05 && !open);
}

let playIntro;
if (reduced) {
  // no scrubbing: a still of the cup, then the ring as a normal section
  heroEl.classList.add('hero--static');
  film.introReady.then(() => { film.resize(); film.seek(INTRO_END); });
  ring.layout();
  ring.setLanded(true);
  playIntro = () => {};
} else {
  document.documentElement.classList.add('over-hero');
  heroEl.style.setProperty('--track', String(FILM + DIVE + HOLD));
  // ease towards the scroll position, so touch scrolling and wheel steps stay fluid
  let target = 0, current = 0, running = false;
  const step = (time, delta) => {
    current += (target - current) * (1 - Math.exp(-delta / (lenis ? 45 : 80)));
    if (Math.abs(target - current) < 0.0004) { current = target; gsap.ticker.remove(step); running = false; }
    renderHero(current);
  };
  const follow = (s) => {
    target = s.progress * (FILM + DIVE + HOLD);
    if (!running) { running = true; gsap.ticker.add(step); }
  };
  ScrollTrigger.create({ trigger: heroEl, start: 'top top', end: 'bottom bottom', onUpdate: follow, onRefresh: follow });
  addEventListener('resize', () => { film.resize(); renderHero(current); });
  renderHero(0);
  film.loadRest();
  // the stream falls into the cup once the page opens
  playIntro = () => gsap.to(intro, { t: INTRO_END, duration: 1.1, ease: 'none', onUpdate: () => { if (current <= 0) film.seek(intro.t); } });
}

/* ---------- Opening ---------- */
const splash = document.querySelector('[data-splash]');
function enter() {
  document.body.classList.remove('is-loading');
  playIntro();
  if (reduced) return;
  gsap.timeline({ delay: 0.15 })
    .from('.hero__title .line > span', { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.09 })
    .to('.hero [data-reveal]', { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 }, '-=0.9')
    .from('.nav > *', { autoAlpha: 0, duration: 0.8, ease: 'power2.out', stagger: 0.06, clearProps: 'all' }, '<');
}
const fontsReady = document.fonts ? document.fonts.load('500 40px Montserrat').catch(() => {}) : Promise.resolve();
const ready = Promise.race([Promise.all([film.introReady, fontsReady]), new Promise((r) => setTimeout(r, 4000))]);
if (reduced || scrollY > 20 || location.hash.length > 1) {
  splash.remove();
  enter();
} else {
  lenis?.stop();
  document.documentElement.classList.add('is-opening');
  runSplash(splash, {
    ready,
    onOpen: enter,
    onDone() {
      splash.remove();
      document.documentElement.classList.remove('is-opening');
      lenis?.start();
    },
  });
}

/* ---------- Split headings into words ---------- */
document.querySelectorAll('[data-split]').forEach((el) => {
  el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="word"><span>${w}</span></span>`).join(' ');
  gsap.from(el.querySelectorAll('.word > span'), {
    yPercent: 105, duration: 1.1, ease: 'expo.out', stagger: 0.035,
    scrollTrigger: { trigger: el, start: 'top 85%' },
  });
});

/* ---------- Generic reveals ---------- */
gsap.utils.toArray('[data-reveal]').forEach((el) => {
  if (el.closest('.hero')) return;
  gsap.to(el, { opacity: 1, y: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
});

/* ---------- Parallax ---------- */
if (!reduced) {
  gsap.utils.toArray('[data-parallax]').forEach((el) => {
    const amt = parseFloat(el.dataset.parallax);
    const target = el.tagName === 'IMG' ? el : el.querySelector('img');
    gsap.fromTo(target, { yPercent: -amt }, { yPercent: amt, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // gallery strip drifts sideways with scroll
  gsap.fromTo('[data-strip]', { x: 0 }, {
    x: () => -(document.querySelector('[data-strip]').scrollWidth - window.innerWidth) * 0.6,
    ease: 'none',
    scrollTrigger: { trigger: '.strip', start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
  });
}

/* ---------- Counters ---------- */
document.querySelectorAll('[data-count]').forEach((el) => {
  const o = { v: 0 }, end = +el.dataset.count;
  gsap.to(o, {
    v: end, duration: 1.8, ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 90%' },
    onUpdate: () => { el.textContent = Math.round(o.v); },
  });
});

/* ---------- Menu tabs ---------- */
const tabs = document.querySelectorAll('[data-tab]');
tabs.forEach((tab) => {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', (e) => {
    const list = [...tabs], i = list.indexOf(tab);
    if (e.key === 'ArrowRight') { list[(i + 1) % list.length].focus(); select(list[(i + 1) % list.length]); }
    if (e.key === 'ArrowLeft') { list[(i - 1 + list.length) % list.length].focus(); select(list[(i - 1 + list.length) % list.length]); }
  });
});
function select(tab) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(t.getAttribute('aria-controls'));
    panel.hidden = !on;
    panel.classList.toggle('is-active', on);
    if (on && !reduced) {
      gsap.fromTo(panel.querySelector('.panel__img'), { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1, ease: 'expo.out' });
      gsap.fromTo(panel.querySelectorAll('.items li'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.05 });
    }
  });
  ScrollTrigger.refresh();
}

/* ---------- Reels: pinned horizontal scroll on desktop ---------- */
const mm = gsap.matchMedia();
mm.add('(min-width: 961px)', () => {
  const track = document.querySelector('[data-reels-track]');
  const pin = document.querySelector('.reels__pin');
  const distance = () => Math.max(0, track.scrollWidth + track.getBoundingClientRect().left - window.innerWidth);
  gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: { trigger: pin, start: 'top top', end: () => '+=' + distance(), pin: true, scrub: 0.6, invalidateOnRefresh: true },
  });
});

/* ---------- Videos: load + play only when on screen ---------- */
const vio = new IntersectionObserver((entries) => {
  entries.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting) {
      if (!v.src) { v.src = v.dataset.src; }
      v.play().catch(() => {});
    } else if (!v.paused) v.pause();
  });
}, { rootMargin: '0px 200px', threshold: 0.15 });
document.querySelectorAll('.reel video').forEach((v) => vio.observe(v));

window.addEventListener('load', () => ScrollTrigger.refresh());
