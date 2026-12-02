// forms-demo.entry.js — four fictional digital forms, fully client-side.
// No fetch, no storage, no email: each form only builds a PDF in memory and
// hands it to the browser as a download. All businesses, people and prices
// below are invented for the demo.
import { createSignaturePad } from './demo/sig-pad.js';
import { createPdf, downloadPdf, money } from './demo/pdf-doc.js';
import { countTo, reducedMotion } from './demo/player.js';

/* ── Fictional data ─────────────────────────────────────────────────── */
const QUOTE_ITEMS = [
  { id: 'q1', desc: 'Remove existing kitchen cabinets and haul away', price: 900, on: true },
  { id: 'q2', desc: 'Install new owner-supplied cabinets; level, secure and adjust doors', price: 3200, on: true },
  { id: 'q3', desc: 'Patch, prime and paint kitchen walls', price: 1100, on: true },
  { id: 'q4', desc: 'Install tile backsplash (owner-supplied tile)', price: 1400 },
  { id: 'q5', desc: 'Replace kitchen faucet (owner-supplied)', price: 300 },
  { id: 'q6', desc: 'Hang new light fixture at the existing ceiling box', price: 250 },
];
const BOOKING_SERVICES = [
  { id: 'b1', desc: 'Haircut', price: 45, on: true },
  { id: 'b2', desc: 'Color', price: 95 },
  { id: 'b3', desc: 'Blow-dry and style', price: 40 },
];
const BOOKING_ADDONS = [
  { id: 'b4', desc: 'Deep conditioning', price: 15 },
  { id: 'b5', desc: 'Scalp treatment', price: 20 },
];
const PREORDER_ITEMS = [
  { id: 'p1', desc: 'Sourdough loaf', price: 8 },
  { id: 'p2', desc: 'Dozen bagels', price: 15, qty: 1 },
  { id: 'p3', desc: 'Apple pie', price: 22 },
  { id: 'p4', desc: 'Cookie box (12)', price: 18, qty: 1 },
  { id: 'p5', desc: 'Cinnamon rolls (6)', price: 14 },
];
const CHECKLIST_ITEMS = [
  { id: 'c1', label: 'Smoke and CO detectors tested', value: 'Pass' },
  { id: 'c2', label: 'No leaks under sinks or at faucets', value: 'Needs work' },
  { id: 'c3', label: 'Furnace filter replaced', value: 'Pass' },
  { id: 'c4', label: 'Water heater area clear', value: 'Pass' },
  { id: 'c5', label: 'Exterior doors lock properly', value: 'Pass' },
  { id: 'c6', label: 'Work area cleaned up', value: '' },
];
const RESULTS = ['Pass', 'Needs work', 'N/A'];

/* ── Helpers ────────────────────────────────────────────────────────── */
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const niceDate = (iso) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '-';
const ref = (prefix) => `${prefix}-${String(crypto.getRandomValues(new Uint16Array(1))[0] % 10000).padStart(4, '0')}`;

function renderChoices(container, items, type, name) {
  for (const it of items) {
    const input = el('input', { type, name, value: it.id, checked: !!it.on });
    if (type === 'radio') input.required = true;
    container.append(
      el('label', { className: 'demo-item' }, input, el('span', { className: 'demo-item-desc', textContent: it.desc }), el('span', { className: 'demo-item-price', textContent: money(it.price) })),
    );
  }
}

function renderQty(container, items) {
  for (const it of items) {
    const input = el('input', { type: 'number', name: it.id, min: 0, max: 20, step: 1, value: it.qty || 0, inputMode: 'numeric' });
    container.append(
      el('label', { className: 'demo-qty' }, el('span', { className: 'demo-item-desc', textContent: it.desc }), el('span', { className: 'demo-item-price', textContent: `${money(it.price)} each` }), input),
    );
  }
}

function renderChecklist(container, items) {
  for (const it of items) {
    const group = el('fieldset', { className: 'demo-check-row' }, el('legend', { textContent: it.label }));
    const opts = el('div', { className: 'demo-segment' });
    RESULTS.forEach((r, i) => {
      const input = el('input', { type: 'radio', name: it.id, value: r, checked: it.value === r, required: i === 0 });
      opts.append(el('label', {}, input, el('span', { textContent: r })));
    });
    group.append(opts);
    container.append(group);
  }
}

