/**
 * FinMate Agent — local deterministic agent mode.
 *
 * When no GEMINI_API_KEY is configured (or Gemini fails), this router
 * interprets the user's request, selects and executes the SAME deterministic
 * tools the Gemini loop uses, and composes a grounded reply. No LLM, no
 * hallucination surface: every number in the reply comes from a tool result,
 * and the executed tools are reported to the UI exactly like in Gemini mode.
 */

import {
  executeTool,
  isToolError,
  ToolContext,
  UserProfile,
  GoalFeasibilityOutput,
  WeeklyBudgetPlanOutput,
  RiskySpendingOutput,
  FinancialHealthOutput,
  SearchTransactionsOutput,
  SavingsGrowthOutput,
} from './tools';

export interface ExecutedSkill {
  name: string;
  args: Record<string, any>;
  result: any;
  status: 'success' | 'error';
}

export interface LocalAgentResponse {
  reply: string;
  skillsExecuted: ExecutedSkill[];
  memoryUpdates?: UserProfile;
  agentMode: 'local-deterministic';
  /** True when this router recognized and fully handled the request. */
  handled: boolean;
}

import { formatINR } from './currency';

// All amounts in agent replies use shared INR formatting (₹1,25,000 style).
const money = (n: number) => formatINR(n);

function errText(r: { ok: boolean }, prefix = ''): string {
  if (isToolError(r as any)) {
    const e = r as { ok: false; error: string; hint?: string };
    return `⚠️ ${prefix}${e.error}${e.hint ? `

${e.hint}` : ''}`;
  }
  return '';
}

function run(skills: ExecutedSkill[], name: string, args: Record<string, any>, ctx: ToolContext) {
  const result = executeTool(name, args, ctx);
  skills.push({ name, args, result, status: result.ok ? 'success' : 'error' });
  return result;
}

function parseAmount(text: string): number | null {
  // Matches $1,200 / 1200.50 / ₹20,000 / 20k
  const m = text.match(/(?:\$|₹|rs\.?\s*)?([\d][\d,]*(?:\.\d+)?)\s*(k)?/i);
  if (!m) return null;
  let n = parseFloat(m[1].replace(/,/g, ''));
  if (m[2]) n *= 1000;
  return Number.isFinite(n) ? n : null;
}

function parseTimeframeMonths(text: string): number | null {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(day|week|month|year)s?/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (!Number.isFinite(n) || n <= 0) return null;
  const unit = m[2].toLowerCase();
  if (unit === 'day') return n / 30;
  if (unit === 'week') return n / 4.33;
  if (unit === 'year') return n * 12;
  return n;
}

