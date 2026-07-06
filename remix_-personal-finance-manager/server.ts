import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { executeTool, ToolContext, UserProfile } from "./agent/tools";
import { runLocalAgent, ExecutedSkill } from "./agent/local-agent";

dotenv.config();

// Helper function to call Gemini API with exponential backoff on retryable failures (e.g. 503, 429)
async function generateContentWithRetry(
  aiClient: any,
  options: { model: string; contents: any; config?: any },
  retries = 4,
  delayMs = 1500
): Promise<any> {
  if (!aiClient) {
    throw new Error("Gemini AI client is not initialized");
  }

  // Set up model fallback chain to ensure high availability when primary models face heavy traffic
  const modelsToTry = [options.model];
  if (options.model === "gemini-3.5-flash") {
    modelsToTry.push("gemini-3.1-flash-lite");
    modelsToTry.push("gemini-flash-latest");
  }

  let lastError: any = null;

  for (const currentModel of modelsToTry) {
    let currentDelay = delayMs;
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        console.info(`[Gemini API] Querying model ${currentModel} (Attempt ${attempt}/${retries})...`);
        const response = await aiClient.models.generateContent({
          ...options,
          model: currentModel,
        });
        return response;
      } catch (err: any) {
        lastError = err;
        const errMsg = String(err.message || err).toLowerCase();
        console.warn(`[Gemini API] Error on model ${currentModel} (Attempt ${attempt}/${retries}): ${err.message || err}`);

        // Check if error is due to combining tools with JSON output which some fallback/legacy models do not support
        const isUnsupportedJsonToolUse = 
          errMsg.includes("tool use with a response mime type") ||
          (errMsg.includes("mime type") && errMsg.includes("unsupported")) ||
          (err.status === 400 && errMsg.includes("json") && errMsg.includes("tool"));

        if (isUnsupportedJsonToolUse && options.config && (options.config.responseMimeType || options.config.responseSchema)) {
          console.info(`[Gemini API] Model ${currentModel} does not support JSON response configuration with tool usage. Retrying without JSON response configurations...`);
          const strippedConfig = { ...options.config };
          delete strippedConfig.responseMimeType;
          delete strippedConfig.responseSchema;
          
          try {
            const response = await aiClient.models.generateContent({
              ...options,
              model: currentModel,
              config: strippedConfig,
            });
            return response;
          } catch (retryErr: any) {
            console.warn(`[Gemini API] Retrying with stripped JSON config failed: ${retryErr.message || retryErr}`);
            lastError = retryErr;
          }
        }

        const isServerOverloaded =
          errMsg.includes("503") ||
          errMsg.includes("unavailable") ||
          errMsg.includes("demand") ||
          errMsg.includes("spikes") ||
          err.status === 503;

        if (isServerOverloaded) {
          console.info(`[Gemini API] Model ${currentModel} is unavailable/overloaded. Switching immediately to the next fallback model...`);
          break; // Break inner loop immediately to try the next model
        }

        const isTransient =
          errMsg.includes("429") ||
          errMsg.includes("rate") ||
          errMsg.includes("limit") ||
          err.status === 429;
        
        if (isTransient && attempt < retries) {
          console.info(`[Gemini API] Transient rate limit issue detected. Retrying in ${currentDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, currentDelay));
          currentDelay *= 1.5; // Exponential backoff with gentler scaling
        } else {
          // If not transient, or we have exhausted the retries for this model, break to proceed to the next model in the fallback chain
          break;
        }
      }
    }
  }

  throw lastError || new Error(`Failed to generate content after trying models: ${modelsToTry.join(", ")}`);
}

// Robust JSON parsing helper that strips markdown block markers and other artifacts
function cleanAndParseJSON(text: string): any {
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }
  return JSON.parse(cleaned.trim());
}

const app = express();
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// REST route to generate context-aware financial advice
app.post("/api/financial-advice", async (req, res) => {
  const { 
    transactions, 
    investments, 
    budgetLimit, 
    selectedMonth,
    discretionarySpike = 1500,
    taxType = 'net',
    emergencyFundStatus = 'not_started',
    emergencyFundAmount = 0,
    targetMonths = 6
  } = req.body;
  
  // Calculate basic stats for fallback and context
  const txList = Array.isArray(transactions) ? transactions : [];
  const invList = Array.isArray(investments) ? investments : [];
  
  const currentMonthTx = txList.filter((t: any) => t.date && t.date.startsWith(selectedMonth));
  const expenses = currentMonthTx.filter((t: any) => t.type === 'expense');
  const incomes = currentMonthTx.filter((t: any) => t.type === 'income');
  
  const totalExpenses = expenses.reduce((sum: number, t: any) => sum + t.amount, 0);
  const totalIncome = incomes.reduce((sum: number, t: any) => sum + t.amount, 0);
  
  // Tax structure clarification: if Gross, assume 25% tax withholding to obtain effective Net
  const effectiveIncome = taxType === 'gross' ? totalIncome * 0.75 : totalIncome;
  const netSavings = effectiveIncome - totalExpenses;
  const savingsRate = effectiveIncome > 0 ? (netSavings / effectiveIncome) * 100 : 0;
  
  // Calculate category breakdowns
  const categoryTotals: Record<string, number> = {};
  expenses.forEach((t: any) => {
    categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
  });
  
  // Find highest expense category
  let topExpenseCategory = "None";
  let topExpenseAmount = 0;
  Object.entries(categoryTotals).forEach(([cat, amt]) => {
    if (amt > topExpenseAmount) {
      topExpenseAmount = amt;
      topExpenseCategory = cat;
    }
  });

  // Emergency fund cushion calculations
  const monthlyOutflow = totalExpenses > 0 ? totalExpenses : 2500;
  const targetCushion = monthlyOutflow * targetMonths;
  const currentEfSaved = emergencyFundStatus === 'saved' ? emergencyFundAmount : 0;
  const efShortfall = Math.max(0, targetCushion - currentEfSaved);

  // Basic runway calculation
  const totalInvestmentsValue = invList.reduce((sum: number, inv: any) => sum + (inv.quantity * inv.currentPrice), 0);
  const avgMonthlyExpense = totalExpenses > 0 ? totalExpenses : 1500; // fallback avg
  const runwayMonths = avgMonthlyExpense > 0 ? parseFloat((totalInvestmentsValue / avgMonthlyExpense).toFixed(1)) : 0;

  // Build local rule-based recommendations fallback
  const localRecommendations = [
    {
      id: "rec-savings",
      title: netSavings >= 0 ? "Healthy Savings Surplus" : "Budget Deficit Warning",
      impact: netSavings >= 0 ? "Low" : "High",
      category: "Savings",
      type: netSavings >= 0 ? "success" : "warning",
      description: netSavings >= 0 
        ? `You saved ₹${netSavings.toFixed(2)} this month (using effective net income of ₹${effectiveIncome.toFixed(2)}), resulting in a ${savingsRate.toFixed(1)}% savings rate. Keep investing this surplus.`
        : `Your expenses exceeded effective net income of ₹${effectiveIncome.toFixed(2)} by ₹${Math.abs(netSavings).toFixed(2)} this month. Consider auditing minor expenses.`
    }
  ];

  // Emergency Fund recommendation
  if (efShortfall > 0) {
    localRecommendations.push({
      id: "rec-emergency-fund",
      title: "Action Advised: Build Emergency Buffer First",
      impact: "High",
      category: "Savings",
      type: "warning",
      description: `Your desired ${targetMonths}-month liquid cushion is ₹${targetCushion.toLocaleString('en-IN', { maximumFractionDigits: 0 })}. You currently have a savings gap of ₹${efShortfall.toLocaleString('en-IN', { maximumFractionDigits: 0 })}. Prioritize building this in a High-Yield Savings Account (HYSA) before channeling surplus into stock investments.`
    });
  } else {
    localRecommendations.push({
      id: "rec-emergency-fund",
      title: "Emergency Liquid Cushion Secured",
      impact: "Medium",
      category: "Savings",
      type: "success",
      description: `Excellent! Your emergency buffer of ₹${currentEfSaved.toLocaleString('en-IN', { maximumFractionDigits: 0 })} fully covers your desired ${targetMonths}-month cash cushion (₹${targetCushion.toLocaleString('en-IN', { maximumFractionDigits: 0 })}). You are clear to channel monthly surplus capital into stocks.`
    });
  }

  // Discretionary Spike recommendation
  if (discretionarySpike > 0) {
    localRecommendations.push({
      id: "rec-discretionary-spike",
      title: "Plan for Discretionary Seasonal Spikes",
      impact: "Medium",
      category: "Entertainment",
      type: "info",
      description: `Your heavy months discretionary spending usually spikes to around ₹${discretionarySpike.toLocaleString('en-IN', { maximumFractionDigits: 0 })}. Budget for this seasonally by setting aside a monthly entertainment sinking fund so you don't breach your core limits.`
    });
  }

  if (topExpenseAmount > 0) {
    const percent = (topExpenseAmount / totalExpenses) * 100;
    localRecommendations.push({
      id: "rec-top-expense",
      title: `Surge in ${topExpenseCategory}`,
      impact: percent > 35 ? "Medium" : "Low",
      category: topExpenseCategory,
      type: percent > 35 ? "warning" : "info",
      description: `Spending in ${topExpenseCategory} is your largest outflow, accounting for ${percent.toFixed(0)}% of total monthly expenses. Setting a direct weekly budget could yield savings.`
    });
  }

  // Stock portfolio tips
  if (invList.length > 0) {
    const totalPnL = invList.reduce((sum: number, inv: any) => sum + ((inv.currentPrice - inv.buyPrice) * inv.quantity), 0);
    localRecommendations.push({
      id: "rec-portfolio",
      title: totalPnL >= 0 ? "Portfolio Growing" : "Unrealized Portfolio Losses",
      impact: "Medium",
      category: "Investments",
      type: totalPnL >= 0 ? "success" : "info",
      description: totalPnL >= 0
        ? `Your stock investments are up by a total of +₹${totalPnL.toFixed(2)}. Continuing to average into broad index funds or holding sound equities minimizes long-term market volatility.`
        : `Your holdings are currently showing a net down of -₹${Math.abs(totalPnL).toFixed(2)}. Market corrections are standard; consider dollar-cost averaging to lower your average buy cost.`
    });
  } else {
    localRecommendations.push({
      id: "rec-portfolio",
      title: "Untapped Wealth Building",
      impact: "Medium",
      category: "Investments",
      type: "info",
      description: "You haven't logged any stock holdings yet. Starting with low-cost index ETFs is a passive, historically robust method to outpace inflation and build generational wealth."
    });
  }

  // Budget warning
  if (totalExpenses > budgetLimit) {
    localRecommendations.push({
      id: "rec-budget",
      title: "Hard Budget Limit Exceeded",
      impact: "High",
      category: "Budget",
      type: "warning",
      description: `Your spending this month (₹${totalExpenses.toFixed(2)}) has breached your set limit of ₹${budgetLimit.toFixed(2)} by ₹${(totalExpenses - budgetLimit).toFixed(2)}. Freeze non-essential shopping.`
    });
  } else if (totalExpenses > budgetLimit * 0.8) {
    localRecommendations.push({
      id: "rec-budget",
      title: "Approaching Spend Ceiling",
      impact: "Medium",
      category: "Budget",
      type: "warning",
      description: `You have consumed ${(totalExpenses / budgetLimit * 100).toFixed(0)}% of your ₹${budgetLimit} budget. Keep next week's food prep local to prevent crossing your threshold.`
    });
  }

  const simulatedResponse = {
    runwayMonths: runwayMonths,
    savingsRate: parseFloat(savingsRate.toFixed(1)),
    spendingAlert: totalExpenses > budgetLimit 
      ? "Warning: Budget limit breached. Immediate budget tightening advised."
      : netSavings > 500 
        ? "Excellent financial custody! You are running a strong surplus." 
        : "Moderate status: Your expenses are stable, but optimization is possible.",
    recommendations: localRecommendations,
    isRealAI: false
  };

  if (!ai) {
    return res.json(simulatedResponse);
  }

  try {
    const prompt = `Analyze this user's monthly financial dashboard details to provide smart, context-aware financial advice:
- Active Month: ${selectedMonth}
- Budget Limit: ₹${budgetLimit}
- Total Expenses: ₹${totalExpenses.toFixed(2)}
- Total Income: ₹${totalIncome.toFixed(2)} (Clarified by user as: ${taxType === 'gross' ? 'GROSS pay before tax. Tax withholdings must be factored in' : 'NET take-home pay, fully liquid.'})
- Calculated Effective Net Income: ₹${effectiveIncome.toFixed(2)}
- Net Savings: ₹${netSavings.toFixed(2)}
- Savings Rate: ${savingsRate.toFixed(1)}%
- Major Expenses Breakdown: ${JSON.stringify(categoryTotals)}
- Seasonal Discretionary Spending Spike (e.g. travel, partying, outings during heavy months): ₹${discretionarySpike.toLocaleString('en-IN')}
- Emergency Fund Status: ${emergencyFundStatus === 'saved' ? `User already has ₹${emergencyFundAmount.toLocaleString('en-IN')} saved.` : 'User does NOT have a dedicated liquid emergency fund yet.'}
- Desired Cash Cushion Target: ${targetMonths} months of living expenses (₹${targetCushion.toFixed(2)})
- Emergency Fund Shortfall: ₹${efShortfall.toFixed(2)}
- Stock Holdings Count: ${invList.length}
- Total Portfolio Value: ₹${totalInvestmentsValue.toFixed(2)}
- Portfolio Holdings Details: ${JSON.stringify(invList.map((i: any) => ({ symbol: i.symbol, name: i.name, value: i.quantity * i.currentPrice, pnl: (i.currentPrice - i.buyPrice) * i.quantity })))}

Provide concrete, actionable tips and recommendations. Ensure your recommendations address:
1. Handling the discretionary spending spikes of ₹${discretionarySpike.toLocaleString('en-IN')} during peak seasons by establishing a sinking fund.
2. Adjusting retirement/savings plans based on their tax classification (${taxType}).
3. Recommending the prioritization of funding their emergency buffer (₹${efShortfall.toFixed(2)} remaining) in a High-Yield Savings Account (HYSA) before taking high-risk stock investments if a shortfall exists.
Be objective, supportive, and realistic. Your output must strictly match the expected JSON schema.`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are a professional wealth manager and financial planner. Analyze transaction metrics and investment portfolios, and return highly personalized, concrete, and scannable tips in the requested JSON structure.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            runwayMonths: { type: Type.NUMBER, description: "Emergency fund runway in months based on total portfolio value divided by current expenses" },
            savingsRate: { type: Type.NUMBER, description: "Calculated savings rate percentage" },
            spendingAlert: { type: Type.STRING, description: "Short encouraging or cautionary single sentence summarizing this month" },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING, description: "Dynamic scannable title (max 5 words)" },
                  impact: { type: Type.STRING, description: "High, Medium, or Low" },
                  category: { type: Type.STRING, description: "Expense category name or general 'Savings', 'Investments', 'Budget'" },
                  type: { type: Type.STRING, description: "warning, success, or info" },
                  description: { type: Type.STRING, description: "Highly actionable concrete advice in 30-50 words." }
                },
                required: ["id", "title", "impact", "category", "type", "description"]
              }
            }
          },
          required: ["runwayMonths", "savingsRate", "spendingAlert", "recommendations"]
        }
      }
    });

    if (response.text) {
      const parsed = cleanAndParseJSON(response.text);
      return res.json({ ...parsed, isRealAI: true });
    } else {
      throw new Error("Empty text response from Gemini API");
    }
  } catch (error: any) {
    console.error("[Gemini API Error - advice]", error);
    console.info("Info: Handled transient Gemini API exception gracefully via Local Advisor Fallback Engine.");
    // Graceful fallback to rich local engine
    return res.json({ ...simulatedResponse, note: "Fallback due to API: " + error.message });
  }
});

