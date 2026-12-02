// pricing-model.js — data, rule and finished-state markup for the pricing demo.
// Listings follow the synthetic "Prism Vault" catalogue (fictional cards).
// The "market" column is invented reference data and the rule is an
// illustrative stand-in, not a real shop's pricing logic.
//
// Pure (no DOM): vite.config.js renders the finished table, tiles and report
// into pricing-demo.html at build time, so the page paints at full height and
// reads with JavaScript off; pricing-demo.entry.js animates that markup.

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

export const usd = (n) => `$${n.toFixed(2)}`;
export const pct = (n) => `${n > 0 ? '+' : ''}${(n * 100).toFixed(1)}%`;

function suggest(l) {
  if (l.qty === 0) return { action: 'Skip', note: 'out of stock' };
  const target = Math.round((l.market * (1 - UNDERCUT)) / 0.05) * 0.05;
  const change = (target - l.price) / l.price;
  if (Math.abs(change) < KEEP_BAND) return { action: 'Keep', target, change };
  if (Math.abs(change) > REVIEW_BAND) return { action: 'Review', target, change, note: 'over 20%' };
  return { action: change > 0 ? 'Raise' : 'Lower', target, change };
}

export const rows = LISTINGS.map((l) => ({ ...l, ...suggest(l) }));
const count = (a) => rows.filter((r) => r.action === a).length;

/** Tile values after the first n listings have been checked. */
export const tally = (n) => {
  const seen = rows.slice(0, n);
  const c = (a) => seen.filter((r) => r.action === a).length;
  return [n, seen.filter((r) => r.qty > 0).length, c('Raise'), c('Lower'), c('Review')];
};
const TILE_LABELS = ['Listings checked', 'In stock', 'Raise', 'Lower', 'For review'];

const REPORT = [
  'Daily pricing summary (demo data)',
  `${rows.length} listings checked, ${tally(rows.length)[1]} in stock`,
  `${count('Raise')} raises and ${count('Lower')} cuts suggested, ${count('Keep')} left as is`,
  `${count('Review')} changes over 20% held for a person to review`,
  `${count('Skip')} listing skipped (out of stock)`,
];

// ── Finished-state markup (build time) ──
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const td = (text, cls = '') => `<td${cls ? ` class="${cls}"` : ''}>${esc(text)}</td>`;
// Result cells hold their text in a .rv span so a hidden result keeps the
// column width steady while the run plays.
const result = (text, cls = '') => `<td${cls ? ` class="${cls}"` : ''}><span class="rv">${esc(text)}</span></td>`;

export const renderRows = () => rows.map((r) => `<tr${r.action === 'Review' ? ' class="is-held"' : ''}>${[
  td(r.card),
  td(r.printing),
  td(r.condition),
  td(r.qty, 'num'),
  td(usd(r.price), 'num'),
  td(usd(r.market), 'num'),
  result(r.target ? usd(r.target) : '—', 'num'),
  result(r.change !== undefined ? pct(r.change) : '—', 'num'),
  result(r.note ? `${r.action} (${r.note})` : r.action, `demo-action demo-action-${r.action.toLowerCase()}`),
].join('')}</tr>`).join('');

export const renderTiles = () => TILE_LABELS.map((label, k) => `<li class="demo-tile${label === 'For review' ? ' demo-tile-review' : ''}"><span class="demo-tile-value">${tally(rows.length)[k]}</span><span class="demo-tile-label">${esc(label)}</span></li>`).join('');

export const renderReport = () => REPORT.map((line) => `<span class="demo-report-line rv">${esc(line)}</span>`).join('');
