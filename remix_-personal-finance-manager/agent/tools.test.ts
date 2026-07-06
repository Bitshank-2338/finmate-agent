/**
 * Deterministic unit tests for FinMate agent tools.
 * Run with: npm test  (tsx --test agent/tools.test.ts)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  searchTransactions,
  analyzeCategoryBudget,
  projectSavingsGrowth,
  calculateGoalFeasibility,
  createWeeklyBudgetPlan,
  detectRiskySpending,
  summarizeFinancialHealth,
  rememberUserProfile,
  executeTool,
  AgentTransaction,
} from './tools';

const LEDGER: AgentTransaction[] = [
  { id: 't1', type: 'income', amount: 4500, category: 'Salary', date: '2026-07-01', description: 'Monthly Paycheck Acme Corp' },
  { id: 't2', type: 'income', amount: 650, category: 'Freelance & Side Hustles', date: '2026-07-12', description: 'Web dev consulting gig' },
  { id: 't3', type: 'expense', amount: 1100, category: 'Rent & Housing', date: '2026-07-03', description: 'Apartment Rent payment' },
  { id: 't4', type: 'expense', amount: 145.3, category: 'Food & Dining', date: '2026-07-15', description: 'Organic groceries restocking' },
  { id: 't5', type: 'expense', amount: 95, category: 'Bills & Utilities', date: '2026-07-08', description: 'Internet & electricity bill' },
  { id: 't6', type: 'expense', amount: 120, category: 'Entertainment', date: '2026-07-18', description: 'Concert ticket & dining out' },
  { id: 't7', type: 'expense', amount: 45.5, category: 'Transportation', date: '2026-07-22', description: 'Fuel & transit pass' },
  { id: 't8', type: 'expense', amount: 85, category: 'Shopping', date: '2026-07-20', description: 'Mechanical keyboard accessories' },
];
const MONTH = '2026-07';
const CTX = { transactions: LEDGER, selectedMonth: MONTH, budgetLimit: 2000, userProfile: null };

// ---------------------------------------------------------------- search

test('searchTransactions finds by description keyword', () => {
  const r = searchTransactions(LEDGER, 'rent');
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.matchCount, 1);
    assert.equal(r.data.totalSpent, 1100);
  }
});

test('searchTransactions finds by category', () => {
  const r = searchTransactions(LEDGER, 'food');
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.data.totalSpent, 145.3);
});

test('searchTransactions rejects empty query', () => {
  const r = searchTransactions(LEDGER, '');
  assert.equal(r.ok, false);
});

test('searchTransactions fails honestly on empty ledger', () => {
  const r = searchTransactions([], 'rent');
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /No transaction data/);
});

// ---------------------------------------------------------------- category

test('analyzeCategoryBudget computes totals and percentages', () => {
  const r = analyzeCategoryBudget(LEDGER, 'Entertainment', 2000, MONTH);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.totalSpent, 120);
    assert.equal(r.data.percentageOfBudget, 6); // 120/2000
    assert.equal(r.data.transactionCount, 1);
  }
});

test('analyzeCategoryBudget errors for month with no data', () => {
  const r = analyzeCategoryBudget(LEDGER, 'Entertainment', 2000, '2020-01');
  assert.equal(r.ok, false);
});

test('analyzeCategoryBudget rejects negative budget', () => {
  const r = analyzeCategoryBudget(LEDGER, 'Entertainment', -5, MONTH);
  assert.equal(r.ok, false);
});

// ---------------------------------------------------------------- growth

test('projectSavingsGrowth matches closed-form annuity within tolerance', () => {
  const r = projectSavingsGrowth(200, 10, 7);
  assert.ok(r.ok);
  if (r.ok) {
    // Closed form: FV of annuity-due-ish (contribution then growth each month)
    const i = 0.07 / 12;
    const n = 120;
    const expected = 200 * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
    assert.ok(Math.abs(r.data.finalBalance - expected) < 1, `got ${r.data.finalBalance}, expected ~${expected}`);
    assert.equal(r.data.totalContributed, 24000);
  }
});

test('projectSavingsGrowth zero-rate equals plain contributions', () => {
  const r = projectSavingsGrowth(100, 2, 0);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.data.finalBalance, 2400);
});

test('projectSavingsGrowth rejects unrealistic returns (safety)', () => {
  const r = projectSavingsGrowth(100, 5, 50);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error + (r.hint || ''), /Guaranteed high returns do not exist|0–15%/);
});

test('projectSavingsGrowth rejects invalid inputs', () => {
  assert.equal(projectSavingsGrowth(-10, 5, 7).ok, false);
  assert.equal(projectSavingsGrowth(100, 0, 7).ok, false);
  assert.equal(projectSavingsGrowth(NaN as any, 5, 7).ok, false);
});

// ---------------------------------------------------------------- goal feasibility

test('feasible goal: $2000 in 4 months with $3559.20 surplus', () => {
  const r = calculateGoalFeasibility({ targetAmount: 2000, timeframeMonths: 4, transactions: LEDGER, selectedMonth: MONTH });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.requiredPerMonth, 500);
    assert.equal(r.data.currentMonthlySurplus, 3559.2);
    assert.equal(r.data.verdict, 'feasible');
  }
});

test('unrealistic goal: $50000 in 2 months → honest verdict + adjusted timeframe', () => {
  const r = calculateGoalFeasibility({ targetAmount: 50000, timeframeMonths: 2, transactions: LEDGER, selectedMonth: MONTH });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.verdict, 'unrealistic');
    assert.equal(r.data.suggestedTimeframeMonths, Math.ceil(50000 / 3559.2));
  }
});

test('difficult goal: uses 60-100% of surplus', () => {
  const r = calculateGoalFeasibility({ targetAmount: 3000, timeframeMonths: 1, transactions: LEDGER, selectedMonth: MONTH });
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.data.verdict, 'difficult'); // 3000/3559.2 = 84%
});

test('goal with zero surplus is unrealistic, no fake plan', () => {
  const deficitLedger: AgentTransaction[] = [
    { type: 'income', amount: 1000, category: 'Salary', date: '2026-07-01' },
    { type: 'expense', amount: 1200, category: 'Rent & Housing', date: '2026-07-02' },
  ];
  const r = calculateGoalFeasibility({ targetAmount: 500, timeframeMonths: 3, transactions: deficitLedger, selectedMonth: MONTH });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.verdict, 'unrealistic');
    assert.equal(r.data.suggestedTimeframeMonths, null);
    assert.match(r.data.explanation, /no monthly surplus/);
  }
});

test('goal rejects invalid amounts and timeframes', () => {
  assert.equal(calculateGoalFeasibility({ targetAmount: -100, timeframeMonths: 4, transactions: LEDGER, selectedMonth: MONTH }).ok, false);
  assert.equal(calculateGoalFeasibility({ targetAmount: 100, timeframeMonths: 0, transactions: LEDGER, selectedMonth: MONTH }).ok, false);
  assert.equal(calculateGoalFeasibility({ targetAmount: Infinity, timeframeMonths: 4, transactions: LEDGER, selectedMonth: MONTH }).ok, false);
});

test('goal without data fails honestly instead of inventing numbers', () => {
  const r = calculateGoalFeasibility({ targetAmount: 1000, timeframeMonths: 4, transactions: [], selectedMonth: MONTH });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /Not enough data/);
});

// ---------------------------------------------------------------- weekly budget

test('weekly budget: weekly limits are monthly/4.33; fixed categories untrimmed', () => {
  const r = createWeeklyBudgetPlan({ transactions: LEDGER, selectedMonth: MONTH, budgetLimit: 2000 });
  assert.ok(r.ok);
  if (r.ok) {
    const rent = r.data.weeklyAllocations.find(a => a.category === 'Rent & Housing')!;
    assert.equal(rent.weeklyLimit, Math.round((1100 / 4.33) * 100) / 100);
    assert.equal(rent.flexible, false);
    assert.equal(rent.trimmedByPct, 0);
    assert.equal(r.data.sevenDayChallenge.length, 7);
  }
});

test('weekly budget with savings target trims flexible categories, capped at 30%', () => {
  const r = createWeeklyBudgetPlan({ transactions: LEDGER, selectedMonth: MONTH, budgetLimit: 2000, weeklySavingsTarget: 1000 });
  assert.ok(r.ok);
  if (r.ok) {
    const ent = r.data.weeklyAllocations.find(a => a.category === 'Entertainment')!;
    assert.equal(ent.trimmedByPct, 30); // huge target hits the cap
    // Honest shortfall note must be present when the cap can't reach the target
    assert.ok(r.data.assumptions.some(a => a.includes('fall short')));
  }
});

test('weekly budget fails honestly with no expense data', () => {
  const r = createWeeklyBudgetPlan({ transactions: [], selectedMonth: MONTH, budgetLimit: 2000 });
  assert.equal(r.ok, false);
});

// ---------------------------------------------------------------- risky spending

test('detectRiskySpending identifies Entertainment as largest avoidable', () => {
  const r = detectRiskySpending(LEDGER, MONTH);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.largestAvoidableExpense?.category, 'Entertainment');
    assert.equal(r.data.largestAvoidableExpense?.estimatedAvoidable, 120);
    assert.ok(r.data.largestAvoidableExpense!.evidence.length >= 1);
    assert.equal(r.data.overspending, false);
  }
});

test('detectRiskySpending flags overspending when expenses exceed income', () => {
  const overLedger: AgentTransaction[] = [
    { type: 'income', amount: 500, category: 'Salary', date: '2026-07-01' },
    { type: 'expense', amount: 900, category: 'Shopping', date: '2026-07-05' },
  ];
  const r = detectRiskySpending(overLedger, MONTH);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.overspending, true);
    assert.ok(r.data.flags.length >= 1);
  }
});

test('detectRiskySpending fails honestly on empty month', () => {
  assert.equal(detectRiskySpending(LEDGER, '2019-01').ok, false);
});

// ---------------------------------------------------------------- health

test('summarizeFinancialHealth computes correct totals', () => {
  const r = summarizeFinancialHealth(LEDGER, MONTH, 2000);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.totalIncome, 5150);
    assert.equal(r.data.totalExpenses, 1590.8);
    assert.equal(r.data.netSavings, 3559.2);
    assert.equal(r.data.status, 'surplus');
    assert.equal(r.data.budgetUsedPct, Math.round((1590.8 / 2000) * 10000) / 100);
  }
});

// ---------------------------------------------------------------- memory

test('rememberUserProfile merges valid numeric fields', () => {
  const r = rememberUserProfile({ monthlyIncome: 1000 }, { savingsTarget: 2000, savingsTargetMonths: 4 });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.profile.monthlyIncome, 1000);
    assert.equal(r.data.profile.savingsTarget, 2000);
    assert.deepEqual(r.data.updatedFields.sort(), ['savingsTarget', 'savingsTargetMonths']);
  }
});

test('rememberUserProfile rejects invalid values', () => {
  assert.equal(rememberUserProfile(null, { monthlyIncome: -5 }).ok, false);
  assert.equal(rememberUserProfile(null, { monthlyIncome: 'lots' as any }).ok, false);
  assert.equal(rememberUserProfile(null, {}).ok, false);
});

// ---------------------------------------------------------------- dispatch & malformed data

test('executeTool returns error for unknown tool instead of throwing', () => {
  const r = executeTool('mineBitcoin', {}, CTX);
  assert.equal(r.ok, false);
});

test('tools tolerate malformed transaction records (invalid dates/amounts filtered)', () => {
  const dirty = [
    ...LEDGER,
    { type: 'expense', amount: 'NaN', category: 'Shopping', date: '2026-07-09' },
    { type: 'expense', amount: -50, category: 'Shopping', date: '2026-07-09' },
    { type: 'expense', amount: 10, category: 'Shopping', date: 'not-a-date' },
    null,
    42,
  ];
  const r = summarizeFinancialHealth(dirty, MONTH, 2000);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.data.totalExpenses, 1590.8); // dirty rows excluded
});