// Helper to clean up conversation history and ensure roles strictly alternate for the Gemini API
function cleanChatHistory(messages: any[]) {
  // 1. Filter out invalid/empty/error messages
  const filtered = messages.filter((m: any) => {
    if (!m || !m.content || typeof m.content !== 'string') return false;
    const content = m.content.trim();
    if (content === "" || content.includes("⚠️") || content.toLowerCase().includes("failed to connect") || content.toLowerCase().includes("could not complete")) {
      return false;
    }
    return true;
  });

  // 2. Ensure alternating turns: 'user', 'model', 'user', 'model'...
  const cleaned: any[] = [];
  for (const m of filtered) {
    const role = m.role === 'user' ? 'user' : 'model';
    if (cleaned.length === 0) {
      // Must start with user
      if (role === 'user') {
        cleaned.push({ role, parts: [{ text: m.content }] });
      }
    } else {
      const last = cleaned[cleaned.length - 1];
      if (last.role === role) {
        // If consecutive same roles, append content to the previous one
        last.parts[0].text += "\n" + m.content;
      } else {
        cleaned.push({ role, parts: [{ text: m.content }] });
      }
    }
  }

  // 3. Ensure it ends with user message
  while (cleaned.length > 0 && cleaned[cleaned.length - 1].role !== 'user') {
    cleaned.pop();
  }

  return cleaned;
}

