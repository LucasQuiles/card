// sb-nav.js — sticky section nav with scroll-spy, and the guided tour.
import { players, reducedMotion } from './demo/player.js';

export function initNav() {
  const nav = document.querySelector('.sb-nav');
  if (!nav) return;
  const strip = nav.querySelector('.sb-nav-inner');
  const links = [...nav.querySelectorAll('a')];
  const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
  let current = null;

  const mark = (id) => {
    const link = byId.get(id);
    if (!link || link === current) return;
    current?.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'location');
    current = link;
    // Keep the active link in view on narrow screens (horizontal strip only).
    strip.scrollTo({ left: link.offsetLeft - (strip.clientWidth - link.clientWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  // A section counts as current while it crosses the band 40–45% down the viewport.
  const spy = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && mark(e.target.id)),
    { rootMargin: '-40% 0px -55% 0px' },
  );
  byId.forEach((_, id) => {
    const section = document.getElementById(id);
    if (section) spy.observe(section);
  });

  // Fade whichever edge still has links beyond it (the scrollbar is hidden).
  const edges = () => {
    const max = strip.scrollWidth - strip.clientWidth;
    strip.classList.toggle('more-left', strip.scrollLeft > 1);
    strip.classList.toggle('more-right', strip.scrollLeft < max - 1);
  };
  strip.addEventListener('scroll', edges, { passive: true });
  new ResizeObserver(edges).observe(strip);

  // Hairline under the nav only once it is actually stuck to the top.
  const hero = document.querySelector('.sb-hero');
  new IntersectionObserver(([e]) => nav.classList.toggle('is-stuck', !e.isIntersecting)).observe(hero);
}

const TOUR = [
  ['shop-game', 'Local game and book shop. These checks now run on the shop’s own computer, all day.'],
  ['shop-own', 'Our own card shop. Every listing is checked daily; big price swings wait for a person.'],
  ['contractor', 'Contractor. Quote, two signatures and the signed contract, all on a phone. Click the steps to look closer.'],
  ['firm', 'Engineering firm. One search finds a client’s emails, meetings, chats and files.'],
  ['whatsapp', 'WhatsApp assistant. It answers and books on its own, and asks the owner before anything risky.'],
  ['demos', 'Your turn. Both demos run on made-up data, right in your browser.'],
];

export function initTour() {
  const start = document.querySelector('[data-tour-start]');
  const bar = document.querySelector('.tour');
  if (!start || !bar) return;
  const count = bar.querySelector('[data-tour-count]');
  const text = bar.querySelector('[data-tour-text]');
  const prev = bar.querySelector('[data-tour-prev]');
  const next = bar.querySelector('[data-tour-next]');
  const close = bar.querySelector('[data-tour-close]');
  let i = -1;
  let lit = null;
  let replayTimer = null;

  const show = (k) => {
    i = k;
    const [id, words] = TOUR[k];
    const target = document.getElementById(id);
    lit?.classList.remove('is-tour');
    lit = target;
    target.classList.add('is-tour');
    count.textContent = `${k + 1} of ${TOUR.length}`;
    text.textContent = words;
    prev.disabled = k === 0;
    next.textContent = k === TOUR.length - 1 ? 'Finish' : 'Next';
    const demo = target.querySelector('[data-player]');
    (demo || target).scrollIntoView({ block: demo ? 'center' : 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
    clearTimeout(replayTimer);
    const ctl = players.get(demo);
    if (ctl && !reducedMotion()) replayTimer = setTimeout(() => ctl.replay(), 700);
  };

  const end = () => {
    clearTimeout(replayTimer);
    bar.hidden = true;
    document.body.classList.remove('is-touring');
    lit?.classList.remove('is-tour');
    lit = null;
    start.focus({ preventScroll: true });
  };

  start.hidden = false;
  start.addEventListener('click', () => {
    bar.hidden = false;
    document.body.classList.add('is-touring');
    show(0);
    next.focus({ preventScroll: true });
  });
  next.addEventListener('click', () => (i === TOUR.length - 1 ? end() : show(i + 1)));
  prev.addEventListener('click', () => i > 0 && show(i - 1));
  close.addEventListener('click', end);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !bar.hidden) end();
  });
}
