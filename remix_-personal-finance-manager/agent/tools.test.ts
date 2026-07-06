/**
 * Deterministic unit tests for FinMate agent tools.
 * Run with: npm test  (tsx --test agent/tools.test.ts)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatINR } from './currency';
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
  { id: 't1', type: 'income', amount: 22000, category: 'Salary', date: '2026-07-01', description: 'Monthly salary Acme Corp' },
  { id: 't2', type: 'income', amount: 4000, category: 'Freelance & Side Hustles', date: '2026-07-12', description: 'Web dev consulting gig' },
  { id: 't3', type: 'expense', amount: 8000, category: 'Rent & Housing', date: '2026-07-03', description: 'PG rent payment' },
  { id: 't4', type: 'expense', amount: 2500, category: 'Food & Dining', date: '2026-07-15', description: 'Groceries restocking' },
  { id: 't5', type: 'expense', amount: 900, category: 'Bills & Utilities', date: '2026-07-08', description: 'Internet & electricity bill' },
  { id: 't6', type: 'expense', amount: 1500, category: 'Entertainment', date: '2026-07-18', description: 'Concert ticket & dining out' },
  { id: 't7', type: 'expense', amount: 600, category: 'Transportation', date: '2026-07-22', description: 'Metro card & fuel' },
  { id: 't8', type: 'expense', amount: 1500, category: 'Shopping', date: '2026-07-20', description: 'Mechanical keyboard accessories' },
];
const MONTH = '2026-07';
const CTX = { transactions: LEDGER, selectedMonth: MONTH, budgetLimit: 18000, userProfile: null };

// ---------------------------------------------------------------- search

test('searchTransactions finds by description keyword', () => {
  const r = searchTransactions(LEDGER, 'rent');
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.matchCount, 1);
    assert.equal(r.data.totalSpent, 8000);
  }
});

test('searchTransactions finds by category', () => {
  const r = searchTransactions(LEDGER, 'food');
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.data.totalSpent, 2500);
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
  const r = analyzeCategoryBudget(LEDGER, 'Entertainment', 18000, MONTH);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.totalSpent, 1500);
    assert.equal(r.data.percentageOfBudget, 8.33); // 1500/18000
    assert.equal(r.data.transactionCount, 1);
  }
});

test('analyzeCategoryBudget errors for month with no data', () => {
  const r = analyzeCategoryBudget(LEDGER, 'Entertainment', 18000, '2020-01');
  assert.equal(r.ok, false);
});

test('analyzeCategoryBudget rejects negative budget', () => {
  const r = analyzeCategoryBudget(LEDGER, 'Entertainment', -5, MONTH);
  assert.equal(r.ok, false);
});

// ---------------------------------------------------------------- growth

test('projectSavingsGrowth matches closed-form annuity within tolerance', () => {
  const r = projectSavingsGrowth(2000, 10, 7);
  assert.ok(r.ok);
  if (r.ok) {
    // Closed form: FV of annuity-due-ish (contribution then growth each month)
    const i = 0.07 / 12;
    const n = 120;
    const expected = 2000 * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
    assert.ok(Math.abs(r.data.finalBalance - expected) < 1, `got ${r.data.finalBalance}, expected ~${expected}`);
    assert.equal(r.data.totalContributed, 240000);
  }
});

test('projectSavingsGrowth zero-rate equals plain contributions', () => {
  const r = projectSavingsGrowth(1000, 2, 0);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.data.finalBalance, 24000);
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

test('feasible goal: 20,000 INR in 4 months with 11,000 INR surplus', () => {
  const r = calculateGoalFeasibility({ targetAmount: 20000, timeframeMonths: 4, transactions: LEDGER, selectedMonth: MONTH });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.requiredPerMonth, 5000);
    assert.equal(r.data.currentMonthlySurplus, 11000);
    assert.equal(r.data.verdict, 'feasible'); // 5000/11000 = 45.45% of surplus
  }
});

test('unrealistic goal: 5,00,000 INR in 2 months → honest verdict + adjusted timeframe', () => {
  const r = calculateGoalFeasibility({ targetAmount: 500000, timeframeMonths: 2, transactions: LEDGER, selectedMonth: MONTH });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.verdict, 'unrealistic');
    assert.equal(r.data.suggestedTimeframeMonths, Math.ceil(500000 / 11000));
  }
});

test('difficult goal: uses 60-100% of surplus', () => {
  const r = calculateGoalFeasibility({ targetAmount: 10000, timeframeMonths: 1, transactions: LEDGER, selectedMonth: MONTH });
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.data.verdict, 'difficult'); // 10000/11000 = 90.9%
});

test('goal with zero surplus is unrealistic, no fake plan', () => {
  const deficitLedger: AgentTransaction[] = [
    { type: 'income', amount: 10000, category: 'Salary', date: '2026-07-01' },
    { type: 'expense', amount: 12000, category: 'Rent & Housing', date: '2026-07-02' },
  ];
  const r = calculateGoalFeasibility({ targetAmount: 5000, timeframeMonths: 3, transactions: deficitLedger, selectedMonth: MONTH });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.verdict, 'unrealistic');
    assert.equal(r.data.suggestedTimeframeMonths, null);
    assert.match(r.data.explanation, /no monthly surplus/);
  }
});

test('goal rejects invalid amounts and timeframes', () => {
  assert.equal(calculateGoalFeasibility({ targetAmount: -100, timeframeMonths: 4, transactions: LEDGER, selectedMonth: MONTH }).ok, false);
  assert.equal(calculateGoalFeasibility({ targetAmount: 1000, timeframeMonths: 0, transactions: LEDGER, selectedMonth: MONTH }).ok, false);
  assert.equal(calculateGoalFeasibility({ targetAmount: Infinity, timeframeMonths: 4, transactions: LEDGER, selectedMonth: MONTH }).ok, false);
});

test('goal without data fails honestly instead of inventing numbers', () => {
  const r = calculateGoalFeasibility({ targetAmount: 10000, timeframeMonths: 4, transactions: [], selectedMonth: MONTH });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /Not enough data/);
});

// ---------------------------------------------------------------- weekly budget

test('weekly budget: weekly limits are monthly/4.33; fixed categories untrimmed', () => {
  const r = createWeeklyBudgetPlan({ transactions: LEDGER, selectedMonth: MONTH, budgetLimit: 18000 });
  assert.ok(r.ok);
  if (r.ok) {
    const rent = r.data.weeklyAllocations.find(a => a.category === 'Rent & Housing')!;
    assert.equal(rent.weeklyLimit, Math.round((8000 / 4.33) * 100) / 100);
    assert.equal(rent.flexible, false);
    assert.equal(rent.trimmedByPct, 0);
    assert.equal(r.data.sevenDayChallenge.length, 7);
  }
});

test('weekly budget with savings target trims flexible categories, capped at 30%', () => {
  const r = createWeeklyBudgetPlan({ transactions: LEDGER, selectedMonth: MONTH, budgetLimit: 18000, weeklySavingsTarget: 10000 });
  assert.ok(r.ok);
  if (r.ok) {
    const ent = r.data.weeklyAllocations.find(a => a.category === 'Entertainment')!;
    assert.equal(ent.trimmedByPct, 30); // huge target hits the cap
    // Honest shortfall note must be present when the cap can't reach the target
    assert.ok(r.data.assumptions.some(a => a.includes('fall short')));
  }
});

test('weekly budget fails honestly with no expense data', () => {
  const r = createWeeklyBudgetPlan({ transactions: [], selectedMonth: MONTH, budgetLimit: 18000 });
  assert.equal(r.ok, false);
});

// ---------------------------------------------------------------- risky spending

test('detectRiskySpending identifies Entertainment as largest avoidable', () => {
  const r = detectRiskySpending(LEDGER, MONTH);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.largestAvoidableExpense?.category, 'Entertainment');
    assert.equal(r.data.largestAvoidableExpense?.estimatedAvoidable, 1500);
    assert.ok(r.data.largestAvoidableExpense!.evidence.length >= 1);
    assert.equal(r.data.overspending, false);
  }
});

test('detectRiskySpending flags overspending when expenses exceed income', () => {
  const overLedger: AgentTransaction[] = [
    { type: 'income', amount: 5000, category: 'Salary', date: '2026-07-01' },
    { type: 'expense', amount: 9000, category: 'Shopping', date: '2026-07-05' },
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
  const r = summarizeFinancialHealth(LEDGER, MONTH, 18000);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.totalIncome, 26000);
    assert.equal(r.data.totalExpenses, 15000);
    assert.equal(r.data.netSavings, 11000);
    assert.equal(r.data.status, 'surplus');
    assert.equal(r.data.budgetUsedPct, Math.round((15000 / 18000) * 10000) / 100);
  }
});

// ---------------------------------------------------------------- memory

test('rememberUserProfile merges valid numeric fields', () => {
  const r = rememberUserProfile({ monthlyIncome: 26000 }, { savingsTarget: 20000, savingsTargetMonths: 4 });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.data.profile.monthlyIncome, 26000);
    assert.equal(r.data.profile.savingsTarget, 20000);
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
  const r = summarizeFinancialHealth(dirty, MONTH, 18000);
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.data.totalExpenses, 15000); // dirty rows excluded
});

// ---------------------------------------------------------------- INR formatting

test('formatINR uses Indian digit grouping (lakh style)', () => {
  assert.equal(formatINR(125000), '₹1,25,000');
  assert.equal(formatINR(5000), '₹5,000');
  assert.equal(formatINR(20000), '₹20,000');
  assert.equal(formatINR(10000000), '₹1,00,00,000');
});

test('formatINR keeps two decimals only for fractional amounts', () => {
  assert.equal(formatINR(145.3), '₹145.30');
  assert.equal(formatINR(1847.58), '₹1,847.58');
  assert.equal(formatINR(0), '₹0');
});

test('formatINR handles negatives and invalid input safely', () => {
  assert.equal(formatINR(-2500), '-₹2,500');
  assert.equal(formatINR(NaN as any), '₹—');
  assert.equal(formatINR(Infinity as any), '₹—');
});

test('tool outputs use INR symbols, never dollars', () => {
  const goal = calculateGoalFeasibility({ targetAmount: 20000, timeframeMonths: 4, transactions: LEDGER, selectedMonth: MONTH });
  assert.ok(goal.ok);
  if (goal.ok) {
    assert.match(goal.data.explanation, /₹/);
    assert.doesNotMatch(goal.data.explanation, /\$/);
  }
});