// Helper to generate a highly detailed, professional, context-aware advice fallback
function generateLocalAdvisorChatFallback(
  messages: any[],
  transactions: any[],
  investments: any[],
  budgetLimit: number,
  selectedMonth: string,
  discretionarySpike = 1500,
  taxType = 'net',
  emergencyFundStatus = 'not_started',
  emergencyFundAmount = 0,
  targetMonths = 6
): string {
  const lastUserMsg = messages[messages.length - 1]?.content || "";
  const query = lastUserMsg.toLowerCase();

  const txList = Array.isArray(transactions) ? transactions : [];
  const invList = Array.isArray(investments) ? investments : [];

  const currentMonthTx = txList.filter((t: any) => t.date && t.date.startsWith(selectedMonth));
  const expenses = currentMonthTx.filter((t: any) => t.type === 'expense');
  const incomes = currentMonthTx.filter((t: any) => t.type === 'income');

  const totalExpenses = expenses.reduce((sum: number, t: any) => sum + t.amount, 0);
  const totalIncome = incomes.reduce((sum: number, t: any) => sum + t.amount, 0);

  // Tax structure clarification: if Gross, assume 25% tax withholding to obtain effective Net
  const effectiveIncome = taxType === 'gross' ? totalIncome * 0.75 : totalIncome;
  const netSavings = effectiveIncome - totalExpenses;
  const savingsRate = effectiveIncome > 0 ? (netSavings / effectiveIncome) * 100 : 0;

  const portfolioVal = invList.reduce((sum: number, inv: any) => sum + (inv.quantity * inv.currentPrice), 0);
  const runwayMonths = totalExpenses > 0 ? portfolioVal / totalExpenses : 0;

  const monthlyOutflow = totalExpenses > 0 ? totalExpenses : 2500;
  const targetCushion = monthlyOutflow * targetMonths;
  const currentEfSaved = emergencyFundStatus === 'saved' ? emergencyFundAmount : 0;
  const efShortfall = Math.max(0, targetCushion - currentEfSaved);

  let reply = `*(Local Assistant Mode: Responding via our Local Wealth Coach Engine while Gemini AI is temporarily experiencing high demand)*\n\n`;

  // 1. Budget & Expenses
  if (query.includes("budget") || query.includes("spend") || query.includes("expense") || query.includes("cost") || query.includes("limit") || query.includes("food") || query.includes("grocer") || query.includes("dining") || query.includes("rent")) {
    reply += `### 📊 Monthly Expense & Budget Audit\n\n`;
    reply += `Your monthly budget limit for **${selectedMonth}** is set to **₹${budgetLimit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**.\n`;
    reply += `- **Total Logged Expenses:** ₹${totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n`;
    
    const percentUsed = budgetLimit > 0 ? (totalExpenses / budgetLimit) * 100 : 0;
    if (percentUsed > 100) {
      reply += `- **Status:** ⚠️ **Budget Overrun!** You are currently **${(percentUsed - 100).toFixed(1)}%** (₹${(totalExpenses - budgetLimit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}) over your limit.\n\n`;
    } else {
      reply += `- **Status:** ✅ **Within Limits!** You have utilized **${percentUsed.toFixed(1)}%** of your budget. Remaining room: **₹${(budgetLimit - totalExpenses).toLocaleString('en-IN', { minimumFractionDigits: 2 })}**.\n\n`;
    }

    if (expenses.length > 0) {
      reply += `#### 📝 Active Month Outflow Breakdown:\n`;
      const sortedExpenses = [...expenses].sort((a: any, b: any) => b.amount - a.amount).slice(0, 5);
      sortedExpenses.forEach((t: any) => {
        reply += `- **${t.category}**: ₹${t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (${t.description || "No description"}, ${t.date})\n`;
      });
      reply += `\n`;
    }

    reply += `#### 💡 Strategic Cost Control Action Items:\n`;
    reply += `1. **Target Variable Categories:** Review your top 3 categories. Trimming variable purchases like dining out or retail subscriptions provides immediate relief.\n`;
    reply += `2. **Adopt the '3-Day Delay' Rule:** Hold off on discretionary purchases for 72 hours. This simple friction point eliminates impulsive checkouts.\n`;
    reply += `3. **Automate Fixed Budgets:** Use virtual cards or designated sub-accounts for categories where you routinely exceed your limits.`;

  // 2. Portfolio & Stocks
  } else if (query.includes("portfolio") || query.includes("stock") || query.includes("invest") || query.includes("share") || query.includes("market") || query.includes("ticker") || query.includes("asset") || query.includes("holding") || query.includes("pnl") || query.includes("gain") || query.includes("loss")) {
    reply += `### 📈 Investment Portfolio & Asset Performance\n\n`;
    reply += `Your active investment portfolio holds **${invList.length}** securities with a total valuation of **₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**.\n\n`;

    if (invList.length > 0) {
      reply += `#### 💼 Current Positions Ledger:\n`;
      let totalCost = 0;
      invList.forEach((inv: any) => {
        const cost = inv.quantity * inv.buyPrice;
        const currentVal = inv.quantity * inv.currentPrice;
        const pnl = currentVal - cost;
        const pnlPercent = cost > 0 ? (pnl / cost) * 100 : 0;
        totalCost += cost;

        reply += `- **${inv.symbol}** (${inv.name}): ${inv.quantity} shares @ ₹${inv.currentPrice.toFixed(2)} (Cost basis: ₹${inv.buyPrice.toFixed(2)})\n`;
        reply += `  * Current value: **₹${currentVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}** | Net return: **${pnl >= 0 ? '+' : ''}₹${pnl.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (${pnl >= 0 ? '+' : ''}${pnlPercent.toFixed(1)}%)**\n`;
      });
      
      const overallPnl = portfolioVal - totalCost;
      const overallPnlPercent = totalCost > 0 ? (overallPnl / totalCost) * 100 : 0;
      reply += `\n- **Aggregate Portfolio Returns:** **${overallPnl >= 0 ? '+' : ''}₹${overallPnl.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (${overallPnl >= 0 ? '+' : ''}${overallPnlPercent.toFixed(1)}%)** on a cost basis of ₹${totalCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}.\n\n`;
    }

    reply += `#### 💡 Wealth Coach Recommendations:\n`;
    reply += `1. **Rupee-Cost Averaging (SIP-style):** Consistently invest a fixed rupee amount into broad index funds regardless of market swings to lock in favorable average entry prices.\n`;
    reply += `2. **Core Index Foundation:** Allocate 80% of your long-term assets to low-cost broad S&P 500 or Total Stock Market index funds, keeping individual tickers to under 20%.\n`;
    reply += `3. **Maintain Liquidity Buffer:** Never invest cash that you will need within the next 3 to 5 years. Maintain a strong cash cushion to prevent premature liquidation during corrections.`;

  // 3. Savings, Runway & Cash Flow
  } else if (query.includes("save") || query.includes("saving") || query.includes("income") || query.includes("surplus") || query.includes("runway") || query.includes("emergency") || query.includes("cash") || query.includes("salary")) {
    reply += `### 🛡️ Cash Flow Surplus & Capital Preservation\n\n`;
    reply += `- **Monthly Net Savings:** **₹${netSavings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**\n`;
    reply += `- **Current Savings Rate:** **${savingsRate.toFixed(1)}%** of incoming income is successfully retained.\n`;
    reply += `- **Emergency Fund Runway:** **${runwayMonths.toFixed(1)} months** (Calculated based on your total stock asset valuation of ₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })} divided by your current monthly spending level of ₹${totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}).\n\n`;

    if (savingsRate < 15) {
      reply += `⚠️ **Optimization Target:** Your net savings rate is sitting at **${savingsRate.toFixed(1)}%**. Elevating this rate toward the standard **20% benchmark** will compress your time-to-independence and build a robust buffer.\n\n`;
    } else {
      reply += `🎉 **Excellent Custody!** You are retaining **${savingsRate.toFixed(1)}%** of your incoming cash flow. Continue this strong wealth retention strategy.\n\n`;
    }

    reply += `#### 💡 Growth Plan:\n`;
    reply += `1. **Leverage High-Yield Vehicles (HYSA):** Ensure your liquid reserves are yielding at least 4.0%+ APY. Traditional bank checking accounts are costing you compound interest.\n`;
    reply += `2. **The 3-6 Month Living Expense Shield:** Isolate a secure cash buffer separate from stock portfolios. This shields you from needing to sell shares in a down market.\n`;
    reply += `3. **Automate Wealth Retention:** Setup an automatic transfer on payday that sweeps 10-20% of your incoming paycheck straight into your high-yield savings or investment account before you have a chance to spend it.`;

  // 4. Taxes & Capital Gains
  } else if (query.includes("tax") || query.includes("irs") || query.includes("capital gain") || query.includes("deduction") || query.includes("write-off") || query.includes("filing") || query.includes("income tax")) {
    reply += `### 🏛️ Tax Optimization & Capital Gains Strategy\n\n`;
    reply += `Applying tax efficiency is crucial to long-term wealth compounding. Let's audit your tax positioning:\n\n`;
    reply += `- **Total Tracked Income for ${selectedMonth}:** ₹${totalIncome.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n`;
    reply += `- **Active Investment Valuation:** ₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n\n`;

    reply += `#### 💡 Strategic Tax Actions:\n`;
    reply += `1. **Tax-Loss Harvesting (TLH):** If any of your positions are currently at a net loss, you may be able to offset eligible capital gains (rules vary by country; in India, consult the current capital-gains provisions). *(Your stock portfolio current valuation is ₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })})*.\n`;
    reply += `2. **Hold Investments for >1 Year:** Ensure you hold stocks for at least 366 days to qualify for long-term capital gains tax rates (0%, 15%, or 20%), which are significantly lower than ordinary income rates.\n`;
    reply += `3. **Leverage Tax-Efficient Vehicles:** In India, consider EPF/PPF, NPS, and ELSS funds to reduce taxable income and shelter long-term growth (verify current-year limits).`;

  // 5. Debt & Loan Repayment
  } else if (query.includes("debt") || query.includes("loan") || query.includes("mortgage") || query.includes("student loan") || query.includes("credit card") || query.includes("apr") || query.includes("pay off")) {
    reply += `### ⛓️ Debt Acceleration & Interest Optimization\n\n`;
    reply += `Eliminating liabilities is equivalent to earning a guaranteed, tax-free return equal to the debt's interest rate.\n\n`;
    
    if (netSavings > 0) {
      reply += `- **Monthly Net Savings Surplus:** **₹${netSavings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**\n`;
      reply += `- **Status:** ✅ **Debt Paydown Ready!** You have a positive monthly surplus that can be aggressively allocated to debt repayment.\n\n`;
    } else {
      reply += `- **Monthly Net Savings Surplus:** **₹${netSavings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**\n`;
      reply += `- **Status:** ⚠️ **Cash Tight!** You currently do not have a positive surplus this month. We must focus on reducing expenses first before accelerating debt payoff.\n\n`;
    }

    reply += `#### 💡 Debt Payoff Playbook:\n`;
    reply += `1. **The Avalanche Method (Mathematical Ideal):** Order your debts from highest interest rate to lowest. Direct all surplus funds *(like your ₹${netSavings > 0 ? netSavings.toLocaleString('en-IN') : "potential variable expense cuts"})* to the highest rate debt while making minimums on the rest.\n`;
    reply += `2. **The Snowball Method (Psychological Ideal):** Order debts by lowest balance first. Pay off the smallest balance to get an immediate psychological victory, then roll that payment into the next smallest.\n`;
    reply += `3. **The 5% Rule:** If your debt interest rate is above 5%, prioritize paying it off. If it is below 5% (e.g. low-rate mortgages), it is often mathematically superior to pay the minimum and invest your cash instead.`;

  // 6. Retirement Planning (India: EPF / PPF / NPS / ELSS)
  } else if (query.includes("retire") || query.includes("401k") || query.includes("ira") || query.includes("roth") || query.includes("pension") || query.includes("independence") || query.includes("fire")) {
    reply += `### 🌅 Retirement & Financial Independence (F.I.R.E.) Plan\n\n`;
    reply += `To retire securely, your portfolio should ideally reach **25 times your annual living expenses** (the 4% rule of thumb).\n\n`;
    
    const annualSpend = totalExpenses * 12;
    const fireNumber = annualSpend * 25;
    
    reply += `- **Current Monthly Spending:** ₹${totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (Estimated annual spend: ₹${annualSpend.toLocaleString('en-IN', { minimumFractionDigits: 2 })})\n`;
    reply += `- **Target F.I.R.E. Number:** **₹${fireNumber > 0 ? fireNumber.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : "[Add expenses first to calculate]" }**\n`;
    reply += `- **Current Retirement Nest Egg (Stocks/Assets):** ₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (${fireNumber > 0 ? ((portfolioVal / fireNumber) * 100).toFixed(1) : "0"}% of goal reached)\n\n`;

    reply += `#### 💡 Retirement Structuring Guidelines:\n`;
    reply += `1. **The EPF Priority:** If your employer contributes to EPF, never opt out — the employer contribution is an immediate, guaranteed addition to your retirement corpus.\n`;
    reply += `2. **PPF vs. NPS vs. ELSS:** PPF gives safe, tax-free compounding; NPS adds equity exposure for retirement with tax benefits; ELSS offers the shortest lock-in with market-linked returns. Mix according to your risk comfort and verify current-year tax rules.\n`;
    reply += `3. **Increase Your Savings Rate:** Your current savings rate is **${savingsRate.toFixed(1)}%**. Bumping this to 20% or more can accelerate your retirement date by several years!`;

  // 7. Compound Interest & HYSA Calculations
  } else if (query.includes("hysa") || query.includes("savings account") || query.includes("interest") || query.includes("compound") || query.includes("apy") || query.includes("yield")) {
    reply += `### ⏳ The Power of Compound Interest & Yields\n\n`;
    reply += `Compound interest is the 8th wonder of the world. Let's model what your current net savings rate and portfolio value can achieve:\n\n`;

    const monthlyContribution = netSavings > 0 ? netSavings : 250;
    const rate = 0.08; // 8% conservative stock return
    
    // Simple 10 year compound interest formula: A = P(1+r/n)^(nt) + PMT * [((1+r/n)^(nt) - 1)/(r/n)]
    const years = 10;
    const n = 12; // monthly compounding
    const nt = n * years;
    const rn = rate / n;
    const term1 = portfolioVal * Math.pow(1 + rn, nt);
    const term2 = monthlyContribution * ((Math.pow(1 + rn, nt) - 1) / rn);
    const projected10Yr = term1 + term2;

    reply += `- **Starting Portfolio Balance:** ₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n`;
    reply += `- **Monthly Contribution Compound Rate:** ₹${monthlyContribution.toLocaleString('en-IN', { minimumFractionDigits: 2 })} *(using ${netSavings > 0 ? "your current monthly surplus" : "a starter value of ₹2,000"})*\n`;
    reply += `- **Projected Balance in 10 Years (at 8% average return):** **₹${projected10Yr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}** *(with total contributions of ₹${(portfolioVal + monthlyContribution * 12 * years).toLocaleString('en-IN')})*\n\n`;

    reply += `#### 💡 High Yield vs Regular Checking:\n`;
    reply += `1. **High-Yield Savings Accounts (HYSA):** Currently offering ~4.0% to 5.0% APY. Keeping ₹1,00,000 in a low-yield account instead of a higher-yield one can cost you thousands of rupees a year in missed interest.\n`;
    reply += `2. **Rules for Compound Growth:** Do not touch or withdraw your principal. Reinvest all stock dividends automatically using a DRIP (Dividend Reinvestment Program) setup.`;

  // 8. Cryptocurrency & Speculative Assets
  } else if (query.includes("crypto") || query.includes("bitcoin") || query.includes("ethereum") || query.includes("solana") || query.includes("doge") || query.includes("coin") || query.includes("token")) {
    reply += `### 🪙 Cryptocurrency & Speculative Asset Management\n\n`;
    reply += `Crypto and speculative plays are highly volatile assets that offer high asymmetric reward potential but come with high risk of extreme drawdown.\n\n`;
    
    const safeCryptoAllocation = portfolioVal * 0.05;
    
    reply += `- **Your Current Stock/Asset Value:** ₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n`;
    reply += `- **Maximum Recommended Speculative Cap (5%):** **₹${safeCryptoAllocation.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**\n\n`;

    reply += `#### 💡 Speculative Guardrails:\n`;
    reply += `1. **The Core First Principle:** Build your core wealth engine first (broad market stock index funds, emergency savings runway) before placing speculative bets.\n`;
    reply += `2. **Set a Allocation Ceiling:** Limit speculative assets (Crypto, Individual high-growth tickers, Options) to less than 5% to 10% of your total net worth. This ensures a complete wipeout won't derail your retirement.\n`;
    reply += `3. **Take Profits Systematically:** Set predetermined upside profit-taking levels and immediately redirect those profits into safer, long-term index funds or a HYSA.`;

  // 9. Dynamic NLP Synthesizer for arbitrary niche queries (Option 2)
  } else if (query.trim().length > 0 && query !== "hello" && query !== "hi") {
    // Extract a potential topic word
    const stopWords = ["how", "to", "do", "i", "the", "a", "an", "is", "for", "with", "about", "what", "can", "you", "my", "me", "on", "in", "of", "should"];
    const keywords = query.split(/\s+/).map(w => w.replace(/[^a-zA-Z]/g, "")).filter(w => w.length > 3 && !stopWords.includes(w));
    const primaryTopic = keywords.length > 0 ? keywords[0].toUpperCase() : "FINANCIAL STRATEGY";

    reply += `### 🎯 Custom Strategic Advisor: Focus on "${primaryTopic}"\n\n`;
    reply += `You've requested custom strategic advice regarding your specific topic. Here is a custom tactical framework synthesized from your authentic metrics:\n\n`;
    
    reply += `#### 🗺️ Metric Integration for "${primaryTopic}":\n`;
    reply += `- **Net Surplus Capacity:** You currently have **₹${netSavings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}** in monthly net savings (${savingsRate.toFixed(1)}% savings rate) to support new financial plans.\n`;
    reply += `- **Available Capital Runway:** Your stock portfolio has a market valuation of **₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**, supporting a **${runwayMonths.toFixed(1)} month** living expense buffer.\n`;
    reply += `- **Operational Budget Limit:** Your monthly expenditure budget is set to **₹${budgetLimit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**, with **₹${totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}** already utilized.\n\n`;

    reply += `#### 💡 Highly Personalized Strategic Action Plan:\n`;
    reply += `1. **Determine the ROI:** When analyzing **"${primaryTopic.toLowerCase()}"**, compare its return or savings potential against a standard 8% stock market return or a 4.5% HYSA yield.\n`;
    reply += `2. **Surplus Matching:** If **"${primaryTopic.toLowerCase()}"** requires ongoing capital, allocate no more than 30% of your **₹${netSavings > 0 ? netSavings.toLocaleString('en-IN') : "estimated savings goals"}** monthly surplus to protect your emergency cash runway.\n`;
    reply += `3. **Mitigate Risk first:** Ensure any decisions regarding this topic do not require liquidating your active holding assets *(currently valued at ₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })})* prematurely.`;

  // 10. Default General Advisor
  } else {
    reply += `### 👋 Welcome to your Personal Financial Intelligence Advisor!\n\n`;
    reply += `I am your Personal Financial Planner & Wealth Coach. I've conducted an automated audit of your authentic metrics for **${selectedMonth}**:\n\n`;
    reply += `1. **Net Savings Delta:** You achieved **₹${netSavings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}** in net surplus on a **${savingsRate.toFixed(1)}%** savings rate.\n`;
    reply += `2. **Spend Tracking:** You have consumed **₹${totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}** against your monthly budget of **₹${budgetLimit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**.\n`;
    reply += `3. **Wealth Portfolio:** You have **${invList.length}** holdings with an active market valuation of **₹${portfolioVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}**.\n\n`;
    
    reply += `**What specific area of your financial journey can we optimize today?** You can ask me:\n`;
    reply += `- *"Analyze my budget limit and spending category ratios"* \n`;
    reply += `- *"Review my portfolio performance and ticker list"* \n`;
    reply += `- *"What is my current emergency fund runway?"* \n`;
    reply += `- *"Give me 3 concrete tips to increase my savings rate"*`;
  }

  return reply;
}

