// sb-demos.js — the self-playing micro-demos on small-business.html.
// Each function turns one [data-player] figure into a short timeline for
// player.js. The figure's HTML is already the finished picture; reset() rewinds
// it to the first frame and the steps rebuild it. All data shown is made up.
import { createPlayer, countTo, reducedMotion, on, off, players } from './demo/player.js';

const toggleOnly = (list, i, cls = 'is-active') => list.forEach((el, k) => el.classList.toggle(cls, k === i));

/* Hero: a sample day of notifications arriving on the owner's phone. */
function feed(root) {
  const items = [...root.querySelectorAll('.feed-item')];
  const clock = root.querySelector('[data-clock]');
  const steps = items.map((li, k) => [k ? 1200 : 700, () => {
    on(li);
    clock.textContent = li.querySelector('time').dataset.t;
  }]);
  createPlayer(root, {
    steps,
    threshold: 0.2,
    reset() {
      items.forEach(off);
      clock.textContent = '7:00 AM';
    },
  });
}

/* Game shop: a playhead sweeps 6 AM → 10 PM and each scheduled check fires
   as it passes. Tick positions come from the inline --at (percent of the day),
   so the no-JS picture and the animation share one source. */
function day(root) {
  const ticks = [...root.querySelectorAll('.day-track .day-tick')]
    .map((el) => ({ el, at: parseFloat(el.style.getPropertyValue('--at')) }))
    .sort((a, b) => a.at - b.at);
  const week = root.querySelector('.day-tick-week');
  const clock = root.querySelector('[data-clock]');
  const MS = 55; // per 1% of the day: the full sweep takes about 5.5 s
  const hour = (pct) => {
    const h = Math.round(6 + pct * 0.16);
    return h === 12 ? 'Noon' : h < 12 ? `${h} AM` : `${h - 12} PM`;
  };
  const move = (to, from) => {
    root.style.setProperty('--dur', `${Math.round((to - from) * MS)}ms`);
    root.style.setProperty('--p', to);
  };
  const steps = [[400, () => move(ticks[0].at, 0)]];
  let prev = 0;
  ticks.forEach((t, k) => {
    const next = k + 1 < ticks.length ? ticks[k + 1].at : 100;
    steps.push([(t.at - prev) * MS, () => {
      on(t.el);
      clock.textContent = hour(t.at);
      move(next, t.at);
    }]);
    prev = t.at;
  });
  steps.push([(100 - prev) * MS, () => { clock.textContent = hour(100); }], [600, () => on(week)]);
  createPlayer(root, {
    steps,
    reset() {
      ticks.forEach((t) => off(t.el));
      off(week);
      root.style.setProperty('--dur', '0ms');
      root.style.setProperty('--p', 0);
      clock.textContent = hour(0);
    },
  });
}

/* Our card shop: three made-up cards walk the loop; the big swing stops at
   the "wait for a person" step, then one report sums it up. */
function loop(root) {
  const stages = [...root.querySelectorAll('.loop-steps li')];
  const cards = [...root.querySelectorAll('.loop-card')];
  const report = root.querySelector('.loop-report');
  const steps = [];
  for (const card of cards) {
    steps.push(
      [500, () => { toggleOnly(cards, cards.indexOf(card)); toggleOnly(stages, 0); }],
      [420, () => toggleOnly(stages, 1)],
      [420, () => toggleOnly(stages, 2)],
    );
    if (card.classList.contains('loop-card-hold')) steps.push([420, () => toggleOnly(stages, 3)]);
    steps.push([320, () => on(card.querySelector('.loop-result'))]);
  }
  steps.push(
    [600, () => { toggleOnly(cards, -1); toggleOnly(stages, 4); }],
    [420, () => on(report)],
    [1000, () => toggleOnly(stages, -1)],
  );
  createPlayer(root, {
    steps,
    reset() {
      toggleOnly(stages, -1);
      toggleOnly(cards, -1);
      cards.forEach((c) => off(c.querySelector('.loop-result')));
      off(report);
    },
  });
}

/* Contractor: Quote → Sign → Contract as real tabs. It plays through once;
   clicking a tab takes over and shows that step finished. */
