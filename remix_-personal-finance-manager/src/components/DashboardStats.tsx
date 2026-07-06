import { motion } from 'motion/react';
import { TrendingUp, TrendingDown, Wallet, ShieldCheck, Percent } from 'lucide-react';
import { Transaction, Investment, getYearMonth } from '../types';

interface DashboardStatsProps {
  transactions: Transaction[];
  budgetLimit: number;
  selectedMonth: string; // "YYYY-MM"
  investments?: Investment[];
  onSelectMonth?: (month: string) => void;
}

export default function DashboardStats({ transactions, budgetLimit, selectedMonth, investments = [], onSelectMonth }: DashboardStatsProps) {
  // Filter transactions for the selected month
  const monthlyTransactions = transactions.filter(t => getYearMonth(t.date) === selectedMonth);

  // Find all other unique months where the user has logged transactions
  const allMonthsWithTx = Array.from(
    new Set(transactions.map(t => getYearMonth(t.date)))
  ).filter(m => m && m !== selectedMonth).sort();

  // Calculate monthly stats
  const monthlyIncome = monthlyTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const monthlyExpense = monthlyTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  // Calculate lifetime/overall balance
  const totalIncomeAllTime = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenseAllTime = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const overallBalance = totalIncomeAllTime - totalExpenseAllTime;
  const monthlyNet = monthlyIncome - monthlyExpense;

  // Budget calculations
  const budgetRatio = budgetLimit > 0 ? (monthlyExpense / budgetLimit) * 100 : 0;
  const isOver80 = budgetRatio >= 80 && budgetRatio < 100;
  const isOver100 = budgetRatio >= 100;

  // Month formatter
  const formatMonthName = (monthStr: string) => {
    try {
      const [year, month] = monthStr.split('-');
      const date = new Date(parseInt(year), parseInt(month) - 1, 1);
      return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    } catch {
      return monthStr;
    }
  };

  const formattedAmount = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  return (
    <div className="space-y-6">
      {/* Month Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between bg-slate-900 border border-slate-800 rounded-2xl p-6 gap-4 animate-fadeIn" id="dashboard-month-header">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-slate-400">Viewing Dashboard for</span>
          <h2 className="text-3xl font-bold tracking-tight text-white mt-1">
            {formatMonthName(selectedMonth)}
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-slate-950 text-emerald-400 px-4 py-2 rounded-xl border border-slate-800 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" id="secure-shield" />
            <span className="text-xs font-semibold font-mono uppercase tracking-wider">100% Offline · Data In Your Browser</span>
          </div>
        </div>
      </div>

      {/* Quick Month Switcher if there are other months with transactions */}
      {allMonthsWithTx.length > 0 && onSelectMonth && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-900 border border-slate-800 px-6 py-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs font-mono animate-fadeIn"
        >
          <div className="flex items-center gap-2">
            <span className="text-amber-500 font-bold">📅 Note:</span>
            <span className="text-slate-300">
              You have logged transactions in other months too. Click to jump to:
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {allMonthsWithTx.map(m => (
              <button
                key={m}
                onClick={() => onSelectMonth(m)}
                className="bg-slate-950 hover:bg-[#c95e37]/10 hover:text-[#c95e37] border border-slate-800 text-slate-300 px-3 py-1.5 rounded-lg transition-all cursor-pointer font-semibold text-[11px] font-sans"
              >
                {formatMonthName(m)}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Grid of Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Balance Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all rounded-2xl p-6 flex items-start justify-between group relative overflow-hidden"
          id="stat-card-balance"
        >
          <div className="space-y-3 z-10">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest block">Total Balance</span>
            <span className={`text-3xl font-bold tracking-tight block transition-colors ${overallBalance >= 0 ? 'text-white' : 'text-rose-400'}`}>
              {formattedAmount(overallBalance)}
            </span>
            <span className="text-xs text-slate-500 block font-mono">
              Saved offline capital
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 text-slate-300 border border-slate-800 group-hover:scale-105 transition-transform">
            <Wallet className="w-5 h-5 text-indigo-400" />
          </div>
        </motion.div>

        {/* Monthly Income Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all rounded-2xl p-6 flex items-start justify-between group relative overflow-hidden"
          id="stat-card-income"
        >
          <div className="space-y-3 z-10">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest block">Monthly Income</span>
            <span className="text-3xl font-bold tracking-tight text-emerald-500 block">
              {formattedAmount(monthlyIncome)}
            </span>
            <span className="text-xs text-slate-500 block font-mono">
              Earned this month
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 text-slate-300 border border-slate-800 group-hover:scale-105 transition-transform">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
          </div>
        </motion.div>

        {/* Monthly Expenses Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all rounded-2xl p-6 flex items-start justify-between group relative overflow-hidden"
          id="stat-card-expenses"
        >
          <div className="space-y-3 z-10">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest block">Monthly Expenses</span>
            <span className="text-3xl font-bold tracking-tight text-rose-500 block">
              {formattedAmount(monthlyExpense)}
            </span>
            <span className="text-xs text-slate-500 block font-mono">
              Spent this month
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 text-slate-300 border border-slate-800 group-hover:scale-105 transition-transform">
            <TrendingDown className="w-5 h-5 text-rose-400" />
          </div>
        </motion.div>

        {/* Net Savings Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.15 }}
          className="bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all rounded-2xl p-6 flex items-start justify-between group relative overflow-hidden"
          id="stat-card-savings"
        >
          <div className="space-y-3 z-10">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest block">Monthly Net Savings</span>
            <span className={`text-3xl font-bold tracking-tight block ${monthlyNet >= 0 ? 'text-teal-400' : 'text-rose-400'}`}>
              {formattedAmount(monthlyNet)}
            </span>
            <span className="text-xs text-slate-500 block font-mono">
              {monthlyIncome > 0 ? `${((monthlyNet / monthlyIncome) * 100).toFixed(0)}% saved` : 'No income registered'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 text-slate-300 border border-slate-800 group-hover:scale-105 transition-transform">
            <Percent className="w-5 h-5 text-teal-400" />
          </div>
        </motion.div>
      </div>

      {/* Budget Progress Bar & Warning Badges */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
        id="budget-progress-container"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold text-white">Budget Monitor</h3>
              {isOver100 && (
                <span className="bg-rose-500/10 text-rose-400 border border-rose-500/30 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded animate-pulse">
                  Over Budget Limit
                </span>
              )}
              {isOver80 && (
                <span className="bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded animate-pulse">
                  Critical Warning (80%+)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Budget limit: <strong className="text-slate-200">{formattedAmount(budgetLimit)}</strong> • Spent this month: <strong className="text-slate-200">{formattedAmount(monthlyExpense)}</strong>
            </p>
          </div>
          <div className="text-right">
            <span className={`text-2xl font-bold tracking-tight font-mono ${
              isOver100 ? 'text-rose-500' : isOver80 ? 'text-amber-400' : 'text-emerald-500'
            }`}>
              {budgetRatio.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-400 block font-mono">of budget used</span>
          </div>
        </div>

        {/* Custom Visual Bar */}
        <div className="relative h-4 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-850 p-[2px]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(budgetRatio, 100)}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className={`h-full rounded-full ${
              isOver100 
                ? 'bg-rose-500' 
                : isOver80 
                  ? 'bg-amber-500' 
                  : 'bg-emerald-500'
            }`}
          />
        </div>

        {/* Legend / Info footer */}
        <div className="flex justify-between text-[11px] font-mono text-slate-500">
          <span>0%</span>
          <span>50%</span>
          <span className={isOver80 ? 'text-amber-500 font-bold' : ''}>80% Limit</span>
          <span className={isOver100 ? 'text-rose-500 font-bold' : ''}>100% Budget</span>
        </div>
      </motion.div>

      {/* Investment Portfolio Summary Dashboard Card (Separate) */}
      {investments && investments.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.22 }}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
          id="dashboard-investments-summary"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-850 pb-3">
            <div className="space-y-0.5">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                📈 Stock Market Investments Summary
              </h3>
              <p className="text-xs text-slate-400">
                Asset valuation tracked securely with real-time AI grounding.
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono text-slate-500 block uppercase">Net Return</span>
              <span className={`text-xl font-bold font-mono ${
                investments.reduce((sum, inv) => sum + (inv.currentPrice - inv.buyPrice) * inv.quantity, 0) >= 0 
                  ? 'text-emerald-400' 
                  : 'text-rose-400'
              }`}>
                {investments.reduce((sum, inv) => sum + (inv.currentPrice - inv.buyPrice) * inv.quantity, 0) >= 0 ? '+' : ''}
                {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
                  investments.reduce((sum, inv) => sum + (inv.currentPrice - inv.buyPrice) * inv.quantity, 0)
                )}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
              <span className="text-[10px] font-mono uppercase text-slate-500 block">Total Cost Basis</span>
              <span className="text-lg font-bold text-white block mt-1">
                {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
                  investments.reduce((sum, inv) => sum + inv.buyPrice * inv.quantity, 0)
                )}
              </span>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
              <span className="text-[10px] font-mono uppercase text-slate-500 block">Current Value</span>
              <span className="text-lg font-bold text-white block mt-1">
                {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
                  investments.reduce((sum, inv) => sum + inv.currentPrice * inv.quantity, 0)
                )}
              </span>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-850">
              <span className="text-[10px] font-mono uppercase text-slate-500 block">Total Profit / Loss (%)</span>
              <span className={`text-lg font-bold block mt-1 ${
                investments.reduce((sum, inv) => sum + (inv.currentPrice - inv.buyPrice) * inv.quantity, 0) >= 0 
                  ? 'text-emerald-400' 
                  : 'text-rose-400'
              }`}>
                {investments.reduce((sum, inv) => sum + (inv.currentPrice - inv.buyPrice) * inv.quantity, 0) >= 0 ? '+' : ''}
                {(
                  (investments.reduce((sum, inv) => sum + (inv.currentPrice - inv.buyPrice) * inv.quantity, 0) /
                    (investments.reduce((sum, inv) => sum + inv.buyPrice * inv.quantity, 0) || 1)) *
                  100
                ).toFixed(2)}%
              </span>
            </div>
          </div>

          {/* Holdings Sparkline/Ticker Badges */}
          <div className="space-y-2 pt-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">Individual Holdings Performance:</span>
            <div className="flex flex-wrap gap-2">
              {investments.map(inv => {
                const diff = inv.currentPrice - inv.buyPrice;
                const pct = inv.buyPrice > 0 ? (diff / inv.buyPrice) * 100 : 0;
                const isUp = diff >= 0;
                return (
                  <div 
                    key={inv.id} 
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border flex items-center gap-1.5 ${
                      isUp 
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                    }`}
                  >
                    <span>{inv.symbol}</span>
                    <span className="font-bold">{inv.currentPrice.toFixed(2)}</span>
                    <span className="text-[10px]">({isUp ? '▲' : '▼'} {pct.toFixed(1)}%)</span>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