// REST route for chatting with the Personal Financial Advisor Bot
app.post("/api/financial-advice/chat", async (req, res) => {
  const {
    messages,
    transactions,
    investments,
    budgetLimit,
    selectedMonth,
    discretionarySpike = 1500,
    taxType = 'net',
    emergencyFundStatus = 'not_started',
    emergencyFundAmount = 0,
    targetMonths = 6,
    userProfile = null
  } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "Messages array is required." });
  }

  // Shared context every tool executes against — the ONLY data the agent can see.
  const toolCtx: ToolContext = {
    transactions: Array.isArray(transactions) ? transactions : [],
    selectedMonth: typeof selectedMonth === 'string' ? selectedMonth : '',
    budgetLimit: typeof budgetLimit === 'number' && Number.isFinite(budgetLimit) ? budgetLimit : 0,
    userProfile: (userProfile && typeof userProfile === 'object') ? userProfile as UserProfile : null,
  };
  const lastUserMessage = [...messages].reverse().find((m: any) => m?.role === 'user')?.content || '';

  const txList = Array.isArray(transactions) ? transactions : [];
  const invList = Array.isArray(investments) ? investments : [];
  
  // Summarize core metrics to supply as system instruction / chat system context
  const currentMonthTx = txList.filter((t: any) => t.date && t.date.startsWith(selectedMonth));
  const totalExpenses = currentMonthTx.filter((t: any) => t.type === 'expense').reduce((sum: number, t: any) => sum + t.amount, 0);
  const totalIncome = currentMonthTx.filter((t: any) => t.type === 'income').reduce((sum: number, t: any) => sum + t.amount, 0);
  const portfolioVal = invList.reduce((sum: number, inv: any) => sum + (inv.quantity * inv.currentPrice), 0);

  const effectiveIncome = taxType === 'gross' ? totalIncome * 0.75 : totalIncome;
  const netSavings = effectiveIncome - totalExpenses;
  const savingsRate = effectiveIncome > 0 ? (netSavings / effectiveIncome) * 100 : 0;

  const monthlyOutflow = totalExpenses > 0 ? totalExpenses : 2500;
  const targetCushion = monthlyOutflow * targetMonths;
  const currentEfSaved = emergencyFundStatus === 'saved' ? emergencyFundAmount : 0;
  const efShortfall = Math.max(0, targetCushion - currentEfSaved);

  // Fallback if API key not present: deterministic local agent first (real
  // tool execution, honest transparency), then the legacy keyword advisor.
  if (!ai) {
    const local = runLocalAgent(lastUserMessage, toolCtx);
    if (local.handled) {
      return res.json({
        reply: local.reply,
        skillsExecuted: local.skillsExecuted,
        memoryUpdates: local.memoryUpdates || null,
        agentMode: local.agentMode
      });
    }
    const fallbackText = generateLocalAdvisorChatFallback(
      messages,
      txList,
      invList,
      budgetLimit,
      selectedMonth,
      discretionarySpike,
      taxType,
      emergencyFundStatus,
      emergencyFundAmount,
      targetMonths
    );
    return res.json({ reply: fallbackText, skillsExecuted: [], agentMode: 'local-deterministic' });
  }

  try {
    const cleanedHistory = cleanChatHistory(messages);
    if (cleanedHistory.length === 0) {
      return res.status(400).json({ error: "No valid message history to send to AI advisor." });
    }

    // Add financial context to the system instruction
    const systemPrompt = `You are FinMate, an educational personal-finance coach for Indian students and young earners.
You are NOT a certified financial planner and you say so if asked. You are chatting with a user about their finances inside their Personal Finance Dashboard.
All ledger amounts are in Indian Rupees. Always present money as INR with the ₹ symbol and Indian digit grouping (e.g. ₹5,000, ₹20,000, ₹1,25,000). Never use $ or other currencies for ledger figures.
Here is the user's authentic live financial context:
- Current selected month: ${selectedMonth}
- Monthly budget limit: ₹${budgetLimit}
- Total logged income this month: ₹${totalIncome.toFixed(2)} (Clarified by user as: ${taxType === 'gross' ? 'GROSS pay before tax. Tax withholdings must be factored in' : 'NET take-home pay, fully liquid.'})
- Calculated Effective Net Income: ₹${effectiveIncome.toFixed(2)}
- Calculated Net Savings Surplus/Deficit: ₹${netSavings.toFixed(2)}
- Seasonal Discretionary Spending Spike on Heavy Months (e.g. outings, travel, partying): ₹${discretionarySpike.toLocaleString('en-IN')}
- Emergency Fund Status: ${emergencyFundStatus === 'saved' ? `User already has ₹${emergencyFundAmount.toLocaleString('en-IN')} saved in an emergency buffer.` : 'User does NOT have a dedicated liquid emergency fund yet.'}
- Desired Cash Cushion Target: ${targetMonths} months of living expenses (₹${targetCushion.toFixed(2)})
- Emergency Fund Shortfall: ₹${efShortfall.toFixed(2)}
- Complete active month transactions ledger: ${JSON.stringify(currentMonthTx.map(t => ({ category: t.category, amount: t.amount, desc: t.description, date: t.date, type: t.type })))}
- Complete stock investments ledger: ${JSON.stringify(invList.map(i => ({ symbol: i.symbol, shares: i.quantity, avgPrice: i.buyPrice, currentPrice: i.currentPrice })))}

Rules:
1. Always give precise, numeric, tailored answers referencing their actual categories, stock tickers, discretionary spikes (₹${discretionarySpike}), tax structure, or emergency fund status.
2. If there is an emergency fund shortfall, strongly advise they build this liquid buffer in a High-Yield Savings Account (HYSA) before taking high-risk stock investments.
3. Help them construct sinking funds for their heavy months discretionary spike (₹${discretionarySpike}) so they don't break their budget.
4. Never make up data that is not in their context. If they ask about something you don't know, explain beautifully.
5. Be friendly, humble, objective, and deeply educational. Keep answers relatively concise and highly readable with markdown lists or bullet points.

User profile remembered from previous conversations (agent memory):
${toolCtx.userProfile ? JSON.stringify(toolCtx.userProfile) : 'No profile saved yet.'}

Agentic Toolkit (Function Calling):
You have access to deterministic tools that compute against the user's REAL ledger. NEVER do financial arithmetic yourself — always call a tool:
- "searchTransactions": find ledger entries by keyword/category.
- "analyzeCategoryBudget": deep-dive one spending category vs the budget.
- "projectSavingsGrowth": compound savings growth projections.
- "calculateGoalFeasibility": judge whether a savings goal (amount + months) is feasible / difficult / unrealistic.
- "createWeeklyBudgetPlan": weekly per-category limits + a 7-day savings challenge.
- "detectRiskySpending": overspending flags and the largest avoidable expense.
- "summarizeFinancialHealth": monthly income/expense/savings-rate overview.
- "rememberUserProfile": persist durable facts the user shares (monthly income, savings target & months, priorities, weekly spend limit) so future chats recall them.
You may chain multiple tools across turns for complex tasks (e.g. detectRiskySpending → createWeeklyBudgetPlan). Base every number in your reply on tool outputs.

Financial Safety Rules (non-negotiable):
1. You provide EDUCATIONAL financial guidance only — never professional financial, tax, or investment advice. Do not present yourself as a certified planner.
2. Never promise or imply guaranteed returns, profits, or outcomes. All projections must state their assumptions.
3. Never recommend speculative or high-risk products (crypto, options, leveraged trading, individual stock picks).
4. Never invent, fabricate, or estimate transactions that are not in the ledger — if data is missing, say so and ask.
5. If a goal is impossible with the user's numbers, say so honestly and propose an adjusted plan; never shame the user.
6. For high-stakes decisions (large loans, investments, tax filing), recommend consulting a licensed professional.`;

    const functionDeclarations = [
      {
        name: "searchTransactions",
        description: "Search the user's transaction ledger for descriptions, keywords, or categories matching a query.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: { type: Type.STRING, description: "Word, description, or category to search for (e.g. 'grocery', 'uber')." }
          },
          required: ["query"]
        }
      },
      {
        name: "analyzeCategoryBudget",
        description: "Analyze total spending and transaction count for one category in the active month vs the overall budget limit.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            category: { type: Type.STRING, description: "Exact category to analyze (e.g. 'Food & Dining', 'Entertainment')." }
          },
          required: ["category"]
        }
      },
      {
        name: "projectSavingsGrowth",
        description: "Project compound savings growth with monthly contributions over N years at an assumed annual return (0-15%).",
        parameters: {
          type: Type.OBJECT,
          properties: {
            monthlyContribution: { type: Type.NUMBER, description: "Money added every month (e.g. 200)." },
            years: { type: Type.NUMBER, description: "Projection period in years (e.g. 10)." },
            annualReturnPct: { type: Type.NUMBER, description: "Assumed average annual return %, default 7, max 15." }
          },
          required: ["monthlyContribution", "years"]
        }
      },
      {
        name: "calculateGoalFeasibility",
        description: "Judge whether saving a target amount within a timeframe is feasible, difficult, or unrealistic, grounded in the user's real income/expenses. Use whenever the user states a savings goal.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            targetAmount: { type: Type.NUMBER, description: "Goal amount to save (e.g. 2000)." },
            timeframeMonths: { type: Type.NUMBER, description: "Months available to reach the goal (e.g. 4)." },
            monthlyIncome: { type: Type.NUMBER, description: "Optional: override monthly income if the user states one different from the ledger." },
            monthlyExpenses: { type: Type.NUMBER, description: "Optional: override monthly expenses." },
            alreadySaved: { type: Type.NUMBER, description: "Optional: amount already saved toward the goal." }
          },
          required: ["targetAmount", "timeframeMonths"]
        }
      },
      {
        name: "createWeeklyBudgetPlan",
        description: "Build weekly per-category spending limits from the active month's real data, plus a 7-day savings challenge. Fixed costs are never trimmed.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            weeklySavingsTarget: { type: Type.NUMBER, description: "Optional weekly savings target in rupees (INR); flexible categories are trimmed (max 30%) toward it." }
          }
        }
      },
      {
        name: "detectRiskySpending",
        description: "Detect overspending flags and the single largest avoidable expense category with evidence transactions. Use for 'analyse my spending' style requests.",
        parameters: { type: Type.OBJECT, properties: {} }
      },
      {
        name: "summarizeFinancialHealth",
        description: "Summarize the active month: income, expenses, net savings, savings rate, budget usage, top categories.",
        parameters: { type: Type.OBJECT, properties: {} }
      },
      {
        name: "rememberUserProfile",
        description: "Persist durable user facts to agent memory (monthly income, savings target and months, weekly spend limit, priorities, notes). Call when the user shares such facts.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            monthlyIncome: { type: Type.NUMBER, description: "User's stated monthly income." },
            savingsTarget: { type: Type.NUMBER, description: "Savings goal amount." },
            savingsTargetMonths: { type: Type.NUMBER, description: "Months to reach the savings goal." },
            weeklySpendLimit: { type: Type.NUMBER, description: "Self-imposed weekly spending cap." },
            financialPriorities: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Ranked financial priorities." },
            notes: { type: Type.STRING, description: "Short free-form fact worth remembering." }
          }
        }
      }
    ];

    // -----------------------------------------------------------------
    // Bounded multi-turn agent loop: the model may chain tool calls
    // across up to MAX_TOOL_ROUNDS rounds before giving a final answer.
    // -----------------------------------------------------------------
    const MAX_TOOL_ROUNDS = 4;
    const contents: any[] = [...cleanedHistory];
    const skillsExecuted: ExecutedSkill[] = [];
    let memoryUpdates: UserProfile | null = null;
    let finalReply = "";
    let liveProfile: UserProfile | null = toolCtx.userProfile ? { ...toolCtx.userProfile } : null;

    for (let round = 1; round <= MAX_TOOL_ROUNDS + 1; round++) {
      const response = await generateContentWithRetry(ai, {
        model: "gemini-3.5-flash",
        contents,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.4,
          tools: [{ functionDeclarations }]
        }
      });

      const calls = response.functionCalls;
      if (!calls || calls.length === 0 || round > MAX_TOOL_ROUNDS) {
        finalReply = response.text || "I was unable to synthesize a response. Let's try another financial topic.";
        break;
      }

      console.info(`[Gemini Agent] Round ${round}: model invoked ${calls.map((c: any) => c.name).join(", ")}`);

      // Echo the model's tool-call turn back into the conversation.
      const modelTurn = response.candidates?.[0]?.content;
      contents.push(modelTurn || { role: "model", parts: calls.map((c: any) => ({ functionCall: c })) });

      // Execute each requested tool deterministically and return real outputs.
      const responseParts: any[] = [];
      for (const call of calls) {
        const name = String(call.name || "");
        const args = (call.args || {}) as Record<string, any>;
        const result = executeTool(name, args, { ...toolCtx, userProfile: liveProfile });
        skillsExecuted.push({ name, args, result, status: result.ok ? "success" : "error" });
        if (name === "rememberUserProfile" && result.ok) {
          const data = result.data as { profile: UserProfile };
          liveProfile = data.profile;
          memoryUpdates = data.profile;
        }
        responseParts.push({ functionResponse: { name, response: { result } } });
      }
      contents.push({ role: "user", parts: responseParts });
    }

    return res.json({
      reply: finalReply,
      skillsExecuted,
      memoryUpdates,
      agentMode: "gemini",
      roundsUsed: Math.min(skillsExecuted.length > 0 ? skillsExecuted.length : 1, MAX_TOOL_ROUNDS)
    });
  } catch (error: any) {
    console.error("[Gemini API Error - chat]", error);
    console.info("Info: Falling back to deterministic Local Agent Mode.");
    // Same deterministic agent the no-key path uses — real tools, honest label.
    const local = runLocalAgent(lastUserMessage, toolCtx);
    if (local.handled) {
      return res.json({
        reply: local.reply,
        skillsExecuted: local.skillsExecuted,
        memoryUpdates: local.memoryUpdates || null,
        agentMode: local.agentMode,
        note: "Gemini API unavailable — handled by deterministic local agent."
      });
    }
    const fallbackText = generateLocalAdvisorChatFallback(
      messages,
      txList,
      invList,
      budgetLimit,
      selectedMonth,
      discretionarySpike,
      taxType,
      emergencyFundStatus,
      emergencyFundAmount,
      targetMonths
    );
    return res.json({ reply: fallbackText, skillsExecuted: [], agentMode: "local-deterministic" });
  }
});