function contract(root) {
  const tablist = root.querySelector('[role=tablist]');
  const tabs = [...tablist.querySelectorAll('[role=tab]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const items = [...root.querySelectorAll('.ct-item')];
  const prices = items.map((li) => Number(li.querySelector('.ct-price').textContent.replace(/\D/g, '')));
  const total = root.querySelector('[data-total]');
  const inks = [...root.querySelectorAll('.ct-ink')];
  const sent = [...panels[2].querySelectorAll('.rv')];
  const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
  const select = (i) => tabs.forEach((t, k) => {
    t.setAttribute('aria-selected', String(k === i));
    t.tabIndex = k === i ? 0 : -1;
    panels[k].hidden = k !== i;
  });

  let sum = 0;
  const steps = [[300, () => select(0)]];
  items.forEach((li, k) => steps.push([650, () => {
    on(li);
    countTo(total, sum, sum + prices[k], usd, 450);
    sum += prices[k];
  }]));
  steps.push([1400, () => select(1)], [400, () => on(inks[0])], [1500, () => on(inks[1])], [1700, () => select(2)]);
  sent.forEach((el) => steps.push([450, () => on(el)]));

  tablist.hidden = false;
  const ctl = createPlayer(root, {
    steps,
    reset() {
      sum = 0;
      items.forEach(off);
      inks.forEach(off);
      sent.forEach(off);
      countTo(total, 0, 0, usd, 1); // also cancels a count still running
      select(0);
    },
  });
  if (reducedMotion()) select(0);

  const take = (i) => {
    if (!['ended', 'static'].includes(root.dataset.state)) ctl.finish();
    select(i);
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => take(i)));
  tablist.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (n === undefined || i < 0) return;
    e.preventDefault();
    const to = (n + tabs.length) % tabs.length;
    take(to);
    tabs[to].focus();
  });
}

/* Engineering firm: a query types itself, hits arrive from each channel,
   then the calendar hit is opened to show its details. */
function search(root) {
  const typed = root.querySelector('[data-typed]');
  const text = typed.textContent;
  const hits = [...root.querySelectorAll('.srch-hit')];
  const open = root.querySelector('[data-open]');
  const peek = root.querySelector('.srch-peek');
  const steps = [[500, () => root.classList.add('is-typing')]];
  for (let k = 1; k <= text.length; k += 1) steps.push([k === 1 ? 300 : 70, () => { typed.textContent = text.slice(0, k); }]);
  steps.push([350, () => root.classList.remove('is-typing')]);
  hits.forEach((h) => steps.push([380, () => on(h)]));
  steps.push([900, () => open.classList.add('is-pressed')], [350, () => on(peek)]);
  createPlayer(root, {
    steps,
    reset() {
      typed.textContent = '';
      hits.forEach(off);
      off(peek);
      open.classList.remove('is-pressed');
      root.classList.remove('is-typing');
    },
  });
}

/* Scenes: the timeline lives in the markup. Each [data-beat] element runs at
   its beat number, lowest first; elements sharing a beat cascade 120 ms apart
   in page order. data-wait on a beat's first element is the pause before it
   (ms, default 650). data-do is what happens: nothing → reveal the .rv part ·
   chip → light this step of the .flow rail · add:<class> → add a class (a tap,
   a highlight) · count → count up from data-from (default 0) to the number
   the element already shows. data-do may list several actions ("reveal
   add:is-marked"), and data-beat several beats ("2 6") so a rail step can
   light up again when the story comes back to it. */
function scene(root) {
  const chips = [...root.querySelectorAll('.flow > li')];
  const beats = [...root.querySelectorAll('[data-beat]')]
    .flatMap((el, i) => el.dataset.beat.trim().split(/\s+/).map((at) => ({ el, i, at: Number(at), acts: (el.dataset.do ?? 'reveal').trim().split(/\s+/) })))
    .sort((a, b) => a.at - b.at || a.i - b.i);
  const counter = (el) => {
    const [, pre, num, post] = el.textContent.match(/^(\D*)([\d.,]+)(.*)$/);
    const dp = (num.split('.')[1] ?? '').length;
    const fmt = (n) => pre + n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }) + post;
    return { fmt, from: Number(el.dataset.from ?? 0), to: Number(num.replace(/,/g, '')) };
  };
  const counts = new Map(beats.filter((b) => b.acts.includes('count')).map((b) => [b.el, counter(b.el)]));
  const added = beats.flatMap((b) => b.acts.filter((a) => a.startsWith('add:')).map((a) => [b.el, a.slice(4)]));
  const run = (b) => b.acts.forEach((act) => {
    if (act === 'chip') toggleOnly(chips, chips.indexOf(b.el));
    else if (act.startsWith('add:')) b.el.classList.add(act.slice(4));
    else if (act === 'count') {
      const c = counts.get(b.el);
      countTo(b.el, c.from, c.to, c.fmt, 600);
    } else on(b.el);
  });
  const steps = beats.map((b, k) => [
    k && b.at === beats[k - 1].at ? 120 : Number(b.el.dataset.wait ?? 650),
    () => run(b),
  ]);
  steps.push([1400, () => toggleOnly(chips, -1)]);
  createPlayer(root, {
    steps,
    threshold: 0.25,
    reset() {
      root.querySelectorAll('.rv').forEach(off);
      added.forEach(([el, cls]) => el.classList.remove(cls));
      counts.forEach((c, el) => countTo(el, c.from, c.from, c.fmt, 1));
      toggleOnly(chips, -1);
    },
  });
}

