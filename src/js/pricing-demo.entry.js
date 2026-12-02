// pricing-demo.entry.js — read-only pricing dashboard on made-up data.
// Listings follow the synthetic "Prism Vault" catalogue (fictional cards).
// The "market" column is invented reference data and the rule is an
// illustrative stand-in, not a real shop's pricing logic. No network calls.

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

const td = (text, cls) => Object.assign(document.createElement('td'), { textContent: text, className: cls || '' });
const body = document.querySelector('[data-rows]');
for (const r of rows) {
  const tr = document.createElement('tr');
  const action = td(r.note ? `${r.action} (${r.note})` : r.action, `demo-action demo-action-${r.action.toLowerCase()}`);
  tr.append(
    td(r.card),
    td(r.printing),
    td(r.condition),
    td(String(r.qty), 'num'),
    td(usd(r.price), 'num'),
    td(usd(r.market), 'num'),
    td(r.target ? usd(r.target) : '—', 'num'),
    td(r.change !== undefined ? pct(r.change) : '—', 'num'),
    action,
  );
  body.append(tr);
}

const tiles = [
  ['Listings checked', rows.length],
  ['In stock', inStock],
  ['Raise', count('Raise')],
  ['Lower', count('Lower')],
  ['For review', count('Review')],
];
const tileList = document.querySelector('[data-tiles]');
for (const [label, value] of tiles) {
  const li = document.createElement('li');
  li.className = 'demo-tile';
  li.append(
    Object.assign(document.createElement('span'), { className: 'demo-tile-value', textContent: String(value) }),
    Object.assign(document.createElement('span'), { className: 'demo-tile-label', textContent: label }),
  );
  tileList.append(li);
}

document.querySelector('[data-report]').textContent = [
  'Daily pricing summary (demo data)',
  `${rows.length} listings checked, ${inStock} in stock`,
  `${count('Raise')} raises and ${count('Lower')} cuts suggested, ${count('Keep')} left as is`,
  `${count('Review')} changes over 20% held for a person to review`,
  `${count('Skip')} listing skipped (out of stock)`,
].join('\n');