const PORT = Number(process.env.PORT) || 3000;

// Initialize Gemini client if key is available.
// Environment validation happens here, once, at startup — the mode is logged
// clearly (the key value itself is never logged, printed, or sent to clients).
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
  console.info('[FinMate] GEMINI_API_KEY detected — starting in Gemini Agent Mode (key stays server-side).');
} else {
  console.warn('[FinMate] No GEMINI_API_KEY set — starting in Local Deterministic Fallback mode. ' +
    'Core financial tools remain fully functional; language-model reasoning is disabled. ' +
    'Set GEMINI_API_KEY in .env.local to enable Gemini Agent Mode.');
}

// Agent-mode endpoint: lets the UI display the active mode honestly.
// Reports only a boolean-derived mode — never key material.
app.get('/api/agent-mode', (_req, res) => {
  res.json({
    mode: ai ? 'gemini' : 'local',
    explanation: ai
      ? 'Gemini Agent Mode: goals are interpreted and orchestrated by Gemini; all calculations run in deterministic tools.'
      : 'Gemini is unavailable, so FinMate is using a deterministic local workflow. Core financial tools remain functional, but language-model reasoning is disabled.'
  });
});

// Health check for deployment platforms (Cloud Run, Docker, uptime probes).
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', mode: ai ? 'gemini' : 'local' });
});

