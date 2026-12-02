// pricing-demo.entry.js — replays the daily pricing run on the finished
// dashboard that vite.config.js rendered from pricing-model.js. No network calls.
import { createPlayer, countTo, on, off } from './demo/player.js';
import { rows, tally, pct } from './pricing-model.js';

const trs = [...document.querySelector('[data-rows]').rows];
const changeSpans = trs.map((tr) => tr.cells[7].firstElementChild);
const tileValues = [...document.querySelectorAll('[data-tiles] .demo-tile-value')];
const reportLines = [...document.querySelectorAll('[data-report] .demo-report-line')];
const progress = document.querySelector('[data-progress]');

const showTally = (n) => tally(n).forEach((v, k) => { tileValues[k].textContent = String(v); });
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