/* WhatsApp: the conversation plays while the diagram lights the step the
   assistant is on. The cake request stops at "Owner approval" until the
   owner's OK arrives. */
function chat(root) {
  const [m1, m2, m3, m4, note, m6] = root.querySelectorAll('.chat .rv');
  const msgs = [m1, m2, m3, m4, note, m6];
  const typing = root.querySelector('.chat-typing');
  const stages = [...root.querySelectorAll('.agent-step')];
  const at = (i, held = false) => {
    toggleOnly(stages, i);
    toggleOnly(stages, held ? i : -1, 'is-held');
  };
  const think = [[450, () => at(1)], [450, () => { at(2); on(typing); }]];
  const steps = [
    [400, () => { on(m1); at(0); }], ...think, [800, () => { off(typing); on(m2); at(4); }],
    [1300, () => { on(m3); at(0); }], ...think, [800, () => { off(typing); on(m4); at(3, true); }],
    [1900, () => { on(note); at(3); }], [500, () => { at(4); on(typing); }], [800, () => { off(typing); on(m6); }],
    [1200, () => at(-1)],
  ];
  createPlayer(root, {
    steps,
    threshold: 0.25,
    reset() {
      msgs.forEach(off);
      off(typing);
      at(-1);
    },
  });
}

/* Review replies: a 5-star review is thanked on its own; a 4-star one waits
   with a suggested reply until the owner approves it; a 2-star one stays held.
   The markup holds the finished state, so the waiting text and the Approve
   label are swapped in by reset() and swapped back by the steps. */
function reviews(root) {
  const [r1, r2, r3] = root.querySelectorAll('.review');
  const part = (r, sel) => r.querySelector(sel);
  const status2 = part(r2, '.review-status');
  const approve = part(r2, '.review-approve');
  const done = { status: status2.textContent, approve: approve.textContent };
  const reveal = (r) => [[0, () => on(r)], [700, () => on(part(r, '.review-reply'))], [350, () => on(part(r, '.review-status'))]];
  const steps = [
    [400, () => {}], ...reveal(r1),
    [1300, () => {}], ...reveal(r2),
    [500, () => on(approve)],
    [1100, () => {
      approve.textContent = done.approve;
      approve.classList.add('is-pressed');
      part(r2, '.review-reply').classList.remove('review-draft');
      status2.textContent = done.status;
      status2.classList.add('review-status-ok');
    }],
    [1300, () => {}], ...reveal(r3),
  ];
  createPlayer(root, {
    steps,
    threshold: 0.3,
    reset() {
      root.querySelectorAll('.rv').forEach(off);
      approve.textContent = 'Approve';
      approve.classList.remove('is-pressed');
      part(r2, '.review-reply').classList.add('review-draft');
      status2.textContent = status2.dataset.wait;
      status2.classList.remove('review-status-ok');
    },
  });
}

/* Menu boards: the latte price is edited once at the register; the TV board
   row flashes to the new price and the e-paper label does its black-white
   refresh. Then the muffin is switched to sold out and the board follows. */
