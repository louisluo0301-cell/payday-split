import { formatUnits, parseUnits } from 'ethers';
import { calculateRun } from './waterfall.js';

const units = value => parseUnits(value, 6);
const amounts = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 });
const amount = value => amounts.format(formatUnits(value, 6));
const fullIncome = units('1000');

const destinations = [
  { label: 'Rent', rule: '300 fixed', fixedAmount: units('300'), bps: 0, color: 'rent' },
  { label: 'Tax reserve', rule: '25% of income', fixedAmount: 0n, bps: 2500, color: 'tax' },
  { label: 'Savings', rule: '15% of income', fixedAmount: 0n, bps: 1500, color: 'save' },
].map(destination => ({ ...destination, active: true }));

const scenarios = new Map([
  ['normal', {
    income: fullIncome,
    allowance: fullIncome,
    reserve: 0n,
    constraint: '1,000 dUSDC received · all plan destinations can be paid.',
    explanation: 'Rent takes its fixed amount. Tax and savings use the full incoming amount to calculate their shares.',
  }],
  ['short', {
    income: units('240'),
    allowance: fullIncome,
    reserve: 0n,
    constraint: '240 dUSDC received toward a 300 dUSDC rent target.',
    explanation: 'Rent receives the available income and remains 60 dUSDC short. Nothing is available for the later destinations.',
  }],
  ['approval', {
    income: fullIncome,
    allowance: units('200'),
    reserve: 0n,
    constraint: '1,000 dUSDC received · 200 dUSDC approved.',
    explanation: 'Rent and tax exceed the remaining approval and are skipped. The smaller savings allocation can still be paid.',
  }],
  ['reserve', {
    income: fullIncome,
    allowance: fullIncome,
    reserve: units('800'),
    constraint: '1,000 dUSDC received · keep at least 800 dUSDC in the wallet.',
    explanation: 'The reserve caps total spending at 200 dUSDC. Rent receives that amount first.',
  }],
]);

function evaluate(scenario) {
  const { income, allowance, reserve } = scenario;
  return calculateRun(destinations, income, income, allowance, { reserve });
}

const baseline = evaluate(scenarios.get('normal'));

export function wirePaydayStress(panel, initialScenario) {
  const document = panel.ownerDocument;
  const form = panel.querySelector('form');
  const radios = [...form.querySelectorAll('input[name="stress"]')];
  const baselineLabel = panel.querySelector('#stress-baseline');
  const scenarioLabel = panel.querySelector('#stress-scenario');
  const summary = panel.querySelector('#stress-result-summary');
  const rows = panel.querySelector('#stress-rows');
  const bar = panel.querySelector('#stress-bar');

  baselineLabel.textContent = `${amount(baseline.paid)} routed / ${amount(baseline.retained)} retained`;

  function render(name) {
    const scenario = scenarios.get(name);
    const result = evaluate(scenario);
    scenarioLabel.textContent = scenario.constraint;
    summary.textContent = `${amount(result.paid)} dUSDC routed · ${amount(result.retained)} dUSDC retained. ${scenario.explanation}`;
    bar.replaceChildren();
    rows.replaceChildren();

    const paidByIndex = new Map(result.splits.map(split => [split.bucketIndex, split.amount]));
    const baselineByIndex = new Map(baseline.splits.map(split => [split.bucketIndex, split.amount]));
    const outcomes = destinations.map((destination, index) => ({
      ...destination,
      previous: baselineByIndex.get(index) ?? 0n,
      next: paidByIndex.get(index) ?? 0n,
    }));
    outcomes.push({ label: 'Stays in your wallet', color: 'spend', previous: baseline.retained, next: result.retained });

    for (const { label, rule, color, previous, next } of outcomes) {
      const row = rows.insertRow();
      const title = document.createElement('th');
      title.scope = 'row';
      title.textContent = label;
      if (rule) {
        const detail = document.createElement('small');
        detail.textContent = rule;
        title.append(detail);
      }
      row.append(title);
      row.insertCell().textContent = amount(previous);
      row.insertCell().textContent = amount(next);
      row.dataset.changed = String(previous !== next);
      if (next === 0n) continue;
      const segment = document.createElement('span');
      segment.className = `wf-${color}`;
      segment.style.flexGrow = String(Number(next));
      bar.append(segment);
    }
  }

  const selected = radios.find(radio => radio.value === initialScenario) ?? radios[0];
  selected.checked = true;
  form.addEventListener('change', event => {
    if (radios.includes(event.target)) render(event.target.value);
  });
  render(selected.value);
  panel.hidden = false;
}