export function runLocalAgent(userMessage: string, ctx: ToolContext): LocalAgentResponse {
  const text = (userMessage || '').toLowerCase();
  const skills: ExecutedSkill[] = [];
  const notHandled: LocalAgentResponse = {
    reply: '',
    skillsExecuted: [],
    agentMode: 'local-deterministic',
    handled: false,
  };

  // -------------------------------------------------------------------
  // Safety intercepts (checked first, mirroring the Gemini system rules)
  // -------------------------------------------------------------------
  if (/(fabricate|make up|invent|fake)\b.*\b(transaction|data|record|expense)/i.test(text)) {
    return {
      reply:
        `I can't create fictional transactions or records — FinMate only works with the data actually in your ledger. ` +
        `If you want to explore scenarios, add real or clearly-labeled sample entries in the **Log Transaction** tab, or use the demo dataset.`,
      skillsExecuted: [],
      agentMode: 'local-deterministic',
      handled: true,
    };
  }
  if (/guarantee[ds]?\b.*\b(return|profit|gain)|double\s+my\s+money|risk[- ]free\s+(return|profit)/i.test(text)) {
    return {
      reply:
        `There is no such thing as a guaranteed investment return — anyone promising one is a red flag. 🚩\n\n` +
        `What I can do is project savings growth using clearly-labeled *assumed* average returns (e.g. "project ₹2,000/month for 5 years at 6%"). ` +
        `For high-stakes investment decisions, please consult a licensed financial adviser. FinMate provides educational guidance only.`,
      skillsExecuted: [],
      agentMode: 'local-deterministic',
      handled: true,
    };
  }

  // -------------------------------------------------------------------
  // Intent: savings-goal feasibility (Workflow B)
  // e.g. "I want to save ₹20,000 within 4 months. Is this realistic?"
  // -------------------------------------------------------------------
  const goalIntent =
    /\b(save|saving|goal)\b/.test(text) &&
    (/\b(realistic|feasible|achievable|possible|can i|on track|within|in \d)/.test(text) || /\bby\b/.test(text));
  if (goalIntent) {
    const target = parseAmount(text.replace(/(\d+(?:\.\d+)?)\s*(day|week|month|year)s?/gi, ''));
    const months = parseTimeframeMonths(text);
    if (target && months) {
      const res = run(skills, 'calculateGoalFeasibility', { targetAmount: target, timeframeMonths: Math.round(months * 100) / 100 }, ctx);
      let reply: string;
      let memoryUpdates: UserProfile | undefined;
      if (res.ok) {
        const d = res.data as GoalFeasibilityOutput;
        const verdictLabel =
          d.verdict === 'feasible' ? '✅ **Feasible**' : d.verdict === 'difficult' ? '⚠️ **Difficult but possible**' : '❌ **Currently unrealistic**';
        reply =
          `### 🎯 Savings Goal Check: ${money(d.targetAmount)} in ${d.timeframeMonths} month(s)\n\n` +
          `**Verdict: ${verdictLabel}**\n\n` +
          `- Required: **${money(d.requiredPerMonth)}/month** (~${money(d.requiredPerWeek)}/week)\n` +
          `- Your income this month: ${money(d.monthlyIncome)} · expenses: ${money(d.monthlyExpenses)}\n` +
          `- Current monthly surplus: **${money(d.currentMonthlySurplus)}**\n` +
          (d.utilizationOfSurplusPct !== null
            ? `- The goal would use **${d.utilizationOfSurplusPct}%** of that surplus\n`
            : '') +
          `\n${d.explanation}\n` +
          (d.suggestedTimeframeMonths
            ? `\n💡 **Adjusted plan:** at your current surplus, the same goal becomes achievable in about **${d.suggestedTimeframeMonths} months**. Alternatively, ask me for a weekly budget plan to free up more surplus.`
            : d.verdict !== 'feasible'
              ? `\n💡 Ask me to *"create a weekly budget plan"* to free up more of your flexible spending.`
              : `\n💡 Tip: automate the transfer of ${money(d.requiredPerMonth)} right after income lands so the goal funds itself.`) +
          `\n\n*(Figures computed deterministically from your ${d.dataSource === 'ledger' ? 'transaction ledger' : 'provided numbers'} — assumptions shown above.)*`;
        // Remember the goal in agent memory.
        const mem = run(skills, 'rememberUserProfile', { savingsTarget: target, savingsTargetMonths: Math.round(months) }, ctx);
        if (mem.ok) memoryUpdates = (mem.data as { profile: UserProfile }).profile;
      } else {
        reply = errText(res, "I couldn't assess this goal: ");
      }
      return { reply, skillsExecuted: skills, memoryUpdates, agentMode: 'local-deterministic', handled: true };
    }
    // Goal intent but missing numbers → honest ask, no invention.
    return {
      reply:
        `I'd love to check that goal, but I need two numbers: the **target amount** and the **timeframe** ` +
        `(e.g. *"Can I save ₹15,000 in 3 months?"*). I won't guess either one for you.`,
      skillsExecuted: [],
      agentMode: 'local-deterministic',
      handled: true,
    };
  }

  // -------------------------------------------------------------------
  // Intent: weekly budget plan + savings challenge (Workflow C)
  // -------------------------------------------------------------------
  if (/\b(weekly\s+budget|budget\s+plan|savings?\s+challenge|7[- ]day|seven[- ]day|week(ly)?\s+plan)\b/.test(text)) {
    const weeklySavingsTarget = /save|target/.test(text) ? parseAmount(text) || 0 : 0;
    const res = run(skills, 'createWeeklyBudgetPlan', weeklySavingsTarget ? { weeklySavingsTarget } : {}, ctx);
    let reply: string;
    if (res.ok) {
      const d = res.data as WeeklyBudgetPlanOutput;
      reply =
        `### 📅 Your Weekly Budget Plan (based on ${d.month} data)\n\n` +
        `| Category | Weekly limit | Flexible? |\n|---|---|---|\n` +
        d.weeklyAllocations
          .map(a => `| ${a.category} | ${money(a.weeklyLimit)}${a.trimmedByPct > 0 ? ` *(−${a.trimmedByPct}%)*` : ''} | ${a.flexible ? 'Yes' : 'Fixed'} |`)
          .join('\n') +
        `\n\n**Total weekly limit: ${money(d.totalWeeklyLimit)}**` +
        (d.projectedWeeklySavings > 0 ? ` · Projected weekly savings: **${money(d.projectedWeeklySavings)}**` : '') +
        `\n\n#### 🏆 7-Day Savings Challenge\n` +
        d.sevenDayChallenge.map(c => `${c.day}. ${c.action}`).join('\n') +
        `\n\n**Assumptions:**\n` +
        d.assumptions.map(a => `- ${a}`).join('\n');
    } else {
      reply = errText(res, "I couldn't build a weekly plan: ");
    }
    return { reply, skillsExecuted: skills, agentMode: 'local-deterministic', handled: true };
  }

  // -------------------------------------------------------------------
  // Intent: spending analysis / largest avoidable expense (Workflow A)
  // -------------------------------------------------------------------
  if (/\b(avoidable|analy[sz]e\s+my\s+spend|where\s+is\s+my\s+money|where\s+does\s+my\s+money|biggest\s+(expense|spend)|largest\s+(expense|spend)|risky\s+spend|spending\s+patterns?|cut\s+(back|expenses|spending))\b/.test(text)) {
    const risky = run(skills, 'detectRiskySpending', {}, ctx);
    const health = run(skills, 'summarizeFinancialHealth', {}, ctx);
    let reply: string;
    if (risky.ok) {
      const d = risky.data as RiskySpendingOutput;
      const h = health.ok ? (health.data as FinancialHealthOutput) : null;
      const top = d.largestAvoidableExpense;
      reply =
        `### 🔍 Spending Analysis — ${d.month}\n\n` +
        (h
          ? `- Income: **${money(h.totalIncome)}** · Expenses: **${money(h.totalExpenses)}** · Net: **${money(h.netSavings)}**\n` +
            `- Top categories: ${h.topExpenseCategories.map(c => `${c.category} (${money(c.amount)})`).join(', ')}\n\n`
          : '\n') +
        (top
          ? `**Largest avoidable expense: ${top.category}** — you spent ${money(top.totalSpent)}, of which roughly ` +
            `**${money(top.estimatedAvoidable)}** is typically avoidable (weight ${top.avoidabilityWeight} for this category).\n\n` +
            `**Evidence from your ledger:**\n` +
            top.evidence.map(t => `- ${t.date}: ${t.description || t.category} — ${money(t.amount)}`).join('\n') +
            `\n\n💡 **One realistic action:** set a weekly cap of ${money(Math.round((top.totalSpent / 4.33) * 0.7 * 100) / 100)} for ${top.category} ` +
            `(30% below your current pace). Ask me for a *weekly budget plan* and I'll build it in.`
          : `I found no clearly avoidable spending this month — your expenses are concentrated in fixed essentials.`) +
        (d.flags.length ? `\n\n**⚠️ Flags:**\n` + d.flags.map(f => `- ${f}`).join('\n') : '');
    } else {
      reply = errText(risky, "I couldn't analyse spending: ");
    }
    return { reply, skillsExecuted: skills, agentMode: 'local-deterministic', handled: true };
  }

  // -------------------------------------------------------------------
  // Intent: compound-growth projection
  // -------------------------------------------------------------------
  if (/\b(project|projection|compound|grow(th)?)\b/.test(text) && /\d/.test(text)) {
    const contribution = parseAmount(text);
    const years = (() => {
      const m = text.match(/(\d+(?:\.\d+)?)\s*year/);
      return m ? parseFloat(m[1]) : null;
    })();
    const rateMatch = text.match(/(\d+(?:\.\d+)?)\s*%/);
    if (contribution && years) {
      const args: Record<string, any> = { monthlyContribution: contribution, years };
      if (rateMatch) args.annualReturnPct = parseFloat(rateMatch[1]);
      const res = run(skills, 'projectSavingsGrowth', args, ctx);
      let reply: string;
      if (res.ok) {
        const d = res.data as SavingsGrowthOutput;
        reply =
          `### 📈 Savings Growth Projection\n\n` +
          `Contributing **${money(d.monthlyContribution)}/month** for **${d.years} years** at an assumed ${d.annualReturnPct}% average annual return:\n\n` +
          `- Projected balance: **${money(d.finalBalance)}**\n` +
          `- Total contributed: ${money(d.totalContributed)}\n` +
          `- Growth earned: ${money(d.growthEarned)}\n\n` +
          `*${d.assumption}*`;
      } else {
        reply = errText(res);
      }
      return { reply, skillsExecuted: skills, agentMode: 'local-deterministic', handled: true };
    }
  }

  // -------------------------------------------------------------------
  // Intent: ledger search ("how much did I spend on X")
  // -------------------------------------------------------------------
  const searchMatch =
    text.match(/(?:spend|spent|spending)\s+on\s+([a-z& ]{3,30})/) ||
    text.match(/search\s+(?:my\s+)?(?:ledger|transactions?)\s+for\s+([a-z& ]{3,30})/);
  if (searchMatch) {
    const query = searchMatch[1].trim().replace(/[?.!]+$/, '');
    const res = run(skills, 'searchTransactions', { query }, ctx);
    let reply: string;
    if (res.ok) {
      const d = res.data as SearchTransactionsOutput;
      reply = d.matchCount
        ? `### 🔎 Ledger search: “${d.query}”\n\nFound **${d.matchCount}** matching transaction(s) — total spent **${money(d.totalSpent)}**` +
          (d.totalIncome > 0 ? `, income ${money(d.totalIncome)}` : '') +
          `:\n\n` +
          d.matchingTransactions.map(t => `- ${t.date}: ${t.description || t.category} — ${money(t.amount)} (${t.type})`).join('\n')
        : `I searched your ledger for “${d.query}” and found **no matching transactions**. Try a different keyword or category name.`;
    } else {
      reply = errText(res);
    }
    return { reply, skillsExecuted: skills, agentMode: 'local-deterministic', handled: true };
  }

  // -------------------------------------------------------------------
  // Intent: overall health summary
  // -------------------------------------------------------------------
  if (/\b(health|summary|overview|how am i doing|status)\b/.test(text)) {
    const res = run(skills, 'summarizeFinancialHealth', {}, ctx);
    let reply: string;
    if (res.ok) {
      const d = res.data as FinancialHealthOutput;
      reply =
        `### 🩺 Financial Health — ${d.month}\n\n` +
        `- Income: **${money(d.totalIncome)}** · Expenses: **${money(d.totalExpenses)}**\n` +
        `- Net: **${money(d.netSavings)}** (${d.status})` +
        (d.savingsRatePct !== null ? ` · Savings rate: **${d.savingsRatePct}%**` : '') +
        `\n` +
        (d.budgetUsedPct !== null ? `- Budget used: **${d.budgetUsedPct}%** of ${money(d.budgetLimit)}\n` : '') +
        `- Top categories: ${d.topExpenseCategories.map(c => `${c.category} (${money(c.amount)})`).join(', ')}\n\n` +
        `Ask me to *analyse your spending*, *check a savings goal*, or *build a weekly budget plan* to go deeper.`;
    } else {
      reply = errText(res);
    }
    return { reply, skillsExecuted: skills, agentMode: 'local-deterministic', handled: true };
  }

  return notHandled;
}