function boards(root) {
  const usd = (n) => `$${n.toFixed(2)}`;
  const [reg, tv] = root.querySelectorAll('.sc-rows');
  const latteReg = reg.querySelector('[data-item=latte]');
  const latteTv = tv.querySelector('[data-item=latte]');
  const muffinTv = tv.querySelector('[data-item=muffin]');
  const toggle = reg.querySelector('.mb-switch');
  const tag = root.querySelector('.mb-tag');
  const price = (el) => el.querySelector('[data-price]');
  const latte = [latteReg, latteTv, tag].map(price);
  const [from, to] = [4.5, Number(latte[0].textContent.slice(1))];
  const steps = [
    [600, () => latteReg.classList.add('is-editing')],
    [450, () => countTo(latte[0], from, to, usd, 500)],
    [800, () => {
      latteReg.classList.remove('is-editing');
      latteTv.classList.add('is-flash');
      latte[1].textContent = usd(to);
    }],
    [450, () => tag.classList.add('is-refresh')],
    [300, () => { latte[2].textContent = usd(to); }],
    [1000, () => toggle.classList.add('is-on')],
    [450, () => {
      muffinTv.classList.add('is-out', 'is-flash');
      on(muffinTv.querySelector('.mb-soldout'));
    }],
  ];
  createPlayer(root, {
    steps,
    reset() {
      latte.forEach((el) => countTo(el, from, from, usd, 1));
      [latteReg, latteTv, muffinTv].forEach((el) => el.classList.remove('is-editing', 'is-flash', 'is-out'));
      tag.classList.remove('is-refresh');
      toggle.classList.remove('is-on');
      root.querySelectorAll('.rv').forEach(off);
    },
  });
}

/* Inbox: each email gets its folder in turn; filed ones dim. The morning
   report then counts up what was sorted. Counts come from the markup. */
function inbox(root) {
  const rows = [...root.querySelectorAll('.ib-row')];
  const counts = [...root.querySelectorAll('[data-count]')];
  const totals = counts.map((c) => rows.filter((r) => r.dataset.bin === c.dataset.count).length);
  const report = root.querySelector('.ib-report');
  const whole = (n) => String(Math.round(n));
  const steps = rows.map((row, k) => [k ? 380 : 500, () => {
    toggleOnly(rows, k, 'is-scan');
    on(row.querySelector('.ib-tag'));
    row.classList.toggle('is-filed', row.dataset.bin !== 'you');
  }]);
  steps.push([600, () => {
    toggleOnly(rows, -1, 'is-scan');
    on(report);
    counts.forEach((c, k) => countTo(c, 0, totals[k], whole, 700));
  }]);
  createPlayer(root, {
    steps,
    threshold: 0.3,
    reset() {
      rows.forEach((r) => r.classList.remove('is-filed', 'is-scan'));
      root.querySelectorAll('.rv').forEach(off);
      counts.forEach((c) => countTo(c, 0, 0, whole, 1));
    },
  });
}

const KINDS = { feed, day, loop, contract, search, scene, chat, reviews, boards, inbox };

/* Chapters: several demos in one card, behind real tabs (arrow keys,
   Home/End). The open chapter's demo plays when it is on screen; when it
   ends, the next chapter opens and plays, until the visitor picks a tab
   themselves. Without JS the tabs stay hidden and every chapter shows,
   one under another. */
function chapters(root) {
  const tablist = root.querySelector('[role=tablist]');
  const tabs = [...tablist.querySelectorAll('[role=tab]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const demoIn = (panel) => players.get(panel.querySelector('[data-player]'));
  let auto = true;
  let timer = null;
  const select = (i, replay = false) => {
    clearTimeout(timer);
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
      if (k !== i) demoIn(panels[k])?.sleep();
      panels[k].hidden = k !== i;
    });
    // On a phone the strip scrolls sideways: bring the open tab into view.
    const tab = tabs[i];
    tablist.scrollTo({ left: tab.offsetLeft - (tablist.clientWidth - tab.clientWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
    const ctl = demoIn(panels[i]);
    if (!ctl) return;
    if (replay && ctl.root.dataset.state !== 'static') ctl.rewind();
    requestAnimationFrame(() => ctl.wake());
  };
  root.addEventListener('player:ended', (e) => {
    const k = panels.findIndex((p) => !p.hidden && p.contains(e.target));
    if (!auto || k < 0 || k === tabs.length - 1) return;
    // Moves on only if that chapter is still finished (not replayed meanwhile).
    timer = setTimeout(() => auto && demoIn(panels[k])?.root.dataset.state === 'ended' && select(k + 1, true), 1800);
  });
  const take = (i) => {
    auto = false;
    select(i);
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => take(i)));
  tablist.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (n === undefined || i < 0) return;
    e.preventDefault();
    const to = (n + tabs.length) % tabs.length;
    take(to);
    tabs[to].focus();
  });
  tablist.hidden = false;
  root.classList.add('is-tabbed');
  select(0);
  /** Back to the first chapter with auto-advance on (the guided tour). */
  root.restart = () => {
    auto = true;
    select(0, true);
  };
}

export function initDemos() {
  document.querySelectorAll('[data-player]').forEach((root) => KINDS[root.dataset.player]?.(root));
  document.querySelectorAll('[data-chapters]').forEach(chapters);
}
