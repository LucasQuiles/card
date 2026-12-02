// forms-demo.entry.js — four fictional digital forms, fully client-side.
// No fetch, no storage, no email: each form only builds a PDF in memory and
// hands it to the browser as a download. All businesses, people and prices
// below are invented for the demo.
import { createSignaturePad } from './demo/sig-pad.js';
import { createPdf, downloadPdf, money } from './demo/pdf-doc.js';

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

function wireForm(form, { onUpdate, build, filename }) {
  const status = form.querySelector('.demo-status');
  const button = form.querySelector('button[type=submit]');
  form.querySelectorAll('input[type=date]').forEach((d) => { d.value = today(); });
  form.addEventListener('input', onUpdate);
  form.addEventListener('change', onUpdate);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problem = onUpdate();
    if (typeof problem === 'string') {
      status.textContent = problem;
      return;
    }
    button.disabled = true;
    status.textContent = 'Building the PDF in your browser…';
    try {
      downloadPdf(await build(), filename);
      status.textContent = `Downloaded ${filename}. Nothing was sent anywhere.`;
    } catch (err) {
      status.textContent = `Could not build the PDF (${err.message}).`;
    } finally {
      button.disabled = false;
    }
  });
  onUpdate();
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
  wireForm(form, {
    filename: 'demo-contract-and-receipt.pdf',
    onUpdate() {
      const { total, deposit, balance } = sums();
      form.elements.total.value = money(total);
      form.elements.deposit.value = money(deposit);
      form.elements.balance.value = money(balance);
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
      form.elements.total.value = money(picked().reduce((a, it) => a + it.price, 0));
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
      form.elements.count.value = String(l.reduce((a, it) => a + it.qty, 0));
      form.elements.total.value = money(l.reduce((a, it) => a + it.qty * it.price, 0));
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
