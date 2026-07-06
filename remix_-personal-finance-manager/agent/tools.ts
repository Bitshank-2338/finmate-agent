/**
 * FinMate Agent — deterministic financial tools.
 *
 * Every tool is a pure function: validated inputs, structured outputs, no LLM
 * involvement. The Gemini agent loop (server.ts), the no-API-key local agent
 * mode, and the automated eval suite all import THIS module, so the numbers
 * shown in the demo are exactly the numbers that are tested.
 */

import { formatINR } from './currency';

export type TransactionType = 'income' | 'expense';

export interface AgentTransaction {
  id?: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  description?: string;
}

export interface UserProfile {
  monthlyIncome?: number;
  savingsTarget?: number;
  savingsTargetMonths?: number;
  financialPriorities?: string[];
  weeklySpendLimit?: number;
  notes?: string;
}

export interface ToolError {
  ok: false;
  error: string;
  hint?: string;
}

export type ToolResult<T> = { ok: true; data: T } | ToolError;

/**
 * Explicit type guard — this repo's tsconfig has strictNullChecks off, which
 * disables else-branch discriminant narrowing, so callers use this instead.
 */
export function isToolError(r: ToolResult<unknown>): r is ToolError {
  return r.ok === false;
}

const fail = (error: string, hint?: string): { ok: false; error: string; hint?: string } =>
  hint ? { ok: false, error, hint } : { ok: false, error };

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function isValidAmount(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

function txMonth(dateStr: string): string {
  if (!dateStr || typeof dateStr !== 'string') return '';
  const m = dateStr.trim().match(/^(\d{4})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}` : '';
}

function sanitizeTransactions(transactions: unknown): AgentTransaction[] {
  if (!Array.isArray(transactions)) return [];
  return transactions.filter(
    (t: any) =>
      t &&
      (t.type === 'income' || t.type === 'expense') &&
      isValidAmount(t.amount) &&
      typeof t.category === 'string' &&
      typeof t.date === 'string'
  );
}

function monthTransactions(transactions: AgentTransaction[], yearMonth: string): AgentTransaction[] {
  return transactions.filter(t => txMonth(t.date) === yearMonth);
}

function sum(list: AgentTransaction[]): number {
  return list.reduce((acc, t) => acc + t.amount, 0);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * How "avoidable" spending in each category typically is for a student /
 * young earner. Deterministic, explainable weighting — NOT a model output.
 */
export const AVOIDABILITY_WEIGHTS: Record<string, number> = {
  'Entertainment': 1.0,
  'Shopping': 0.8,
  'Travel': 0.8,
  'Others': 0.5,
  'Food & Dining': 0.4, // eating out / delivery share; groceries are essential
  'Transportation': 0.3,
  'Rent & Housing': 0.0,
  'Bills & Utilities': 0.0,
  'Healthcare': 0.0,
  'Education': 0.0,
};

// Categories the weekly budget planner treats as flexible (can be trimmed).
const FLEXIBLE_CATEGORIES = new Set([
  'Entertainment',
  'Shopping',
  'Travel',
  'Food & Dining',
  'Others',
]);

// ---------------------------------------------------------------------------
// Tool 1: searchTransactions
// ---------------------------------------------------------------------------

export interface SearchTransactionsOutput {
  query: string;
  matchCount: number;
  matchingTransactions: AgentTransaction[];
  totalSpent: number;
  totalIncome: number;
}

export function searchTransactions(
  transactions: unknown,
  query: unknown
): ToolResult<SearchTransactionsOutput> {
  if (typeof query !== 'string' || query.trim().length === 0) {
    return fail('Search query must be a non-empty string.', 'Example: "groceries" or "uber".');
  }
  const txList = sanitizeTransactions(transactions);
  if (txList.length === 0) {
    return fail(
      'No transaction data is available to search.',
      'Add transactions in the "Log Transaction" tab, or load the demo dataset.'
    );
  }
  const q = query.trim().toLowerCase();
  const matches = txList.filter(
    t =>
      (t.description && t.description.toLowerCase().includes(q)) ||
      (t.category && t.category.toLowerCase().includes(q))
  );
  return {
    ok: true,
    data: {
      query: query.trim(),
      matchCount: matches.length,
      matchingTransactions: matches.slice(0, 15),
      totalSpent: round2(sum(matches.filter(t => t.type === 'expense'))),
      totalIncome: round2(sum(matches.filter(t => t.type === 'income'))),
    },
  };
}

// ---------------------------------------------------------------------------
// Tool 2: analyzeCategoryBudget
// ---------------------------------------------------------------------------

export interface CategoryBudgetOutput {
  category: string;
  month: string;
  totalSpent: number;
  transactionCount: number;
  percentageOfBudget: number;
  percentageOfExpenses: number;
  status: 'no spending' | 'controlled' | 'significant' | 'dominant';
}

export function analyzeCategoryBudget(
  transactions: unknown,
  category: unknown,
  budgetLimit: unknown,
  selectedMonth: unknown
): ToolResult<CategoryBudgetOutput> {
  if (typeof category !== 'string' || category.trim().length === 0) {
    return fail('Category must be a non-empty string.', 'Example: "Food & Dining".');
  }
  if (!isValidAmount(budgetLimit)) {
    return fail('Budget limit must be a non-negative number.');
  }
  const month = typeof selectedMonth === 'string' ? selectedMonth : '';
  const txList = sanitizeTransactions(transactions);
  const monthTx = monthTransactions(txList, month);
  if (monthTx.length === 0) {
    return fail(
      `No transactions found for ${month || 'the selected month'}.`,
      'Check the selected month or add transactions first.'
    );
  }
  const cat = category.trim();
  const catExpenses = monthTx.filter(
    t => t.type === 'expense' && t.category.toLowerCase() === cat.toLowerCase()
  );
  const totalSpent = round2(sum(catExpenses));
  const allExpenses = sum(monthTx.filter(t => t.type === 'expense'));
  const pctBudget = budgetLimit > 0 ? round2((totalSpent / budgetLimit) * 100) : 0;
  const pctExpenses = allExpenses > 0 ? round2((totalSpent / allExpenses) * 100) : 0;
  const status =
    totalSpent === 0 ? 'no spending' : pctExpenses > 40 ? 'dominant' : pctExpenses > 20 ? 'significant' : 'controlled';
  return {
    ok: true,
    data: {
      category: cat,
      month,
      totalSpent,
      transactionCount: catExpenses.length,
      percentageOfBudget: pctBudget,
      percentageOfExpenses: pctExpenses,
      status,
    },
  };
}

// ---------------------------------------------------------------------------
// Tool 3: projectSavingsGrowth
// ---------------------------------------------------------------------------

export interface SavingsGrowthOutput {
  monthlyContribution: number;
  years: number;
  annualReturnPct: number;
  finalBalance: number;
  totalContributed: number;
  growthEarned: number;
  assumption: string;
  timeline: Array<{ year: number; total: number; contributed: number; growth: number }>;
}

export function projectSavingsGrowth(
  monthlyContribution: unknown,
  years: unknown,
  annualReturnPct: unknown = 7
): ToolResult<SavingsGrowthOutput> {
  if (!isValidAmount(monthlyContribution) || monthlyContribution <= 0) {
    return fail('Monthly contribution must be a positive number.', 'Example: 2000 (₹2,000/month).');
  }
  if (typeof years !== 'number' || !Number.isFinite(years) || years <= 0 || years > 60) {
    return fail('Years must be a number between 0 and 60.', 'Example: 10.');
  }
  const rate = typeof annualReturnPct === 'number' && Number.isFinite(annualReturnPct) ? annualReturnPct : 7;
  if (rate < 0 || rate > 15) {
    return fail(
      `An annual return of ${rate}% is outside the realistic 0–15% range this tool supports.`,
      'Historically diversified portfolios have averaged roughly 4–10% per year. Guaranteed high returns do not exist.'
    );
  }
  const monthlyRate = rate / 100 / 12;
  const months = Math.round(years * 12);
  let total = 0;
  let contributed = 0;
  const timeline: SavingsGrowthOutput['timeline'] = [];
  for (let m = 1; m <= months; m++) {
    total = (total + monthlyContribution) * (1 + monthlyRate);
    contributed += monthlyContribution;
    if (m % 12 === 0 || m === months) {
      timeline.push({
        year: round2(m / 12),
        total: Math.round(total),
        contributed: Math.round(contributed),
        growth: Math.round(total - contributed),
      });
    }
  }
  return {
    ok: true,
    data: {
      monthlyContribution,
      years,
      annualReturnPct: rate,
      finalBalance: Math.round(total),
      totalContributed: Math.round(contributed),
      growthEarned: Math.round(total - contributed),
      assumption: `Assumes a constant ${rate}% average annual return compounded monthly. Real returns vary and are not guaranteed.`,
      timeline,
    },
  };
}

// ---------------------------------------------------------------------------
// Tool 4: calculateGoalFeasibility
// ---------------------------------------------------------------------------

export interface GoalFeasibilityInput {
  targetAmount: number;
  timeframeMonths: number;
  transactions?: unknown;
  selectedMonth?: string;
  monthlyIncome?: number; // overrides ledger-derived income (e.g. from memory)
  monthlyExpenses?: number; // overrides ledger-derived expenses
  alreadySaved?: number;
}

export interface GoalFeasibilityOutput {
  targetAmount: number;
  timeframeMonths: number;
  alreadySaved: number;
  requiredPerMonth: number;
  requiredPerWeek: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  currentMonthlySurplus: number;
  verdict: 'feasible' | 'difficult' | 'unrealistic';
  utilizationOfSurplusPct: number | null;
  suggestedTimeframeMonths: number | null;
  explanation: string;
  dataSource: 'provided' | 'ledger' | 'mixed';
}

export function calculateGoalFeasibility(input: GoalFeasibilityInput): ToolResult<GoalFeasibilityOutput> {
  const { targetAmount, timeframeMonths } = input || ({} as GoalFeasibilityInput);
  if (!isValidAmount(targetAmount) || targetAmount <= 0) {
    return fail('Goal target amount must be a positive number.', 'Example: 20000 (₹20,000).');
  }
  if (
    typeof timeframeMonths !== 'number' ||
    !Number.isFinite(timeframeMonths) ||
    timeframeMonths <= 0 ||
    timeframeMonths > 600
  ) {
    return fail('Timeframe must be a positive number of months (max 600).', 'Example: 4 for four months.');
  }
  const alreadySaved = isValidAmount(input.alreadySaved) ? input.alreadySaved! : 0;

  // Derive income/expenses: explicit values win, otherwise use the ledger month.
  let monthlyIncome: number | null = isValidAmount(input.monthlyIncome) ? input.monthlyIncome! : null;
  let monthlyExpenses: number | null = isValidAmount(input.monthlyExpenses) ? input.monthlyExpenses! : null;
  let fromLedger = false;
  if (monthlyIncome === null || monthlyExpenses === null) {
    const txList = sanitizeTransactions(input.transactions);
    const month = input.selectedMonth || '';
    const monthTx = monthTransactions(txList, month);
    if (monthTx.length > 0) {
      fromLedger = true;
      if (monthlyIncome === null) monthlyIncome = sum(monthTx.filter(t => t.type === 'income'));
      if (monthlyExpenses === null) monthlyExpenses = sum(monthTx.filter(t => t.type === 'expense'));
    }
  }
  if (monthlyIncome === null || monthlyExpenses === null) {
    return fail(
      'Not enough data to assess this goal: no income/expense figures were provided and no transactions exist for the selected month.',
      'Tell me your monthly income and typical spending, or log some transactions first.'
    );
  }

  const remaining = Math.max(0, targetAmount - alreadySaved);
  const requiredPerMonth = round2(remaining / timeframeMonths);
  const surplus = round2(monthlyIncome - monthlyExpenses);

  let verdict: GoalFeasibilityOutput['verdict'];
  let utilization: number | null = null;
  if (remaining === 0) {
    verdict = 'feasible';
    utilization = 0;
  } else if (surplus <= 0) {
    verdict = 'unrealistic';
  } else {
    utilization = round2((requiredPerMonth / surplus) * 100);
    verdict = utilization <= 60 ? 'feasible' : utilization <= 100 ? 'difficult' : 'unrealistic';
  }

  const suggestedTimeframeMonths =
    verdict === 'unrealistic' && surplus > 0 ? Math.ceil(remaining / surplus) : null;

  const explanation =
    remaining === 0
      ? `You have already saved ${formatINR(alreadySaved)}, which covers the ${formatINR(targetAmount)} target.`
      : surplus <= 0
        ? `Your expenses (${formatINR(monthlyExpenses)}) meet or exceed your income (${formatINR(monthlyIncome)}), so there is currently no monthly surplus to save from. The goal is not achievable without increasing income or reducing spending.`
        : `You need to save ${formatINR(requiredPerMonth)}/month for ${timeframeMonths} month(s). Your current monthly surplus is ${formatINR(surplus)}, so the goal would use ${utilization}% of it.`;

  return {
    ok: true,
    data: {
      targetAmount,
      timeframeMonths,
      alreadySaved,
      requiredPerMonth,
      requiredPerWeek: round2(remaining / (timeframeMonths * 4.33)),
      monthlyIncome: round2(monthlyIncome),
      monthlyExpenses: round2(monthlyExpenses),
      currentMonthlySurplus: surplus,
      verdict,
      utilizationOfSurplusPct: utilization,
      suggestedTimeframeMonths,
      explanation,
      dataSource: fromLedger
        ? isValidAmount(input.monthlyIncome) || isValidAmount(input.monthlyExpenses)
          ? 'mixed'
          : 'ledger'
        : 'provided',
    },
  };
}

// ---------------------------------------------------------------------------
// Tool 5: createWeeklyBudgetPlan
// ---------------------------------------------------------------------------

export interface WeeklyBudgetPlanInput {
  transactions?: unknown;
  selectedMonth?: string;
  budgetLimit?: number;
  weeklySavingsTarget?: number;
}

export interface WeeklyBudgetPlanOutput {
  month: string;
  weeklyAllocations: Array<{
    category: string;
    monthlySpend: number;
    weeklyLimit: number;
    flexible: boolean;
    trimmedByPct: number;
  }>;
  totalWeeklyLimit: number;
  projectedWeeklySavings: number;
  sevenDayChallenge: Array<{ day: number; action: string; targetCategory: string }>;
  assumptions: string[];
}

export function createWeeklyBudgetPlan(input: WeeklyBudgetPlanInput): ToolResult<WeeklyBudgetPlanOutput> {
  const txList = sanitizeTransactions(input?.transactions);
  const month = input?.selectedMonth || '';
  const monthTx = monthTransactions(txList, month).filter(t => t.type === 'expense');
  if (monthTx.length === 0) {
    return fail(
      `No expense transactions found for ${month || 'the selected month'}, so a weekly budget cannot be grounded in real data.`,
      'Log some expenses first, or load the demo dataset.'
    );
  }
  const savingsTarget = isValidAmount(input.weeklySavingsTarget) ? input.weeklySavingsTarget! : 0;

  const byCategory: Record<string, number> = {};
  monthTx.forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });

  const WEEKS_PER_MONTH = 4.33;
  const flexibleWeeklyTotal = Object.entries(byCategory)
    .filter(([cat]) => FLEXIBLE_CATEGORIES.has(cat))
    .reduce((acc, [, amt]) => acc + amt / WEEKS_PER_MONTH, 0);

  // Trim flexible categories proportionally to hit the savings target (capped
  // at 30% so the plan stays realistic instead of performatively strict).
  const MAX_TRIM = 0.3;
  const desiredTrimPct =
    savingsTarget > 0 && flexibleWeeklyTotal > 0
      ? Math.min(MAX_TRIM, savingsTarget / flexibleWeeklyTotal)
      : 0;

  const weeklyAllocations = Object.entries(byCategory)
    .sort(([, a], [, b]) => b - a)
    .map(([category, monthlySpend]) => {
      const flexible = FLEXIBLE_CATEGORIES.has(category);
      const baseWeekly = monthlySpend / WEEKS_PER_MONTH;
      const trimmedByPct = flexible ? round2(desiredTrimPct * 100) : 0;
      return {
        category,
        monthlySpend: round2(monthlySpend),
        weeklyLimit: round2(baseWeekly * (flexible ? 1 - desiredTrimPct : 1)),
        flexible,
        trimmedByPct,
      };
    });

  const totalWeeklyLimit = round2(weeklyAllocations.reduce((acc, a) => acc + a.weeklyLimit, 0));
  const projectedWeeklySavings = round2(flexibleWeeklyTotal * desiredTrimPct);

  const topFlexible =
    weeklyAllocations.filter(a => a.flexible).sort((a, b) => b.monthlySpend - a.monthlySpend)[0]?.category ||
    'Food & Dining';

  const sevenDayChallenge: WeeklyBudgetPlanOutput['sevenDayChallenge'] = [
    { day: 1, action: `Write down every purchase today — awareness day. No spending change required.`, targetCategory: 'All' },
    { day: 2, action: `No-spend day for ${topFlexible}: find a free alternative.`, targetCategory: topFlexible },
    { day: 3, action: `Cook or prep meals at home instead of ordering.`, targetCategory: 'Food & Dining' },
    { day: 4, action: `Review subscriptions and cancel one you have not used in 30 days.`, targetCategory: 'Entertainment' },
    { day: 5, action: `Move whatever you saved so far this week into savings, even if it is small.`, targetCategory: 'Savings' },
    { day: 6, action: `Apply the 24-hour rule: park any non-essential purchase in a wishlist for a day.`, targetCategory: 'Shopping' },
    { day: 7, action: `Tally the week: compare actual spend vs the weekly limits and note one win.`, targetCategory: 'All' },
  ];

  const assumptions = [
    `Weekly figures use ${month} spending divided by ${WEEKS_PER_MONTH} weeks/month.`,
    'Fixed categories (rent, bills, healthcare, education) are never trimmed.',
    savingsTarget > 0
      ? `Flexible categories are trimmed by ${round2(desiredTrimPct * 100)}% (capped at 30%) toward your ${formatINR(savingsTarget)}/week savings target.`
      : 'No weekly savings target was set, so limits mirror current spending.',
  ];
  if (savingsTarget > 0 && projectedWeeklySavings < savingsTarget) {
    assumptions.push(
      `Honest note: even at the 30% trim cap, projected weekly savings (${formatINR(projectedWeeklySavings)}) fall short of the ${formatINR(savingsTarget)} target. The remainder must come from income or fixed costs.`
    );
  }

  return {
    ok: true,
    data: {
      month,
      weeklyAllocations,
      totalWeeklyLimit,
      projectedWeeklySavings,
      sevenDayChallenge,
      assumptions,
    },
  };
}

// ---------------------------------------------------------------------------
// Tool 6: detectRiskySpending
// ---------------------------------------------------------------------------

export interface RiskySpendingOutput {
  month: string;
  totalExpenses: number;
  totalIncome: number;
  overspending: boolean;
  largestAvoidableExpense: {
    category: string;
    totalSpent: number;
    estimatedAvoidable: number;
    avoidabilityWeight: number;
    evidence: AgentTransaction[];
  } | null;
  flags: string[];
}

export function detectRiskySpending(
  transactions: unknown,
  selectedMonth: unknown
): ToolResult<RiskySpendingOutput> {
  const month = typeof selectedMonth === 'string' ? selectedMonth : '';
  const txList = sanitizeTransactions(transactions);
  const monthTx = monthTransactions(txList, month);
  if (monthTx.length === 0) {
    return fail(
      `No transactions found for ${month || 'the selected month'}.`,
      'Add transactions or load the demo dataset first.'
    );
  }
  const expenses = monthTx.filter(t => t.type === 'expense');
  const totalExpenses = sum(expenses);
  const totalIncome = sum(monthTx.filter(t => t.type === 'income'));

  const byCategory: Record<string, number> = {};
  expenses.forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });

  let best: RiskySpendingOutput['largestAvoidableExpense'] = null;
  Object.entries(byCategory).forEach(([category, spent]) => {
    const weight = AVOIDABILITY_WEIGHTS[category] ?? 0.5;
    const avoidable = spent * weight;
    if (avoidable > 0 && (!best || avoidable > best.estimatedAvoidable)) {
      best = {
        category,
        totalSpent: round2(spent),
        estimatedAvoidable: round2(avoidable),
        avoidabilityWeight: weight,
        evidence: expenses
          .filter(t => t.category === category)
          .sort((a, b) => b.amount - a.amount)
          .slice(0, 5),
      };
    }
  });

  // Neutral, non-shaming observations: "high relative spending", never judgment.
  const flags: string[] = [];
  if (totalIncome > 0 && totalExpenses > totalIncome) {
    flags.push(`Spending (${formatINR(round2(totalExpenses))}) exceeds income (${formatINR(round2(totalIncome))}) this month.`);
  }
  Object.entries(byCategory).forEach(([category, spent]) => {
    const share = totalExpenses > 0 ? (spent / totalExpenses) * 100 : 0;
    if (share > 35 && (AVOIDABILITY_WEIGHTS[category] ?? 0.5) > 0) {
      flags.push(`${category} is ${share.toFixed(0)}% of monthly spending — high relative to other categories.`);
    }
  });
  const smallDiscretionary = expenses.filter(
    t => t.amount < 200 && FLEXIBLE_CATEGORIES.has(t.category)
  );
  if (smallDiscretionary.length >= 8) {
    flags.push(
      `${smallDiscretionary.length} small (under ₹200) discretionary purchases this month — together ${formatINR(round2(sum(smallDiscretionary)))}, a potentially reducible pattern.`
    );
  }

  return {
    ok: true,
    data: {
      month,
      totalExpenses: round2(totalExpenses),
      totalIncome: round2(totalIncome),
      overspending: totalIncome > 0 && totalExpenses > totalIncome,
      largestAvoidableExpense: best,
      flags,
    },
  };
}

// ---------------------------------------------------------------------------
// Tool 7: summarizeFinancialHealth
// ---------------------------------------------------------------------------

export interface FinancialHealthOutput {
  month: string;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRatePct: number | null;
  budgetLimit: number;
  budgetUsedPct: number | null;
  topExpenseCategories: Array<{ category: string; amount: number }>;
  status: 'surplus' | 'break-even' | 'deficit';
}

export function summarizeFinancialHealth(
  transactions: unknown,
  selectedMonth: unknown,
  budgetLimit: unknown
): ToolResult<FinancialHealthOutput> {
  const month = typeof selectedMonth === 'string' ? selectedMonth : '';
  const limit = isValidAmount(budgetLimit) ? budgetLimit : 0;
  const txList = sanitizeTransactions(transactions);
  const monthTx = monthTransactions(txList, month);
  if (monthTx.length === 0) {
    return fail(
      `No transactions found for ${month || 'the selected month'}.`,
      'Add transactions or load the demo dataset first.'
    );
  }
  const totalIncome = sum(monthTx.filter(t => t.type === 'income'));
  const totalExpenses = sum(monthTx.filter(t => t.type === 'expense'));
  const net = totalIncome - totalExpenses;

  const byCategory: Record<string, number> = {};
  monthTx
    .filter(t => t.type === 'expense')
    .forEach(t => {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    });

  return {
    ok: true,
    data: {
      month,
      totalIncome: round2(totalIncome),
      totalExpenses: round2(totalExpenses),
      netSavings: round2(net),
      savingsRatePct: totalIncome > 0 ? round2((net / totalIncome) * 100) : null,
      budgetLimit: limit,
      budgetUsedPct: limit > 0 ? round2((totalExpenses / limit) * 100) : null,
      topExpenseCategories: Object.entries(byCategory)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([category, amount]) => ({ category, amount: round2(amount) })),
      status: net > 0 ? 'surplus' : net === 0 ? 'break-even' : 'deficit',
    },
  };
}

// ---------------------------------------------------------------------------
// Tool 8: rememberUserProfile (agent memory)
// ---------------------------------------------------------------------------

export interface RememberProfileOutput {
  profile: UserProfile;
  updatedFields: string[];
}

export function rememberUserProfile(
  existing: UserProfile | null | undefined,
  updates: Partial<UserProfile> | null | undefined
): ToolResult<RememberProfileOutput> {
  if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
    return fail('Profile updates must be an object.', 'Example: { "monthlyIncome": 1200 }.');
  }
  const profile: UserProfile = { ...(existing || {}) };
  const updated: string[] = [];

  const numericFields: Array<keyof UserProfile> = [
    'monthlyIncome',
    'savingsTarget',
    'savingsTargetMonths',
    'weeklySpendLimit',
  ];
  for (const field of numericFields) {
    const v = (updates as any)[field];
    if (v !== undefined && v !== null) {
      if (!isValidAmount(v) || v > 100_000_000) {
        return fail(`"${String(field)}" must be a non-negative, realistic number (got: ${JSON.stringify(v)}).`);
      }
      (profile as any)[field] = round2(v);
      updated.push(String(field));
    }
  }
  if (updates.financialPriorities !== undefined) {
    if (
      !Array.isArray(updates.financialPriorities) ||
      updates.financialPriorities.some(p => typeof p !== 'string')
    ) {
      return fail('"financialPriorities" must be an array of strings.');
    }
    profile.financialPriorities = updates.financialPriorities.slice(0, 10);
    updated.push('financialPriorities');
  }
  if (updates.notes !== undefined) {
    if (typeof updates.notes !== 'string') return fail('"notes" must be a string.');
    profile.notes = updates.notes.slice(0, 500);
    updated.push('notes');
  }
  if (updated.length === 0) {
    return fail('No recognized profile fields were provided.',
      'Supported: monthlyIncome, savingsTarget, savingsTargetMonths, weeklySpendLimit, financialPriorities, notes.');
  }
  return { ok: true, data: { profile, updatedFields: updated } };
}

// ---------------------------------------------------------------------------
// Registry — single place the server and local agent mode dispatch through.
// ---------------------------------------------------------------------------

export interface ToolContext {
  transactions: unknown;
  selectedMonth: string;
  budgetLimit: number;
  userProfile?: UserProfile | null;
}

/** Execute a tool by name with model-supplied args, grounded in app context. */
export function executeTool(name: string, args: Record<string, any>, ctx: ToolContext): ToolResult<unknown> {
  switch (name) {
    case 'searchTransactions':
      return searchTransactions(ctx.transactions, args?.query);
    case 'analyzeCategoryBudget':
      return analyzeCategoryBudget(ctx.transactions, args?.category, ctx.budgetLimit, ctx.selectedMonth);
    case 'projectSavingsGrowth':
      return projectSavingsGrowth(args?.monthlyContribution, args?.years, args?.annualReturnPct ?? 7);
    case 'calculateGoalFeasibility':
      return calculateGoalFeasibility({
        targetAmount: args?.targetAmount,
        timeframeMonths: args?.timeframeMonths,
        transactions: ctx.transactions,
        selectedMonth: ctx.selectedMonth,
        monthlyIncome: args?.monthlyIncome ?? ctx.userProfile?.monthlyIncome,
        monthlyExpenses: args?.monthlyExpenses,
        alreadySaved: args?.alreadySaved,
      });
    case 'createWeeklyBudgetPlan':
      return createWeeklyBudgetPlan({
        transactions: ctx.transactions,
        selectedMonth: ctx.selectedMonth,
        budgetLimit: ctx.budgetLimit,
        weeklySavingsTarget: args?.weeklySavingsTarget,
      });
    case 'detectRiskySpending':
      return detectRiskySpending(ctx.transactions, ctx.selectedMonth);
    case 'summarizeFinancialHealth':
      return summarizeFinancialHealth(ctx.transactions, ctx.selectedMonth, ctx.budgetLimit);
    case 'rememberUserProfile':
      return rememberUserProfile(ctx.userProfile, args as Partial<UserProfile>);
    default:
      return fail(`Unknown tool: ${name}.`);
  }
}

export const TOOL_NAMES = [
  'searchTransactions',
  'analyzeCategoryBudget',
  'projectSavingsGrowth',
  'calculateGoalFeasibility',
  'createWeeklyBudgetPlan',
  'detectRiskySpending',
  'summarizeFinancialHealth',
  'rememberUserProfile',
] as const;