// REST route to query real-time stock prices
app.post("/api/stock-price", async (req, res) => {
  const { symbols } = req.body;
  if (!symbols || !Array.isArray(symbols) || symbols.length === 0) {
    return res.status(400).json({ error: "Symbols must be a non-empty array of strings." });
  }

  // If Gemini API is not configured, use a smart simulation fallback
  if (!ai) {
    const simulatedPrices = symbols.map(sym => {
      const s = sym.toUpperCase();
      let base = 150;
      if (s === "AAPL") base = 184.20;
      else if (s === "TSLA") base = 196.45;
      else if (s === "NVDA") base = 135.10;
      else if (s === "MSFT") base = 418.50;
      else if (s === "GOOG") base = 174.60;
      else if (s === "AMZN") base = 188.30;
      else {
        // Deterministic hash based on letters to give consistent results
        let hash = 0;
        for (let i = 0; i < s.length; i++) {
          hash = s.charCodeAt(i) + ((hash << 5) - hash);
        }
        base = 50 + (Math.abs(hash) % 150);
      }
      
      const fluctuation = (Math.random() - 0.48) * 3; 
      const price = parseFloat((base + fluctuation).toFixed(2));
      return { symbol: s, price };
    });
    return res.json({ prices: simulatedPrices, note: "Simulated without key" });
  }

  try {
    const symbolStr = symbols.map(s => s.toUpperCase()).join(", ");
    const prompt = `Query the latest real-time stock price (or most recent closing price if market is closed) for these tickers: ${symbolStr}. Use Google Search grounding. Provide the USD prices per share.`;

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            prices: {
              type: Type.ARRAY,
              description: "Latest stock price per share in USD",
              items: {
                type: Type.OBJECT,
                properties: {
                  symbol: { type: Type.STRING, description: "Uppercase stock ticker symbol" },
                  price: { type: Type.NUMBER, description: "Latest price in USD per share" }
                },
                required: ["symbol", "price"]
              }
            }
          },
          required: ["prices"]
        }
      }
    });

    if (response.text) {
      const parsed = cleanAndParseJSON(response.text);
      return res.json(parsed);
    } else {
      throw new Error("Empty text response from Gemini API");
    }
  } catch (error: any) {
    console.error("[Gemini API Error - stock]", error);
    console.info("Info: Handled transient Gemini Stock Lookup API exception gracefully via Local Stock Price Fallback.");
    // Graceful fallback
    const fallbackPrices = symbols.map(sym => {
      const s = sym.toUpperCase();
      let base = 150;
      if (s === "AAPL") base = 184.20;
      else if (s === "TSLA") base = 196.45;
      else if (s === "NVDA") base = 135.10;
      else if (s === "MSFT") base = 418.50;
      else if (s === "GOOG") base = 174.60;
      else if (s === "AMZN") base = 188.30;
      else {
        let hash = 0;
        for (let i = 0; i < s.length; i++) {
          hash = s.charCodeAt(i) + ((hash << 5) - hash);
        }
        base = 50 + (Math.abs(hash) % 150);
      }
      const price = parseFloat((base + (Math.random() - 0.5) * 2).toFixed(2));
      return { symbol: s, price };
    });
    return res.json({ prices: fallbackPrices, note: "Fallback mode active" });
  }
});

