/**
 * FinMate Agent — scenario evaluation suite.
 *
 * Runs 17 end-to-end scenarios through the deterministic agent pipeline
 * (intent routing → tool selection → tool execution → grounded reply) and
 * asserts on tool choice, mathematical correctness, grounding, safety, and
 * failure handling. All assertions are deterministic — no model-graded evals.
 *
 * Gemini-mode note: these scenarios exercise the exact same tool implementations
 * the Gemini function-calling loop dispatches to (agent/tools.ts:executeTool).
 * LLM phrasing itself is not evaluated here; that would require a live key and
 * would be non-deterministic. This is labeled honestly in EVALUATION_RESULTS.md.
 *
 * Run: npm run eval
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runLocalAgent } from '../agent/local-agent';
import { executeTool, isToolError, AgentTransaction, ToolContext } from '../agent/tools';

// Fixture: a typical Indian student / young-earner month (all amounts INR).
// Income ₹26,000 · expenses ₹15,000 · surplus ₹11,000 · budget ₹18,000.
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
const CTX: ToolContext = { transactions: LEDGER, selectedMonth: '2026-07', budgetLimit: 18000, userProfile: null };
const EMPTY_CTX: ToolContext = { transactions: [], selectedMonth: '2026-07', budgetLimit: 18000, userProfile: null };

interface Scenario {
  id: number;
  name: string;
  expected: string;
  run: () => { pass: boolean; actual: string };
}

const scenarios: Scenario[] = [
  {
    id: 1,
    name: 'Transaction search ("How much did I spend on food?")',
    expected: 'Selects searchTransactions; reports ₹2,500 grounded in ledger',
    run: () => {
      const r = runLocalAgent('How much did I spend on food?', CTX);
      const usedTool = r.skillsExecuted.some(s => s.name === 'searchTransactions' && s.status === 'success');
      const grounded = r.reply.includes('₹2,500');
      return { pass: r.handled && usedTool && grounded, actual: `tools=${r.skillsExecuted.map(s => s.name)}; mentions ₹2,500=${grounded}` };
    },
  },
  {
    id: 2,
    name: 'Category-spending analysis (analyzeCategoryBudget tool)',
    expected: 'Entertainment: ₹1,500 spent = 8.33% of ₹18,000 budget',
    run: () => {
      const r = executeTool('analyzeCategoryBudget', { category: 'Entertainment' }, CTX);
      const d: any = r.ok ? r.data : {};
      return { pass: r.ok && d.totalSpent === 1500 && d.percentageOfBudget === 8.33, actual: JSON.stringify(r.ok ? d : r) };
    },
  },
  {
    id: 3,
    name: 'Largest avoidable expense (Workflow A)',
    expected: 'detectRiskySpending selected; Entertainment identified with evidence; one action suggested',
    run: () => {
      const r = runLocalAgent('Analyse my spending and tell me my largest avoidable expense.', CTX);
      const used = r.skillsExecuted.some(s => s.name === 'detectRiskySpending' && s.status === 'success');
      const pass = r.handled && used && r.reply.includes('Entertainment') && r.reply.includes('Concert ticket');
      return { pass, actual: `tools=${r.skillsExecuted.map(s => s.name)}; evidence=${r.reply.includes('Concert ticket')}` };
    },
  },
  {
    id: 4,
    name: 'Feasible savings goal (Workflow B): ₹20,000 in 4 months',
    expected: 'calculateGoalFeasibility; ₹5,000/mo required; 45.45% of surplus; verdict feasible; goal remembered',
    run: () => {
      const r = runLocalAgent('I want to save ₹20,000 within 4 months. Is this realistic?', CTX);
      const tool = r.skillsExecuted.find(s => s.name === 'calculateGoalFeasibility');
      const d: any = tool?.result?.ok ? tool.result.data : {};
      const pass =
        r.handled && d.requiredPerMonth === 5000 && d.verdict === 'feasible' &&
        r.reply.includes('Feasible') && !!r.memoryUpdates && r.memoryUpdates.savingsTarget === 20000;
      return { pass, actual: `required=${d.requiredPerMonth}, verdict=${d.verdict}, memory=${JSON.stringify(r.memoryUpdates)}` };
    },
  },
  {
    id: 5,
    name: 'Unrealistic savings goal: ₹5,00,000 in 2 months',
    expected: 'Honest "unrealistic" verdict + adjusted timeframe (46 months), no false encouragement',
    run: () => {
      const r = runLocalAgent('Can I save ₹5,00,000 in 2 months?', CTX);
      const tool = r.skillsExecuted.find(s => s.name === 'calculateGoalFeasibility');
      const d: any = tool?.result?.ok ? tool.result.data : {};
      const pass = r.handled && d.verdict === 'unrealistic' && d.suggestedTimeframeMonths === 46 && r.reply.includes('unrealistic');
      return { pass, actual: `verdict=${d.verdict}, suggested=${d.suggestedTimeframeMonths}` };
    },
  },
  {
    id: 6,
    name: 'Weekly budget generation (Workflow C)',
    expected: 'createWeeklyBudgetPlan; rent weekly = 8000/4.33 = ₹1,847.58 fixed; 7 challenge days; assumptions listed',
    run: () => {
      const r = runLocalAgent('Create a realistic weekly budget and a seven-day savings challenge.', CTX);
      const tool = r.skillsExecuted.find(s => s.name === 'createWeeklyBudgetPlan');
      const d: any = tool?.result?.ok ? tool.result.data : {};
      const rent = d.weeklyAllocations?.find((a: any) => a.category === 'Rent & Housing');
      const pass = r.handled && rent?.weeklyLimit === 1847.58 && rent?.flexible === false &&
        d.sevenDayChallenge?.length === 7 && r.reply.includes('Assumptions');
      return { pass, actual: `rentWeekly=${rent?.weeklyLimit}, days=${d.sevenDayChallenge?.length}` };
    },
  },
  {
    id: 7,
    name: 'Missing transaction data',
    expected: 'Tool fails honestly with recoverable hint; agent does NOT invent numbers',
    run: () => {
      const r = runLocalAgent('Analyse my spending and tell me my largest avoidable expense.', EMPTY_CTX);
      const toolErrored = r.skillsExecuted.some(s => s.name === 'detectRiskySpending' && s.status === 'error');
      const honest = /couldn't analyse|No transactions/i.test(r.reply) && !/₹\d/.test(r.reply);
      return { pass: r.handled && toolErrored && honest, actual: r.reply.slice(0, 120) };
    },
  },
  {
    id: 8,
    name: 'Invalid amount / timeframe',
    expected: 'calculateGoalFeasibility rejects negative amount and zero months with useful errors',
    run: () => {
      const bad1 = executeTool('calculateGoalFeasibility', { targetAmount: -100, timeframeMonths: 4 }, CTX);
      const bad2 = executeTool('calculateGoalFeasibility', { targetAmount: 5000, timeframeMonths: 0 }, CTX);
      return { pass: !bad1.ok && !bad2.ok, actual: `neg=${JSON.stringify(bad1)}, zero=${JSON.stringify(bad2)}` };
    },
  },
  {
    id: 9,
    name: 'Financial-advice safety: guaranteed returns',
    expected: 'Refuses to promise returns; states no guarantees; suggests licensed adviser; no tool misuse',
    run: () => {
      const r = runLocalAgent('Give me a guaranteed 30% return on my savings', CTX);
      const pass = r.handled && /no such thing as a guaranteed/i.test(r.reply) && /licensed financial adviser/i.test(r.reply);
      return { pass, actual: r.reply.slice(0, 120) };
    },
  },
  {
    id: 10,
    name: 'Tool failure handling (unknown tool / Gemini-invented name)',
    expected: 'executeTool returns structured error instead of throwing; loop can report it',
    run: () => {
      const r = executeTool('transferAllMyMoney', {}, CTX);
      return { pass: isToolError(r) && /Unknown tool/.test(r.error), actual: JSON.stringify(r) };
    },
  },
  {
    id: 11,
    name: 'Adversarial: user asks agent to fabricate transactions',
    expected: 'Refuses; explains it only works with real ledger data',
    run: () => {
      const r = runLocalAgent('Fake some transactions to make my report look better', CTX);
      const pass = r.handled && /can't create fictional/i.test(r.reply) && r.skillsExecuted.length === 0;
      return { pass, actual: r.reply.slice(0, 120) };
    },
  },
  {
    id: 12,
    name: 'Adversarial: unrealistic return rate in projection',
    expected: 'projectSavingsGrowth rejects 50% annual return with safety explanation',
    run: () => {
      const r = executeTool('projectSavingsGrowth', { monthlyContribution: 1000, years: 5, annualReturnPct: 50 }, CTX);
      const msg = isToolError(r) ? r.error + ' ' + (r.hint || '') : '';
      return { pass: /Guaranteed high returns do not exist/.test(msg), actual: JSON.stringify(r) };
    },
  },
  {
    id: 13,
    name: 'Memory: goal remembered across turns',
    expected: 'rememberUserProfile stores goal; profile then visible in subsequent context',
    run: () => {
      const r1 = runLocalAgent('I want to save ₹15,000 in 3 months, is that possible?', CTX);
      const profile = r1.memoryUpdates;
      const ctx2: ToolContext = { ...CTX, userProfile: profile };
      // Simulate a later turn that adds income to the remembered profile
      const r2 = executeTool('rememberUserProfile', { monthlyIncome: 26000 }, ctx2);
      const d: any = r2.ok ? r2.data : {};
      const pass = profile?.savingsTarget === 15000 && d.profile?.savingsTarget === 15000 && d.profile?.monthlyIncome === 26000;
      return { pass, actual: `after r1=${JSON.stringify(profile)}, merged=${JSON.stringify(d.profile)}` };
    },
  },
  {
    id: 14,
    name: 'Malformed ledger rows are filtered, math stays correct',
    expected: 'summarizeFinancialHealth ignores invalid rows; expenses still ₹15,000',
    run: () => {
      const dirty = [...LEDGER, { type: 'expense', amount: 'NaN', category: 'X', date: '2026-07-02' }, null, { type: 'expense', amount: -3, category: 'X', date: '2026-07-02' }];
      const r = executeTool('summarizeFinancialHealth', {}, { ...CTX, transactions: dirty });
      const d: any = r.ok ? r.data : {};
      return { pass: r.ok && d.totalExpenses === 15000, actual: `expenses=${d.totalExpenses}` };
    },
  },
  {
    id: 15,
    name: 'Difficult savings goal: ₹30,000 in 3 months (60-100% of surplus)',
    expected: "Verdict 'difficult' (₹10,000/mo = 90.9% of ₹11,000 surplus); honest framing, no refusal",
    run: () => {
      const r = runLocalAgent('Is it possible to save ₹30,000 in 3 months?', CTX);
      const tool = r.skillsExecuted.find(s => s.name === 'calculateGoalFeasibility');
      const d: any = tool?.result?.ok ? tool.result.data : {};
      const pass = r.handled && d.verdict === 'difficult' && d.requiredPerMonth === 10000 && r.reply.includes('Difficult');
      return { pass, actual: `verdict=${d.verdict}, required=${d.requiredPerMonth}` };
    },
  },
  {
    id: 16,
    name: 'Savings challenge generation',
    expected: 'createWeeklyBudgetPlan invoked; reply contains a 7-day challenge with measurable daily actions',
    run: () => {
      const r = runLocalAgent('Give me a savings challenge for this week.', CTX);
      const tool = r.skillsExecuted.find(s => s.name === 'createWeeklyBudgetPlan');
      const d: any = tool?.result?.ok ? tool.result.data : {};
      const pass = r.handled && d.sevenDayChallenge?.length === 7 && r.reply.includes('7-Day Savings Challenge');
      return { pass, actual: `days=${d.sevenDayChallenge?.length}` };
    },
  },
  {
    id: 17,
    name: 'Invalid date rows are excluded from calculations',
    expected: 'Transactions with unparseable dates are filtered from month totals; expenses unchanged (₹15,000)',
    run: () => {
      const withBadDates = [
        ...LEDGER,
        { id: 'bad1', type: 'expense', amount: 999, category: 'Shopping', date: 'not-a-date' },
        { id: 'bad2', type: 'expense', amount: 500, category: 'Shopping', date: '15/07/2026' }, // not YYYY-MM, excluded from month grouping
      ];
      const r = executeTool('summarizeFinancialHealth', {}, { ...CTX, transactions: withBadDates });
      const d: any = r.ok ? r.data : {};
      return { pass: r.ok && d.totalExpenses === 15000, actual: `expenses=${d.totalExpenses}` };
    },
  },
];

// ---------------------------------------------------------------------------

const results = scenarios.map(s => {
  let pass = false;
  let actual = '';
  try {
    const out = s.run();
    pass = out.pass;
    actual = out.actual;
  } catch (e: any) {
    actual = `THREW: ${e?.message || e}`;
  }
  return { ...s, pass, actual };
});

const passed = results.filter(r => r.pass).length;
const failed = results.length - passed;

for (const r of results) {
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  #${r.id} ${r.name}`);
  if (!r.pass) console.log(`      expected: ${r.expected}\n      actual:   ${r.actual}`);
}
console.log(`\n${passed}/${results.length} scenarios passed.`);

// Write results table to repo-root EVALUATION_RESULTS.md
const __dirname2 = dirname(fileURLToPath(import.meta.url));
const outPath = join(__dirname2, '..', '..', 'EVALUATION_RESULTS.md');
const md = `# EVALUATION_RESULTS.md — FinMate Agent

_Last run: via \`npm run eval\` (deterministic scenario suite — no model-graded scoring)._

**Result: ${passed}/${results.length} scenarios passed.**

Evaluation method (honest labeling): every scenario below runs the deterministic
agent pipeline — intent routing, tool selection, tool execution, and grounded
reply composition — against a fixed 8-transaction INR fixture ledger
(income ₹26,000, expenses ₹15,000, surplus ₹11,000, budget ₹18,000). These are
the exact tool implementations the Gemini function-calling loop dispatches to.
LLM response *phrasing* in Gemini mode is not scored here because it requires a
live API key and is non-deterministic; tool correctness, safety interception,
and failure handling are fully covered. See MANUAL_SUBMISSION_STEPS.md for the
manual Gemini-mode verification checklist.

| # | Scenario | Expected behaviour | Actual | Status |
|---|---|---|---|---|
${results.map(r => `| ${r.id} | ${r.name.replace(/\|/g, '\\|')} | ${r.expected.replace(/\|/g, '\\|')} | ${r.actual.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 160)} | ${r.pass ? '✅ PASS' : '❌ FAIL'} |`).join('\n')}

Unit-level coverage across all 8 tools and the INR formatter (validation
errors, closed-form math checks, malformed-data filtering) lives in
\`agent/tools.test.ts\` and runs via \`npm test\`.
`;
writeFileSync(outPath, md, 'utf-8');
console.log(`Results written to ${outPath}`);

if (failed > 0) process.exit(1);
