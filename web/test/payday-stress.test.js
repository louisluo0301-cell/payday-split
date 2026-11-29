import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { wirePaydayStress } from '../src/payday-stress.js';

test('wallet-free stress test shows the per-destination results of each callback case', async () => {
  const window = new Window();
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  window.document.documentElement.innerHTML = html;
  const panel = window.document.querySelector('#stress-test');
  const values = selector => [...panel.querySelectorAll(selector)].map(cell => cell.textContent);
  const scenarios = [
    ['approval', ['0', '0', '150', '850'], /150 dUSDC routed · 850 dUSDC retained/],
    ['short', ['240', '0', '0', '0'], /240 dUSDC routed · 0 dUSDC retained/],
    ['reserve', ['200', '0', '0', '800'], /200 dUSDC routed · 800 dUSDC retained/],
    ['normal', ['300', '250', '150', '300'], /700 dUSDC routed · 300 dUSDC retained/],
  ];

  try {
    wirePaydayStress(panel, 'approval');
    assert.equal(panel.hidden, false);
    assert.equal(panel.querySelector('input:checked').value, 'approval');
    assert.deepEqual(values('tbody tr td:first-of-type'), ['300', '250', '150', '300']);
    for (const [name, expected, summary] of scenarios) {
      panel.querySelector(`input[value="${name}"]`).click();
      assert.deepEqual(values('tbody tr td:last-child'), expected);
      assert.match(panel.querySelector('[role="status"]').textContent, summary);
    }
  } finally {
    await window.happyDOM.close();
  }
});