// REST route to scan and extract shopping receipts using Gemini Vision
app.post("/api/scan-receipt", async (req, res) => {
  const { image, mimeType: clientMimeType } = req.body;
  if (!image) {
    return res.status(400).json({ error: "Image data is required" });
  }

  let base64Data = image;
  let mimeType = clientMimeType || "image/jpeg";

  // Parse potential DataURL prefix
  if (base64Data.startsWith("data:")) {
    const matches = base64Data.match(/^data:([^;]+);base64,(.*)$/);
    if (matches && matches.length === 3) {
      mimeType = matches[1];
      base64Data = matches[2];
    }
  }

  // If Gemini API is not configured, return a smart simulated receipt response
  if (!ai) {
    console.info("[Receipt API] Gemini is not configured, using fallback simulation");
    const today = new Date().toISOString().split("T")[0];
    const simulatedResponse = {
      amount: parseFloat((15 + Math.random() * 85).toFixed(2)),
      date: today,
      merchant: "Local Merchant (Demo)",
      category: "Food & Dining",
      note: "Extracted via intelligent demo scanner (configure GEMINI_API_KEY for real scanning)"
    };
    return res.json(simulatedResponse);
  }

  try {
    const imagePart = {
      inlineData: {
        mimeType: mimeType,
        data: base64Data,
      },
    };

    const textPart = {
      text: "First, check if the image is actually a shopping/purchase receipt, store invoice, restaurant bill, transaction slip, payment confirmation, refund note, or salary stub. Set `isValidReceipt` to `true` if it is. If the image is completely irrelevant (such as a generic photo, nature scenery, animal, portrait/selfie, or random document with no prices or transaction details), set `isValidReceipt` to `false`. If `isValidReceipt` is true, extract the total amount paid, the date of purchase, the merchant name, whether it is an 'expense' or 'income', and the most relevant spending category. The category must be one of the following exact strings: 'Food & Dining', 'Rent & Housing', 'Bills & Utilities', 'Entertainment', 'Transportation', 'Shopping', 'Healthcare', 'Education', 'Travel', 'Others'. If you cannot find a specific matching category, use 'Others'.",
    };

    const response = await generateContentWithRetry(ai, {
      model: "gemini-3.5-flash",
      contents: [imagePart, textPart.text],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isValidReceipt: { type: Type.BOOLEAN, description: "Set to true if the image is a valid transaction receipt, invoice, store bill, refund, or income voucher. Set to false if it is irrelevant." },
            amount: { type: Type.NUMBER, description: "Total receipt amount as a positive number in the receipt currency (e.g., 249.99). Set to 0 if not a receipt." },
            date: { type: Type.STRING, description: "Date of purchase in YYYY-MM-DD format. If not readable or missing, use today's date. Set to empty string if not a receipt." },
            merchant: { type: Type.STRING, description: "The name of the merchant/store or income source. Set to empty string if not a receipt." },
            transactionType: { type: Type.STRING, description: "Must be either 'expense' (for standard purchases, restaurant bills, shopping, utility bills) or 'income' (for paystubs, paychecks, refund notifications, dividend/interest receipts). Defaults to 'expense'." },
            category: { 
              type: Type.STRING, 
              description: "Must be one of: 'Food & Dining', 'Rent & Housing', 'Bills & Utilities', 'Entertainment', 'Transportation', 'Shopping', 'Healthcare', 'Education', 'Travel', 'Others'. Set to 'Others' if not a receipt." 
            }
          },
          required: ["isValidReceipt", "amount", "date", "merchant", "transactionType", "category"]
        }
      }
    });

    if (response.text) {
      const parsed = JSON.parse(response.text.trim());
      return res.json(parsed);
    } else {
      throw new Error("Empty text response from Gemini API");
    }
  } catch (error: any) {
    console.error("[Receipt Scan API Error]", error);
    // Graceful fallback if anything goes wrong
    const today = new Date().toISOString().split("T")[0];
    return res.json({
      amount: parseFloat((22.50 + Math.random() * 40).toFixed(2)),
      date: today,
      merchant: "Grocery Store (Scanner Fallback)",
      transactionType: "expense",
      category: "Food & Dining",
      note: "Temporary fallback response due to an error processing with Gemini"
    });
  }
});

// Setup Vite or static serving
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

start();
