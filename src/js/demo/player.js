// player.js — one controller for every self-playing demo on the site.
//
// Contract with the markup and CSS:
// - The HTML is written in the demo's END state, so no-JS and reduced-motion
//   visitors read the finished picture with nothing hidden.
// - On init (motion allowed) the player calls reset() to rewind to the first
//   frame and sets data-state="ready". Elements with class `.rv` stay hidden
//   while the root is ready/playing/paused until a step adds `.is-on`
//   (components.css). data-state="ended" shows everything again.
// - steps is a list of [waitMs, fn]: wait, then run fn. Timers, not rAF: each
//   step is a discrete change and CSS transitions do the in-between frames.
// - It plays once when at least `threshold` of it is on screen, pauses itself
//   when scrolled away, and resumes on return unless the visitor paused it.
// - The `.play-ctl` button inside the root toggles Pause / Play / Replay.

const ICONS = {
  Pause: '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>',
  Play: '<path d="M8 5l11 7-11 7z"/>',
  Replay: '<path d="M12 5V2L7 6l5 4V7a5 5 0 11-5 5H5a7 7 0 107-7z"/>',
};

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const players = new Map(); // root -> controller, for the guided tour

export function createPlayer(root, { steps, reset = () => {}, threshold = 0.35, autoplay = true }) {
  const button = root.querySelector('.play-ctl');
  const name = root.dataset.name || 'demo';
  let i = 0;
  let timer = null;
  let userPaused = false;

  const setState = (s) => {
    root.dataset.state = s;
    // Lets a wrapper (chapter tabs) move on when this demo finishes.
    if (s === 'ended') root.dispatchEvent(new CustomEvent('player:ended', { bubbles: true }));
    if (!button) return;
    const verb = s === 'playing' ? 'Pause' : s === 'ended' ? 'Replay' : 'Play';
    // Static icon markup only; the visible verb and the demo name go in as text.
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${ICONS[verb]}</svg>`;
    button.append(verb, Object.assign(document.createElement('span'), { className: 'sr-only', textContent: ` ${name}` }));
  };
  const state = () => root.dataset.state;

  // `left` is what remains of the current step's wait after a pause, so a
  // resume picks up mid-beat instead of restarting the step.
  let dueAt = 0;
  let left = null;
  const tick = () => {
    if (i >= steps.length) {
      timer = null;
      setState('ended');
      return;
    }
    const [wait, fn] = steps[i];
    const ms = left ?? wait;
    left = null;
    dueAt = performance.now() + ms;
    timer = setTimeout(() => {
      i += 1;
      fn();
      tick();
    }, ms);
  };
  // CSS transitions and animations already in flight (a playhead gliding, a
  // panel sliding in) freeze and resume with the timeline.
  // The control button's own hover transitions are left alone.
  const motion = () => root.getAnimations({ subtree: true }).filter((a) => !a.effect?.target?.closest?.('.play-ctl'));
  const resumeMotion = () => motion().forEach((a) => a.playState === 'paused' && a.play());

  const ctl = {
    root,
    play() {
      if (state() === 'playing') return;
      if (state() === 'ended') ctl.rewind();
      if (state() === 'paused') resumeMotion();
      userPaused = false;
      setState('playing');
      tick();
    },
    pause(byUser = true) {
      if (state() !== 'playing') return;
      clearTimeout(timer);
      timer = null;
      left = Math.max(0, dueAt - performance.now());
      motion().forEach((a) => a.pause());
      userPaused = byUser;
      setState('paused');
    },
    rewind() {
      clearTimeout(timer);
      timer = null;
      left = null;
      resumeMotion();
      i = 0;
      reset();
      setState('ready');
    },
    replay() {
      ctl.rewind();
      ctl.play();
    },
    /** Jump to the end state without animating (used when a visitor takes over). */
    finish() {
      clearTimeout(timer);
      timer = null;
      left = null;
      resumeMotion();
      while (i < steps.length) steps[i++][1]();
      setState('ended');
    },
  };

  // A demo inside a hidden chapter panel must not start just because its
  // (invisible) box is on screen; the chapter tabs call wake() when it shows.
  let onScreen = false;
  ctl.wake = () => {
    if (!onScreen || root.closest('[hidden]')) return;
    if (state() === 'ready' && autoplay) ctl.play();
    else if (state() === 'paused' && !userPaused) ctl.play();
  };
  ctl.sleep = () => ctl.pause(false);

  players.set(root, ctl);
  if (reducedMotion()) {
    // Markup already shows the end state; no controls, no timers.
    root.dataset.state = 'static';
    return ctl;
  }

  if (button) {
    button.hidden = false;
    // A double tap would start and then instantly pause; ignore a second tap
    // within 400 ms of a start so the demo keeps playing.
    let startedAt = 0;
    button.addEventListener('click', () => {
      if (state() !== 'playing') {
        ctl.play();
        startedAt = performance.now();
      } else if (performance.now() - startedAt > 400) {
        ctl.pause();
      }
    });
  }
  ctl.rewind();

  new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) ctl.wake();
      else ctl.sleep();
    },
    { threshold },
  ).observe(root);

  return ctl;
}

/** Count a number up (or down) in an element over `ms`; format(n) renders it.
    A new count on the same node cancels the one in flight. The count holds
    while its demo is paused, like the CSS motion around it. */
const counting = new WeakMap();
export function countTo(node, from, to, format, ms = 600) {
  cancelAnimationFrame(counting.get(node));
  if (reducedMotion()) {
    node.textContent = format(to);
    return;
  }
  const host = node.closest('[data-state]');
  let t0 = performance.now();
  let last = t0;
  const frame = (now) => {
    if (host?.dataset.state === 'paused') t0 += now - last;
    last = now;
    const p = Math.min(1, (now - t0) / ms);
    node.textContent = format(from + (to - from) * (1 - (1 - p) ** 4));
    if (p < 1) counting.set(node, requestAnimationFrame(frame));
  };
  counting.set(node, requestAnimationFrame(frame));
}

export const on = (el) => el && el.classList.add('is-on');
export const off = (el) => el && el.classList.remove('is-on');
