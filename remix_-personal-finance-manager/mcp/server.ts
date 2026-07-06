/**
 * FinMate MCP Server — exposes the 8 deterministic FinMate financial tools
 * over the Model Context Protocol (stdio transport).
 *
 * Design: this server is a thin protocol adapter. All financial logic lives in
 * agent/tools.ts — the exact same module the in-app Gemini agent loop and the
 * local deterministic agent execute. Any MCP client (Gemini CLI, Claude,
 * Antigravity, etc.) therefore gets tool behavior that is bit-for-bit
 * identical to the app, covered by the same unit tests and eval suite.
 *
 * Data source: the ledger is read once at startup from FINMATE_DATA_FILE
 * (JSON produced by the app's "Data Backup" export, or the bundled demo
 * dataset). The server never mutates the file; rememberUserProfile keeps the
 * profile in memory for the lifetime of the session only.
 *
 * Run:  npm run mcp
 * Env:  FINMATE_DATA_FILE  path to backup/demo JSON (default: mcp/demo-data.json)
 *       FINMATE_MONTH      active month YYYY-MM (default: latest month in data)
 *       FINMATE_BUDGET     monthly budget limit (default: value in data file or 2000)
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { executeTool, AgentTransaction, ToolContext, UserProfile } from '../agent/tools';

const __dirname2 = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Load ledger context (read-only)
// ---------------------------------------------------------------------------

interface DataFile {
  transactions?: AgentTransaction[];
  budgetLimit?: number;
  selectedMonth?: string;
}

function loadContext(): ToolContext {
  const file = process.env.FINMATE_DATA_FILE || join(__dirname2, 'demo-data.json');
  let parsed: DataFile | AgentTransaction[] = {};
  try {
    parsed = JSON.parse(readFileSync(file, 'utf-8'));
  } catch (e: any) {
    // Fail loudly on stderr (stdout is reserved for the MCP protocol).
    console.error(`[finmate-mcp] Could not read data file "${file}": ${e?.message}. Starting with an empty ledger.`);
  }
  // Accept either the app's backup shape {transactions, budgetLimit} or a bare array.
  const transactions = Array.isArray(parsed) ? parsed : parsed.transactions || [];
  const budgetLimit = Number(process.env.FINMATE_BUDGET) ||
    (!Array.isArray(parsed) && typeof parsed.budgetLimit === 'number' ? parsed.budgetLimit : 2000);

  // Default active month = the most recent month present in the ledger, so the
  // demo dataset "just works" regardless of when the server is started.
  const months = transactions
    .map(t => (typeof t?.date === 'string' ? t.date.slice(0, 7) : ''))
    .filter(m => /^\d{4}-\d{2}$/.test(m))
    .sort();
  const selectedMonth =
    process.env.FINMATE_MONTH ||
    (!Array.isArray(parsed) && parsed.selectedMonth) ||
    months[months.length - 1] ||
    '';

  console.error(`[finmate-mcp] Loaded ${transactions.length} transactions from ${file}; month=${selectedMonth}, budget=${budgetLimit}`);
  return { transactions, selectedMonth, budgetLimit, userProfile: null };
}

const ctx = loadContext();
// Session-scoped agent memory (rememberUserProfile writes here, not to disk).
let sessionProfile: UserProfile | null = null;

// ---------------------------------------------------------------------------
// Tool declarations — JSON Schema mirrors of the app's Gemini declarations.
// ---------------------------------------------------------------------------

const num = (description: string) => ({ type: 'number', description });
const str = (description: string) => ({ type: 'string', description });

const TOOLS = [
  {
    name: 'searchTransactions',
    description: "Search the user's transaction ledger for descriptions, keywords, or categories matching a query. Returns matches plus expense/income totals.",
    inputSchema: {
      type: 'object',
      properties: { query: str("Word, description, or category to search for (e.g. 'grocery', 'uber').") },
      required: ['query'],
    },
  },
  {
    name: 'analyzeCategoryBudget',
    description: 'Analyze total spending and transaction count for one category in the active month vs the overall budget limit.',
    inputSchema: {
      type: 'object',
      properties: { category: str("Exact category to analyze (e.g. 'Food & Dining', 'Entertainment').") },
      required: ['category'],
    },
  },
  {
    name: 'projectSavingsGrowth',
    description: 'Project compound savings growth with monthly contributions over N years at an assumed annual return (0-15%; higher rates are rejected as unrealistic).',
    inputSchema: {
      type: 'object',
      properties: {
        monthlyContribution: num('Money added every month (e.g. 200).'),
        years: num('Projection period in years (e.g. 10).'),
        annualReturnPct: num('Assumed average annual return %, default 7, max 15.'),
      },
      required: ['monthlyContribution', 'years'],
    },
  },
  {
    name: 'calculateGoalFeasibility',
    description: "Judge whether saving a target amount within a timeframe is feasible, difficult, or unrealistic, grounded in the ledger's real income/expenses.",
    inputSchema: {
      type: 'object',
      properties: {
        targetAmount: num('Goal amount to save (e.g. 2000).'),
        timeframeMonths: num('Months available to reach the goal (e.g. 4).'),
        monthlyIncome: num('Optional: override monthly income if different from the ledger.'),
        monthlyExpenses: num('Optional: override monthly expenses.'),
        alreadySaved: num('Optional: amount already saved toward the goal.'),
      },
      required: ['targetAmount', 'timeframeMonths'],
    },
  },
  {
    name: 'createWeeklyBudgetPlan',
    description: "Build weekly per-category spending limits from the active month's real data, plus a 7-day savings challenge. Fixed costs (rent, bills) are never trimmed.",
    inputSchema: {
      type: 'object',
      properties: {
        weeklySavingsTarget: num('Optional weekly savings target in dollars; flexible categories are trimmed (max 30%) toward it.'),
      },
    },
  },
  {
    name: 'detectRiskySpending',
    description: 'Detect overspending flags and the single largest avoidable expense category, with evidence transactions from the ledger.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'summarizeFinancialHealth',
    description: 'Summarize the active month: income, expenses, net savings, savings rate, budget usage, top categories.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'rememberUserProfile',
    description: 'Persist durable user facts to session memory (monthly income, savings target and months, weekly spend limit, priorities, notes).',
    inputSchema: {
      type: 'object',
      properties: {
        monthlyIncome: num("User's stated monthly income."),
        savingsTarget: num('Savings goal amount.'),
        savingsTargetMonths: num('Months to reach the savings goal.'),
        weeklySpendLimit: num('Self-imposed weekly spending cap.'),
        financialPriorities: { type: 'array', items: { type: 'string' }, description: 'Ranked financial priorities.' },
        notes: str('Short free-form fact worth remembering.'),
      },
    },
  },
];

// ---------------------------------------------------------------------------
// Server wiring
// ---------------------------------------------------------------------------

const server = new Server(
  { name: 'finmate-tools', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async req => {
  const name = req.params.name;
  const args = (req.params.arguments || {}) as Record<string, any>;
  const result = executeTool(name, args, { ...ctx, userProfile: sessionProfile });

  // Keep session memory in sync when the memory tool succeeds.
  if (name === 'rememberUserProfile' && result.ok) {
    sessionProfile = (result.data as { profile: UserProfile }).profile;
  }

  // MCP convention: report tool-level failures via isError with a readable
  // message, so client agents can recover instead of crashing.
  return {
    content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    isError: !result.ok,
  };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[finmate-mcp] FinMate MCP server ready on stdio (8 tools).');
}

main().catch(err => {
  console.error('[finmate-mcp] Fatal:', err);
  process.exit(1);
});
