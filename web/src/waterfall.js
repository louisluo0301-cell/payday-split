// Integer token units throughout. Shared by the demo and regression tests.
export function calculateRun(buckets, paycheck, balance, allowance, policy = {}, spentToday = 0n, now = Math.floor(Date.now() / 1000), goals = [], allocationMode = 0, cycle = {}) {
  const { reserve = 0n, maxPerRun = 0n, dailyLimit = 0n, minIncome = 0n, validUntil = 0n, paused = false } = policy;
  const blocked = paused ? 'paused'
    : validUntil > 0n && BigInt(now) >= validUntil ? 'expired'
    : paycheck < minIncome ? 'minimum-income'
    : cycle.duration > 0 && now < cycle.anchor ? 'cycle-not-started' : '';
  const min = (a, b) => a < b ? a : b;
  let remaining = paycheck;
  let budget = blocked ? 0n : paycheck;
  let budgetLimit = 'income';
  function capBudget(cap, reason) {
    if (cap >= budget) return;
    budget = cap;
    budgetLimit = reason;
  }
  if (maxPerRun > 0n) capBudget(maxPerRun, 'run-limit');
  if (dailyLimit > 0n) capBudget(dailyLimit > spentToday ? dailyLimit - spentToday : 0n, 'daily-limit');
  if (reserve > 0n) capBudget(balance > reserve ? balance - reserve : 0n, 'wallet-reserve');
  if (allocationMode === 1) {
    capBudget(balance, 'balance');
    capBudget(allowance, 'allowance');
  }
  const allocationBase = budget;
  const splits = [];
  const allocations = buckets.map((bucket, bucketIndex) => {
    if (!bucket.active) return { requested: 0n, amount: 0n, reason: 'inactive' };
    if (allocationMode === 1 && bucket.fixedAmount !== 0n) throw new Error('Pro-rata destinations must have zero fixed amounts.');
    const share = BigInt(bucket.bps);
    const requested = bucket.fixedAmount + paycheck * share / 10000n;
    if (blocked) return { requested, amount: 0n, reason: blocked };
    if (requested === 0n) return { requested, amount: 0n, reason: 'zero' };

    const applicable = allocationMode === 1 ? allocationBase * share / 10000n : requested;
    let amount = min(min(applicable, remaining), budget);
    let reason = amount < requested ? budgetLimit : '';
    const goal = goals[bucketIndex];
    if (goal?.target > 0n && amount > 0n) {
      const goalRemaining = goal.target > goal.paid ? goal.target - goal.paid : 0n;
      if (goalRemaining < amount) {
        amount = goalRemaining;
        reason = amount === 0n ? 'goal-funded' : 'goal-cap';
      }
    }
    if (amount > balance) return { requested, amount: 0n, reason: 'balance' };
    if (amount > allowance) return { requested, amount: 0n, reason: 'allowance' };
    if (amount > 0n) {
      remaining -= amount; budget -= amount; balance -= amount; allowance -= amount;
      splits.push({payee: bucket.payee, amount, bucketIndex, paycheck});
    }
    return { requested, amount, reason };
  });
  return {splits, allocations, blocked, retained: remaining, paid: paycheck - remaining};
}