// Totals count to their new value. The <output> keeps the exact figure for
// screen readers (announced once); a visual twin beside it does the counting,
// hidden from assistive tech so a count never reads out frame by frame.
const twins = new WeakMap();
function show(output, n, fmt = money) {
  output.value = fmt(n);
  let twin = twins.get(output);
  if (!twin) {
    const node = el('span', { className: 'demo-count', textContent: fmt(n) });
    node.setAttribute('aria-hidden', 'true');
    output.classList.add('sr-only');
    output.before(node);
    twins.set(output, (twin = { node, n }));
  }
  if (twin.n !== n) countTo(twin.node, twin.n, n, fmt, 450);
  twin.n = n;
}
const whole = (n) => String(Math.round(n));

// generate(download) validates, builds the PDF in memory and, when asked,
// hands it to the browser as a download. onBuilt receives the bytes.
function wireForm(form, { onUpdate, build, filename, onBuilt }) {
  const status = form.querySelector('.demo-status');
  const button = form.querySelector('button[type=submit]');
  form.querySelectorAll('input[type=date]').forEach((d) => { d.value = today(); });
  form.addEventListener('input', onUpdate);
  form.addEventListener('change', onUpdate);
  const generate = async (download = true) => {
    const problem = onUpdate();
    if (typeof problem === 'string') {
      status.textContent = problem;
      return null;
    }
    button.disabled = true;
    status.textContent = 'Building the PDF in your browser…';
    try {
      const bytes = await build();
      if (download) downloadPdf(bytes, filename);
      status.textContent = download
        ? `Downloaded ${filename}. Nothing was sent anywhere.`
        : `Built ${filename} in your browser. Nothing was sent anywhere.`;
      onBuilt?.(bytes);
      return bytes;
    } catch (err) {
      status.textContent = `Could not build the PDF (${err.message}).`;
      return null;
    } finally {
      button.disabled = false;
    }
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    generate(true);
  });
  onUpdate();
  return { generate };
}

// Step-by-step form: one panel at a time, Back / Next, progress dots.
// Validation is per panel (the form is novalidate so hidden panels never
// block a submit), and Enter on an early panel moves to the next one.
function stepper(form, list, { check, onEnter }) {
  const panels = [...form.querySelectorAll('[data-step-panel]')];
  const dots = [...list.children];
  const nav = form.querySelector('[data-step-nav]');
  const back = nav.querySelector('[data-step-back]');
  const next = nav.querySelector('[data-step-next]');
  const status = nav.querySelector('[data-step-status]');
  let at = 0;

  const problemIn = (i) => {
    // Controls only: a fieldset holding an invalid control matches :invalid too.
    const bad = panels[i].querySelector('input:invalid, select:invalid, textarea:invalid');
    if (bad) return { bad, text: bad.type === 'checkbox' ? 'Tick the box to approve.' : 'Fill in the highlighted field.' };
    const text = check(i);
    return text ? { text } : null;
  };
  const go = (i, focus = true) => {
    at = i;
    panels.forEach((p, k) => { p.hidden = k !== i; });
    dots.forEach((d, k) => {
      d.classList.toggle('is-done', k < i);
      if (k === i) d.setAttribute('aria-current', 'step');
      else d.removeAttribute('aria-current');
    });
    back.hidden = i === 0;
    next.hidden = i === panels.length - 1;
    status.textContent = '';
    onEnter?.(i);
    if (list.getBoundingClientRect().top < 0) list.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
    if (focus) panels[i].focus({ preventScroll: true });
  };
  const forward = () => {
    const problem = problemIn(at);
    if (problem) {
      status.textContent = problem.text;
      problem.bad?.focus();
      return false;
    }
    go(at + 1);
    return true;
  };

  form.noValidate = true;
  form.addEventListener('submit', (e) => {
    // Capture phase: runs before wireForm's submit handler.
    const blocked = at < panels.length - 1 ? -2 : panels.findIndex((_, k) => problemIn(k));
    if (blocked === -1) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (blocked === -2) forward();
    else {
      go(blocked);
      status.textContent = problemIn(blocked).text;
    }
  }, true);
  back.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', forward);
  panels.forEach((p) => { p.tabIndex = -1; });
  list.hidden = false;
  nav.hidden = false;
  go(0, false);
  return { go, forward, get at() { return at; } };
}

const pads = {};
document.querySelectorAll('[data-sig]').forEach((c) => { pads[c.dataset.sig] = createSignaturePad(c); });
document.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', () => pads[b.dataset.clear].clear()));
const sigPng = async (key) => (pads[key].isEmpty() ? null : pads[key].toPngBytes());

