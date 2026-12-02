// pricing-demo.entry.js — read-only pricing dashboard on made-up data.
// Listings follow the synthetic "Prism Vault" catalogue (fictional cards).
// The "market" column is invented reference data and the rule is an
// illustrative stand-in, not a real shop's pricing logic. No network calls.
import { createPlayer, countTo, on, off } from './demo/player.js';

const LISTINGS = [
  { card: 'Prism Warden #10', printing: 'Holo, 1st edition', condition: 'Near mint', qty: 1, price: 12.5, market: 14.2 },
  { card: 'Prism Warden #10', printing: 'Holo, 1st edition', condition: 'Near mint', qty: 2, price: 22.0, market: 14.2 },
  { card: 'Vault Sigil #12', printing: 'Misprint', condition: 'Lightly played', qty: 1, price: 9.0, market: 9.4 },
  { card: 'Hollow Choir #18', printing: 'Holo', condition: 'Near mint', qty: 3, price: 17.5, market: 16.1 },
  { card: 'Lumen Badger #4', printing: 'Holo, Japanese', condition: 'Near mint', qty: 1, price: 50.0, market: 38.0 },
  { card: 'Aurora Hare #22', printing: 'Holo', condition: 'Graded 9 (made-up label)', qty: 1, price: 450.0, market: 480.0 },
  { card: 'Glass Moth #17', printing: 'Reverse holo', condition: 'Near mint', qty: 0, price: 4.0, market: 4.3 },
  { card: 'Cinder Koi #24', printing: 'Standard', condition: 'Near mint', qty: 2, price: 3.0, market: 2.6 },
  { card: 'Hollow Choir #18', printing: 'Holo, German', condition: 'Near mint', qty: 1, price: 20.0, market: 15.5 },
];

// Illustrative rule (mirrors the list on the page).
const UNDERCUT = 0.03;
const KEEP_BAND = 0.02;
const REVIEW_BAND = 0.2;

const usd = (n) => `$${n.toFixed(2)}`;
const pct = (n) => `${n > 0 ? '+' : ''}${(n * 100).toFixed(1)}%`;

function suggest(l) {
  if (l.qty === 0) return { action: 'Skip', note: 'out of stock' };
  const target = Math.round((l.market * (1 - UNDERCUT)) / 0.05) * 0.05;
  const change = (target - l.price) / l.price;
  if (Math.abs(change) < KEEP_BAND) return { action: 'Keep', target, change };
  if (Math.abs(change) > REVIEW_BAND) return { action: 'Review', target, change, note: 'over 20%' };
  return { action: change > 0 ? 'Raise' : 'Lower', target, change };
}

const rows = LISTINGS.map((l) => ({ ...l, ...suggest(l) }));
const count = (a) => rows.filter((r) => r.action === a).length;
const inStock = rows.filter((r) => r.qty > 0).length;

// The finished dashboard is rendered first (that is what reduced-motion and
// no-animation visitors read); the player then rewinds it and replays the run
// one listing at a time.
const make = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};
const td = (text, cls = '') => make('td', { className: cls }, text);
// Result cells hold their text in a .rv span so a hidden result keeps the
// column width steady while the run plays.
const result = (text, cls = '') => make('td', { className: cls }, make('span', { className: 'rv', textContent: text }));

// pricing-demo.html carries a snapshot of this finished render (from
// scripts/snapshot-pricing.py) so the page paints at full height and reads
// with JavaScript off. The script swaps in its own nodes: same size, no jump.
const body = document.querySelector('[data-rows]');
const changeSpans = [];
const trList = [];
for (const r of rows) {
  const tr = make('tr', { className: r.action === 'Review' ? 'is-held' : '' });
  const change = result(r.change !== undefined ? pct(r.change) : '—', 'num');
  changeSpans.push(change.firstChild);
  tr.append(
    td(r.card),
    td(r.printing),
    td(r.condition),
    td(String(r.qty), 'num'),
    td(usd(r.price), 'num'),
    td(usd(r.market), 'num'),
    result(r.target ? usd(r.target) : '—', 'num'),
    change,
    result(r.note ? `${r.action} (${r.note})` : r.action, `demo-action demo-action-${r.action.toLowerCase()}`),
  );
  trList.push(tr);
}
body.replaceChildren(...trList);

// Tile values after the first n listings have been checked.
const tally = (n) => {
  const seen = rows.slice(0, n);
  const c = (a) => seen.filter((r) => r.action === a).length;
  return [n, seen.filter((r) => r.qty > 0).length, c('Raise'), c('Lower'), c('Review')];
};
const TILE_LABELS = ['Listings checked', 'In stock', 'Raise', 'Lower', 'For review'];
const tileValues = TILE_LABELS.map((label, k) => make('span', { className: 'demo-tile-value', textContent: String(tally(rows.length)[k]) }));
document.querySelector('[data-tiles]').replaceChildren(
  ...TILE_LABELS.map((label, k) => make('li', { className: `demo-tile${label === 'For review' ? ' demo-tile-review' : ''}` }, tileValues[k], make('span', { className: 'demo-tile-label', textContent: label }))),
);
const showTally = (n) => tally(n).forEach((v, k) => { tileValues[k].textContent = String(v); });

const reportLines = [
  'Daily pricing summary (demo data)',
  `${rows.length} listings checked, ${inStock} in stock`,
  `${count('Raise')} raises and ${count('Lower')} cuts suggested, ${count('Keep')} left as is`,
  `${count('Review')} changes over 20% held for a person to review`,
  `${count('Skip')} listing skipped (out of stock)`,
].map((line) => make('span', { className: 'demo-report-line rv', textContent: line }));
document.querySelector('[data-report]').replaceChildren(...reportLines);

const trs = [...body.rows];
const progress = document.querySelector('[data-progress]');
const scan = (k) => trs.forEach((tr, j) => tr.classList.toggle('is-scan', j === k));
const steps = [];
rows.forEach((r, k) => {
  steps.push(
    [k ? 450 : 700, () => {
      scan(k);
      progress.textContent = `Checking listing ${k + 1} of ${rows.length}…`;
    }],
    [420, () => {
      trs[k].querySelectorAll('.rv').forEach(on);
      if (r.change !== undefined) countTo(changeSpans[k], 0, r.change, pct, 400);
      trs[k].classList.toggle('is-held', r.action === 'Review');
      showTally(k + 1);
    }],
  );
});
steps.push([600, () => {
  scan(-1);
  progress.textContent = `All ${rows.length} listings checked.`;
}]);
reportLines.forEach((line) => steps.push([380, () => on(line)]));

createPlayer(document.querySelector('[data-player]'), {
  steps,
  threshold: 0.15,
  reset() {
    scan(-1);
    trs.forEach((tr) => {
      tr.classList.remove('is-held');
      tr.querySelectorAll('.rv').forEach(off);
    });
    reportLines.forEach(off);
    showTally(0);
    progress.textContent = 'Ready to check today’s listings.';
  },
});