/* ── A. Contractor quote → two-party signed contract + receipt ──────── */
{
  const form = document.getElementById('quote-form');
  renderChoices(form.querySelector('[data-items="quote"]'), QUOTE_ITEMS, 'checkbox', 'work');
  const chosen = () => {
    const on = new Set([...form.querySelectorAll('input[name=work]:checked')].map((c) => c.value));
    return QUOTE_ITEMS.filter((it) => on.has(it.id));
  };
  const sums = () => {
    const total = chosen().reduce((a, it) => a + it.price, 0);
    const deposit = Math.round(total * 0.25);
    return { total, deposit, balance: total - deposit };
  };
  const done = document.querySelector('[data-done]');
  const review = document.querySelector('[data-review]');
  const progress = document.querySelector('[data-stepper]');
  const quote = wireForm(form, {
    filename: 'demo-contract-and-receipt.pdf',
    onBuilt() {
      progress.lastElementChild.classList.add('is-done');
      done.hidden = false;
      done.classList.remove('is-shown');
      void done.offsetWidth; // restart the reveal animation
      done.classList.add('is-shown');
    },
    onUpdate() {
      const { total, deposit, balance } = sums();
      show(form.elements.total, total);
      show(form.elements.deposit, deposit);
      show(form.elements.balance, balance);
      return total === 0 ? 'Pick at least one item of work.' : null;
    },
    async build() {
      const f = form.elements;
      const items = chosen().map((it) => ({ desc: it.desc, amount: money(it.price) }));
      const { total, deposit, balance } = sums();
      const date = niceDate(f.date.value);
      const pdf = await createPdf({ title: 'Home Improvement Contract', subtitle: 'Sample contract between fictional parties', issuer: f.contractor.value });
      pdf.rows([['Contractor', f.contractor.value], ['Homeowner', f.homeowner.value], ['Property', f.address.value], ['Contract date', date]]);
      pdf.band('Scope of work (labor)');
      pdf.items(items);
      pdf.totals([['Contract price', money(total), true], ['Deposit due at signing (25%)', money(deposit)], ['Balance due at completion', money(balance)]]);
      pdf.band('Terms (sample wording)');
      pdf.para(
        '1. Changes. Any change to the work or the price is made by a written change order signed by both parties.\n' +
          '2. Materials. Items marked owner-supplied are purchased by the homeowner; the contractor supplies labor, tools and cleanup.\n' +
          '3. Schedule. Work starts on a date agreed in writing and continues without unreasonable delay.\n' +
          '4. Right to cancel. The homeowner may cancel until midnight of the third business day after signing. A real contract must use the exact notice that state law requires.\n' +
          '5. This is a demonstration document with fictional parties. It is not a contract and not legal advice.',
      );
      await pdf.signatures([
        { role: 'Homeowner', name: f.ownerSign.value, date, png: await sigPng('homeowner') },
        { role: 'Contractor', name: f.contractorSign.value, date, png: await sigPng('contractor') },
      ], 'Signatures');
      pdf.newPage('Itemized Receipt', 'Deposit receipt for the contract above');
      pdf.rows([['Receipt no.', ref('DEMO-R')], ['Date', date], ['Billed to', f.homeowner.value], ['Job address', f.address.value]]);
      pdf.band('Items');
      pdf.items(items);
      pdf.totals([['Contract price', money(total), true], ['Deposit received (sample)', money(deposit)], ['Balance due at completion', money(balance)]]);
      return pdf.save();
    },
  });

  {
    const f = form.elements;
    const steps = stepper(form, progress, {
      check: (i) => (i === 0 && sums().total === 0 ? 'Pick at least one item of work.' : null),
      onEnter(i) {
        if (i !== 3) return;
        const work = chosen();
        review.querySelector('[data-review-work]').textContent = `${work.length} item${work.length === 1 ? '' : 's'}`;
        review.querySelector('[data-review-total]').textContent = money(sums().total);
        review.querySelector('[data-review-signers]').textContent = `${f.ownerSign.value} and ${f.contractorSign.value}`;
        review.hidden = false;
      },
    });
    // Any edit after a contract was built makes it stale.
    form.addEventListener('change', () => {
      if (steps.at < 3) {
        done.hidden = true;
        progress.lastElementChild.classList.remove('is-done');
      }
    });

    /* "Watch it fill itself": the same steps a visitor takes, with made-up
       values, at reading speed. Stop, or any click or key in the form, ends it
       where it is. Nothing downloads on its own; the PDF waits behind a button. */
    const btn = document.querySelector('[data-autofill]');
    const label = btn.querySelector('[data-autofill-label]');
    const icon = btn.querySelector('path');
    const ICON = { play: 'M8 5l11 7-11 7z', stop: 'M7 7h10v10H7z' };
    const panel = document.getElementById('quote');
    let running = false;
    let stop = false;
    const halted = () => stop;
    const wait = (ms) => new Promise((r) => { setTimeout(r, reducedMotion() ? 0 : ms); });
    // Looping cursive-like stroke: a drifting circle traces small loops.
    const sig = (phase, loops) => Array.from({ length: 140 }, (_, k) => {
      const t = k / 139;
      const a = t * Math.PI * 2 * loops + phase;
      const r = 0.6 + 0.4 * Math.sin(t * 5 + phase);
      return [0.1 + 0.72 * t + 0.03 * r * Math.cos(a), 0.52 - 0.22 * r * Math.sin(a)];
    });
    const underline = Array.from({ length: 20 }, (_, k) => [0.12 + 0.6 * (k / 19), 0.82 - 0.04 * (k / 19)]);
    const tick = (input, on = true) => {
      input.checked = on;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const type = async (input, text) => {
      input.value = '';
      for (const ch of text) {
        if (stop) return;
        input.value += ch;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await wait(45);
      }
    };
    const play = async () => {
      steps.go(0, false);
      panel.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
      pads.homeowner.clear();
      pads.contractor.clear();
      f.ownerAgree.checked = false;
      done.hidden = true;
      form.querySelectorAll('input[name=work]').forEach((c) => tick(c, false));
      await wait(700);
      await type(f.homeowner, 'Jordan Sample');
      for (const id of ['q1', 'q2', 'q3', 'q4']) {
        await wait(550);
        if (stop) return;
        tick(form.querySelector(`input[name=work][value=${id}]`));
      }
      await wait(1000);
      if (stop || !steps.forward()) return;
      await wait(500);
      await pads.homeowner.playStroke(sig(0.3, 7), reducedMotion() ? 0 : 1500, halted);
      await pads.homeowner.playStroke(underline, reducedMotion() ? 0 : 300, halted);
      await wait(400);
      if (stop) return;
      tick(f.ownerAgree);
      await wait(900);
      if (stop || !steps.forward()) return;
      await wait(500);
      await pads.contractor.playStroke(sig(1.4, 9), reducedMotion() ? 0 : 1500, halted);
      await wait(900);
      if (stop || !steps.forward()) return;
      await wait(700);
      if (!stop && (await quote.generate(false))) {
        form.querySelector('.demo-status').textContent = 'Contract built in your browser. Press the button above to download it; nothing was sent.';
      }
    };
    btn.hidden = false;
    btn.addEventListener('click', async () => {
      if (running) {
        stop = true;
        return;
      }
      running = true;
      stop = false;
      label.textContent = 'Stop';
      icon.setAttribute('d', ICON.stop);
      btn.setAttribute('aria-pressed', 'true');
      try {
        await play();
      } finally {
        running = false;
        label.textContent = 'Watch it fill itself';
        icon.setAttribute('d', ICON.play);
        btn.removeAttribute('aria-pressed');
      }
    });
    // A visitor taking over ends the auto-fill.
    const takeOver = (e) => { if (running && e.isTrusted) stop = true; };
    form.addEventListener('pointerdown', takeOver);
    form.addEventListener('keydown', takeOver);
  }
}

/* ── B. Booking / intake ────────────────────────────────────────────── */
{
  const form = document.getElementById('booking-form');
  renderChoices(form.querySelector('[data-items="booking-services"]'), BOOKING_SERVICES, 'radio', 'service');
  renderChoices(form.querySelector('[data-items="booking-addons"]'), BOOKING_ADDONS, 'checkbox', 'addon');
  const picked = () => {
    const svc = form.querySelector('input[name=service]:checked');
    const adds = [...form.querySelectorAll('input[name=addon]:checked')].map((c) => BOOKING_ADDONS.find((a) => a.id === c.value));
    return [...(svc ? [BOOKING_SERVICES.find((s) => s.id === svc.value)] : []), ...adds];
  };
  wireForm(form, {
    filename: 'demo-booking-confirmation.pdf',
    onUpdate() {
      show(form.elements.total, picked().reduce((a, it) => a + it.price, 0));
      return null;
    },
    async build() {
      const f = form.elements;
      const list = picked();
      const pdf = await createPdf({ title: 'Booking Confirmation', subtitle: 'Fictional salon - sample booking', issuer: 'Sample Salon' });
      pdf.rows([
        ['Booking ref', ref('DEMO-B')],
        ['Name', f.name.value],
        ['Date', niceDate(f.date.value)],
        ['Time', f.time.value],
        ['First visit', f.firstVisit.value],
        ['Notes', f.notes.value.trim() || '-'],
      ]);
      pdf.band('Services');
      pdf.items(list.map((it) => ({ desc: it.desc, amount: money(it.price) })));
      pdf.totals([['Estimated total', money(list.reduce((a, it) => a + it.price, 0)), true]]);
      pdf.para('Cancellation policy (sample): please give 24 hours notice if you need to cancel or move your appointment.');
      return pdf.save();
    },
  });
}

/* ── C. Shop pre-order ──────────────────────────────────────────────── */
{
  const form = document.getElementById('preorder-form');
  renderQty(form.querySelector('[data-items="preorder"]'), PREORDER_ITEMS);
  const lines = () =>
    PREORDER_ITEMS.map((it) => ({ ...it, qty: Math.max(0, Math.min(20, Math.floor(Number(form.elements[it.id].value) || 0))) })).filter((it) => it.qty > 0);
  wireForm(form, {
    filename: 'demo-preorder-summary.pdf',
    onUpdate() {
      const l = lines();
      show(form.elements.count, l.reduce((a, it) => a + it.qty, 0), whole);
      show(form.elements.total, l.reduce((a, it) => a + it.qty * it.price, 0));
      return l.length ? null : 'Add at least one item to the order.';
    },
    async build() {
      const f = form.elements;
      const l = lines();
      const pdf = await createPdf({ title: 'Pre-order Summary', subtitle: 'Fictional bakery - sample order', issuer: 'Sample Corner Bakery' });
      pdf.rows([['Order no.', ref('DEMO-P')], ['Name', f.name.value], ['Pickup', `${niceDate(f.date.value)}, ${f.window.value}`]]);
      pdf.band('Order');
      pdf.items(l.map((it) => ({ desc: it.desc, qty: it.qty, amount: money(it.qty * it.price) })));
      pdf.totals([['Total - pay at pickup', money(l.reduce((a, it) => a + it.qty * it.price, 0)), true]]);
      return pdf.save();
    },
  });
}

/* ── D. Job / inspection checklist with photo + signature ───────────── */
{
  const form = document.getElementById('checklist-form');
  renderChecklist(form.querySelector('[data-items="checklist"]'), CHECKLIST_ITEMS);
  const preview = form.querySelector('.demo-photo-preview');
  let photo = null; // { jpeg: Uint8Array, url: string } — in memory only

  // Re-encode any image as a downscaled JPEG: keeps the PDF small and gives
  // pdf-lib a format it can always embed (HEIC/WebP/PNG all become JPEG).
  form.elements.photo.addEventListener('change', async () => {
    const file = form.elements.photo.files[0];
    if (photo) URL.revokeObjectURL(photo.url);
    photo = null;
    preview.hidden = true;
    if (!file) return;
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const c = el('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
    photo = { jpeg: new Uint8Array(await blob.arrayBuffer()), url: URL.createObjectURL(blob) };
    preview.src = photo.url;
    preview.hidden = false;
  });

  const results = () => CHECKLIST_ITEMS.map((it) => ({ label: it.label, result: form.querySelector(`input[name=${it.id}]:checked`)?.value || '' }));
  wireForm(form, {
    filename: 'demo-inspection-report.pdf',
    onUpdate() {
      const r = results();
      const done = r.filter((x) => x.result).length;
      const needs = r.filter((x) => x.result === 'Needs work').length;
      form.elements.summary.value = `${done} of ${r.length} items marked · ${needs} need${needs === 1 ? 's' : ''} work`;
      return null;
    },
    async build() {
      const f = form.elements;
      const r = results();
      const needs = r.filter((x) => x.result === 'Needs work').length;
      const date = niceDate(f.date.value);
      const pdf = await createPdf({ title: 'Inspection Report', subtitle: 'Fictional company - sample report', issuer: f.company.value });
      pdf.rows([['Report no.', ref('DEMO-I')], ['Job', f.job.value], ['Location', f.location.value], ['Date', date]]);
      pdf.band('Checklist');
      pdf.checklist(r.map((x) => ({ ...x, flag: x.result === 'Needs work' })));
      pdf.para(`${r.length} items checked; ${needs} need${needs === 1 ? 's' : ''} work.`, { size: 10 });
      if (f.notes.value.trim()) {
        pdf.band('Notes');
        pdf.para(f.notes.value.trim(), { size: 10 });
      }
      if (photo) {
        await pdf.photo(photo.jpeg, 'Photo added on site (stays on your device; included only in this PDF).', 'Photo');
      }
      await pdf.signatures([{ role: 'Technician', name: f.tech.value, date, png: await sigPng('tech') }], 'Sign-off');
      return pdf.save();
    },
  });
}
