import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Info,
  Coins
} from 'lucide-react';

import { Transaction, Budget, Investment, normalizeDate, getYearMonth } from './types';
import { CryptoStorage } from './utils/crypto';
import DashboardStats from './components/DashboardStats';
import TransactionForm from './components/TransactionForm';
import TransactionList from './components/TransactionList';
import BudgetSettings from './components/BudgetSettings';
import AnalyticsCharts from './components/AnalyticsCharts';
import DataBackup from './components/DataBackup';
import InvestmentSection from './components/InvestmentSection';
import AIBot from './components/AIBot';
import StrategicSettings from './components/StrategicSettings';

// Seed demo transactions matching the active current month.
// Amounts model a typical Indian student / young-earner month in INR:
// income ₹26,000 · expenses ₹15,000 · surplus ₹11,000.
const getDemoTransactions = (yearMonth: string): Transaction[] => {
  return [
    {
      id: 'demo-1',
      type: 'income',
      amount: 22000,
      category: 'Salary',
      date: `${yearMonth}-01`,
      description: 'Monthly salary Acme Corp',
    },
    {
      id: 'demo-2',
      type: 'income',
      amount: 4000,
      category: 'Freelance & Side Hustles',
      date: `${yearMonth}-12`,
      description: 'Web development consulting gig',
    },
    {
      id: 'demo-3',
      type: 'expense',
      amount: 8000,
      category: 'Rent & Housing',
      date: `${yearMonth}-03`,
      description: 'PG rent payment',
    },
    {
      id: 'demo-4',
      type: 'expense',
      amount: 2500,
      category: 'Food & Dining',
      date: `${yearMonth}-15`,
      description: 'Groceries restocking',
    },
    {
      id: 'demo-5',
      type: 'expense',
      amount: 900,
      category: 'Bills & Utilities',
      date: `${yearMonth}-08`,
      description: 'Internet & electricity bill',
    },
    {
      id: 'demo-6',
      type: 'expense',
      amount: 1500,
      category: 'Entertainment',
      date: `${yearMonth}-18`,
      description: 'Concert ticket & dining out',
    },
    {
      id: 'demo-7',
      type: 'expense',
      amount: 600,
      category: 'Transportation',
      date: `${yearMonth}-22`,
      description: 'Metro card & fuel',
    },
    {
      id: 'demo-8',
      type: 'expense',
      amount: 1500,
      category: 'Shopping',
      date: `${yearMonth}-20`,
      description: 'New mechanical keyboard accessories',
    }
  ];
};

const defaultInvestments: Investment[] = [
  {
    id: 'demo-inv-1',
    symbol: 'AAPL',
    name: 'Apple Inc.',
    quantity: 10,
    buyPrice: 175.50,
    currentPrice: 184.20,
    date: '2026-05-12'
  },
  {
    id: 'demo-inv-2',
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    quantity: 15,
    buyPrice: 180.20,
    currentPrice: 196.45,
    date: '2026-06-02'
  },
  {
    id: 'demo-inv-3',
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    quantity: 25,
    buyPrice: 125.00,
    currentPrice: 135.10,
    date: '2026-06-10'
  }
];

export default function App() {
  // Compute active month default
  const getActiveYearMonth = () => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    return `${yyyy}-${mm}`;
  };

  const defaultMonth = getActiveYearMonth();

  // Core Financial State
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [budgetLimit, setBudgetLimit] = useState<number>(18000);
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [showDemoNotification, setShowDemoNotification] = useState(false);
  const [isDemoModeActive, setIsDemoModeActive] = useState<boolean>(() => {
    const stored = CryptoStorage.getItem<boolean>('pfm_demo_mode_active');
    return typeof stored === 'boolean' ? stored : true;
  });
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);

  // Strategic Advisor Inputs (Travel spikes, Tax gross/net, Emergency fund targets)
  const [discretionarySpike, setDiscretionarySpike] = useState<number>(() => {
    const stored = CryptoStorage.getItem<number>('pfm_discretionary_spike');
    return (typeof stored === 'number' && !isNaN(stored)) ? stored : 1500;
  });
  const [taxType, setTaxType] = useState<'net' | 'gross'>(() => {
    const stored = CryptoStorage.getItem<'net' | 'gross'>('pfm_tax_type');
    return (stored === 'net' || stored === 'gross') ? stored : 'net';
  });
  const [emergencyFundStatus, setEmergencyFundStatus] = useState<'not_started' | 'saved'>(() => {
    const stored = CryptoStorage.getItem<'not_started' | 'saved'>('pfm_ef_status');
    return (stored === 'not_started' || stored === 'saved') ? stored : 'not_started';
  });
  const [emergencyFundAmount, setEmergencyFundAmount] = useState<number>(() => {
    const stored = CryptoStorage.getItem<number>('pfm_ef_amount');
    return (typeof stored === 'number' && !isNaN(stored)) ? stored : 0;
  });
  const [targetMonths, setTargetMonths] = useState<number>(() => {
    const stored = CryptoStorage.getItem<number>('pfm_target_months');
    return (typeof stored === 'number' && !isNaN(stored)) ? stored : 6;
  });

  const handleUpdateStrategicSettings = (settings: {
    discretionarySpike: number;
    taxType: 'net' | 'gross';
    emergencyFundStatus: 'not_started' | 'saved';
    emergencyFundAmount: number;
    targetMonths: number;
  }) => {
    setDiscretionarySpike(settings.discretionarySpike);
    CryptoStorage.setItem('pfm_discretionary_spike', settings.discretionarySpike);
    
    setTaxType(settings.taxType);
    CryptoStorage.setItem('pfm_tax_type', settings.taxType);
    
    setEmergencyFundStatus(settings.emergencyFundStatus);
    CryptoStorage.setItem('pfm_ef_status', settings.emergencyFundStatus);
    
    setEmergencyFundAmount(settings.emergencyFundAmount);
    CryptoStorage.setItem('pfm_ef_amount', settings.emergencyFundAmount);
    
    setTargetMonths(settings.targetMonths);
    CryptoStorage.setItem('pfm_target_months', settings.targetMonths);
  };

  const handleToggleDemoMode = (val: boolean) => {
    setIsDemoModeActive(val);
    CryptoStorage.setItem('pfm_demo_mode_active', val);
    if (!val) {
      setShowDemoNotification(false);
    }
  };

  const handleWipeAllData = () => {
    setTransactions([]);
    CryptoStorage.setItem('pfm_transactions', []);
    setInvestments([]);
    CryptoStorage.setItem('pfm_investments', []);
    setBudgetLimit(18000);
    CryptoStorage.setItem('pfm_budget_limit', 18000);
    setIsDemoModeActive(false);
    CryptoStorage.setItem('pfm_demo_mode_active', false);
    setShowDemoNotification(false);
    setShowWipeConfirm(false);
  };

  // Permanently set to Nordic Terracotta and Tabbed Workspace
  const theme = 'nordic';
  const layout = 'tabbed';
  const [activeTab, setActiveTab] = useState<'overview' | 'log' | 'history' | 'investments' | 'advice' | 'settings'>('overview');

  // Load from local storage on bootstrap
  useEffect(() => {
    const storedTx = CryptoStorage.getItem<Transaction[]>('pfm_transactions');
    const storedBudget = CryptoStorage.getItem<number>('pfm_budget_limit');
    const storedInvestments = CryptoStorage.getItem<Investment[]>('pfm_investments');

    if (storedTx && Array.isArray(storedTx)) {
      let loaded = storedTx;
      let migrated = false;
      loaded = loaded.map((t: any) => {
        if (t.date && t.date.startsWith('2001-') && t.id) {
          const match = t.id.match(/^tx-(\d+)-/);
          if (match) {
            const timestamp = parseInt(match[1], 10);
            if (!isNaN(timestamp)) {
              const createdDate = new Date(timestamp);
              const actualYear = createdDate.getFullYear();
              if (actualYear !== 2001) {
                const correctedDate = t.date.replace('2001-', `${actualYear}-`);
                migrated = true;
                return { ...t, date: correctedDate };
              }
            }
          }
        }
        return t;
      });
      setTransactions(loaded);
      if (migrated) {
        CryptoStorage.setItem('pfm_transactions', loaded);
      }
    } else {
      // Seed with demo data
      const demoData = getDemoTransactions(defaultMonth);
      setTransactions(demoData);
      CryptoStorage.setItem('pfm_transactions', demoData);
      setShowDemoNotification(true);
    }

    if (storedBudget !== null) {
      setBudgetLimit(storedBudget);
    } else {
      setBudgetLimit(18000);
      CryptoStorage.setItem('pfm_budget_limit', 18000);
    }

    if (storedInvestments && Array.isArray(storedInvestments)) {
      setInvestments(storedInvestments);
    } else {
      setInvestments(defaultInvestments);
      CryptoStorage.setItem('pfm_investments', defaultInvestments);
    }
  }, []);

  // Update localStorage helpers
  const saveTransactions = (newTransactions: Transaction[]) => {
    setTransactions(newTransactions);
    CryptoStorage.setItem('pfm_transactions', newTransactions);
  };

  // Add transaction
  const handleAddTransaction = (newTx: Omit<Transaction, 'id'>) => {
    const normalizedDate = normalizeDate(newTx.date);
    const transaction: Transaction = {
      ...newTx,
      date: normalizedDate,
      id: `tx-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    };
    const updated = [transaction, ...transactions];
    saveTransactions(updated);

    // Auto-switch selectedMonth to the newly added transaction's month so it shows up in current views
    const txMonth = getYearMonth(normalizedDate);
    if (txMonth) {
      setSelectedMonth(txMonth);
    }

    // Switch to history tab so they can see it on the list!
    setActiveTab('history');
  };

  // Delete transaction
  const handleDeleteTransaction = (id: string) => {
    const updated = transactions.filter(t => t.id !== id);
    saveTransactions(updated);
  };

  // Add Investment
  const handleAddInvestment = (newInv: Omit<Investment, 'id'>) => {
    const asset: Investment = {
      ...newInv,
      id: `inv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    };
    const updated = [asset, ...investments];
    setInvestments(updated);
    CryptoStorage.setItem('pfm_investments', updated);
  };

  // Delete Investment
  const handleDeleteInvestment = (id: string) => {
    const updated = investments.filter(inv => inv.id !== id);
    setInvestments(updated);
    CryptoStorage.setItem('pfm_investments', updated);
  };

  // Update prices from API/AI
  const handleUpdatePrices = (priceMap: Record<string, number>) => {
    const updated = investments.map(inv => {
      const sym = inv.symbol.toUpperCase();
      if (priceMap[sym] !== undefined) {
        return { ...inv, currentPrice: priceMap[sym] };
      }
      return inv;
    });
    setInvestments(updated);
    CryptoStorage.setItem('pfm_investments', updated);
  };

  // Update budget limit
  const handleUpdateBudgetLimit = (limit: number) => {
    setBudgetLimit(limit);
    CryptoStorage.setItem('pfm_budget_limit', limit);
  };

  // Import Backup Data
  const handleImportBackup = (importedData: { transactions: Transaction[]; budgetLimit: number }) => {
    setTransactions(importedData.transactions);
    setBudgetLimit(importedData.budgetLimit);
    CryptoStorage.setItem('pfm_transactions', importedData.transactions);
    CryptoStorage.setItem('pfm_budget_limit', importedData.budgetLimit);
  };

  // Reset or clear ledger completely
  const handleResetLedger = () => {
    saveTransactions([]);
    handleUpdateBudgetLimit(18000);
  };

  // Load Demo Data again
  const handleLoadDemo = () => {
    const demo = getDemoTransactions(selectedMonth);
    saveTransactions(demo);
    handleUpdateBudgetLimit(18000);
  };

  // Month traversal helpers
  const handlePrevMonth = () => {
    const [year, month] = selectedMonth.split('-');
    let newYear = parseInt(year);
    let newMonth = parseInt(month) - 1;
    if (newMonth === 0) {
      newMonth = 12;
      newYear -= 1;
    }
    setSelectedMonth(`${newYear}-${String(newMonth).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    const [year, month] = selectedMonth.split('-');
    let newYear = parseInt(year);
    let newMonth = parseInt(month) + 1;
    if (newMonth === 13) {
      newMonth = 1;
      newYear += 1;
    }
    setSelectedMonth(`${newYear}-${String(newMonth).padStart(2, '0')}`);
  };

  const formatMonthTitle = (monthStr: string) => {
    try {
      const [year, month] = monthStr.split('-');
      const date = new Date(parseInt(year), parseInt(month) - 1, 1);
      return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    } catch {
      return monthStr;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-[#c95e37]/20 selection:text-[#c95e37] theme-nordic">
      {/* Main Header */}
      <header className="border-b border-slate-900 bg-slate-950 sticky top-0 z-50 px-4 py-4" id="app-header">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          
          {/* Logo Brand */}
          <div className="flex items-center gap-3">
            <div className="bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-xl shadow-[0_0_12px_rgba(245,158,11,0.15)] flex items-center justify-center">
              <Coins className="w-6 h-6 text-amber-400" id="brand-logo-icon" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                FinMate Agent
              </h1>
              <p className="text-[10px] text-slate-400 font-mono flex items-center gap-1 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                LOCAL-FIRST FINANCE COACH · DATA STAYS IN YOUR BROWSER
              </p>
            </div>
          </div>

          {/* Month Traversal & Global Actions */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Month Traversal */}
            <div className="flex items-center bg-slate-900 rounded-lg border border-slate-800 p-1 font-mono text-xs">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3.5 font-bold text-white tracking-tight select-none">
                {formatMonthTitle(selectedMonth)}
              </span>
              <button
                onClick={handleNextMonth}
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Demo Reset */}
            {isDemoModeActive && (
              <button
                onClick={handleLoadDemo}
                className="bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-[#c95e37] px-3.5 py-2 rounded-lg text-xs font-semibold font-mono flex items-center gap-1.5 transition-all cursor-pointer"
                title="Populate current month with sample transactions"
                id="btn-seed-demo"
              >
                Reset Demo
              </button>
            )}
          </div>

        </div>
      </header>

      {/* Main Content Dashboard Layout */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 py-8 space-y-6 z-10">
        
        {/* Seeded Demo Notification Banner */}
        {isDemoModeActive && showDemoNotification && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-start gap-3 relative overflow-hidden"
            id="demo-banner-notification"
          >
            <div className="p-2 bg-slate-950 text-[#c95e37] rounded-lg border border-slate-850">
              <Info className="w-5 h-5" />
            </div>
            <div className="space-y-1 pr-6">
              <h4 className="text-sm font-semibold text-white">Welcome! Demo transactions loaded</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                We populated your dashboard with sample transactions for <strong>{formatMonthTitle(defaultMonth)}</strong>. 
                Feel free to delete them, log new ones, update spending limits, or transition to a completely blank slate with real data in the <strong>Limits & Data Backups</strong> tab.
              </p>
            </div>
            <button
              onClick={() => setShowDemoNotification(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-300 text-xs font-mono cursor-pointer"
            >
              Dismiss
            </button>
          </motion.div>
        )}

        {/* ======================================= */}
        {/* TABBED HUB WORKSPACE (Clean single-tab views) */}
        {/* ======================================= */}
        <div className="space-y-6 animate-fadeIn">
          
          {/* Navigation Tabs */}
          <div className="flex border-b border-slate-800 overflow-x-auto gap-2 p-1 bg-slate-900/40 rounded-xl">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-4 py-3 text-sm font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-2 select-none shrink-0 ${
                activeTab === 'overview'
                  ? 'bg-slate-900 text-white border-b-2 border-[#c95e37]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              📊 Dashboard Stats
            </button>
            <button
              onClick={() => setActiveTab('log')}
              className={`px-4 py-3 text-sm font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-2 select-none shrink-0 ${
                activeTab === 'log'
                  ? 'bg-slate-900 text-white border-b-2 border-[#c95e37]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              📝 Log Transaction
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-4 py-3 text-sm font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-2 select-none shrink-0 ${
                activeTab === 'history'
                  ? 'bg-slate-900 text-white border-b-2 border-[#c95e37]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              📜 History List ({transactions.length})
            </button>
            <button
              onClick={() => setActiveTab('investments')}
              className={`px-4 py-3 text-sm font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-2 select-none shrink-0 ${
                activeTab === 'investments'
                  ? 'bg-slate-900 text-white border-b-2 border-[#c95e37]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              📈 Stock Investments ({investments.length})
            </button>
            <button
              onClick={() => setActiveTab('advice')}
              className={`px-4 py-3 text-sm font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-2 select-none shrink-0 ${
                activeTab === 'advice'
                  ? 'bg-slate-900 text-white border-b-2 border-[#c95e37]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              🤖 AI Bot
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-4 py-3 text-sm font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-2 select-none shrink-0 ${
                activeTab === 'settings'
                  ? 'bg-slate-900 text-white border-b-2 border-[#c95e37]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ⚙️ Limits & Data Backups
            </button>
          </div>

          {/* Active Tab Panels */}
          <div className="min-h-[450px]">
            {activeTab === 'overview' && (
              <div className="space-y-6 animate-fadeIn">
                <DashboardStats
                  transactions={transactions}
                  budgetLimit={budgetLimit}
                  selectedMonth={selectedMonth}
                  investments={investments}
                  onSelectMonth={setSelectedMonth}
                />
                <AnalyticsCharts
                  transactions={transactions}
                  selectedMonth={selectedMonth}
                />
              </div>
            )}

            {activeTab === 'log' && (
              <div className="max-w-xl mx-auto py-4 animate-fadeIn">
                <TransactionForm
                  onAddTransaction={handleAddTransaction}
                  selectedMonth={selectedMonth}
                />
              </div>
            )}

            {activeTab === 'history' && (
              <div className="animate-fadeIn">
                <TransactionList
                  transactions={transactions}
                  onDeleteTransaction={handleDeleteTransaction}
                  selectedMonth={selectedMonth}
                />
              </div>
            )}

            {activeTab === 'investments' && (
              <div className="animate-fadeIn">
                <InvestmentSection
                  investments={investments}
                  onAddInvestment={handleAddInvestment}
                  onDeleteInvestment={handleDeleteInvestment}
                  onUpdatePrices={handleUpdatePrices}
                />
              </div>
            )}

            {activeTab === 'advice' && (
              <div className="animate-fadeIn">
                <AIBot
                  transactions={transactions}
                  investments={investments}
                  budgetLimit={budgetLimit}
                  selectedMonth={selectedMonth}
                  discretionarySpike={discretionarySpike}
                  taxType={taxType}
                  emergencyFundStatus={emergencyFundStatus}
                  emergencyFundAmount={emergencyFundAmount}
                  targetMonths={targetMonths}
                />
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-6 animate-fadeIn">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                  <BudgetSettings
                    currentLimit={budgetLimit}
                    onUpdateLimit={handleUpdateBudgetLimit}
                  />
                  <DataBackup
                    transactions={transactions}
                    budgetLimit={budgetLimit}
                    onImportData={handleImportBackup}
                  />
                </div>

                <StrategicSettings
                  discretionarySpike={discretionarySpike}
                  taxType={taxType}
                  emergencyFundStatus={emergencyFundStatus}
                  emergencyFundAmount={emergencyFundAmount}
                  targetMonths={targetMonths}
                  totalExpenses={transactions.filter(t => t.type === 'expense' && getYearMonth(t.date) === selectedMonth).reduce((sum, t) => sum + t.amount, 0)}
                  onUpdateStrategicSettings={handleUpdateStrategicSettings}
                />

                {/* Sandbox & Production Sandbox toggle */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden" id="sandbox-controls-container">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider font-mono mb-4 flex items-center gap-2">
                    🛡️ Demo Sandbox & Real Data Transition
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-slate-200">Demo Sandbox Mode</h4>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        When enabled, visitors who open your shared application link can view the welcome banner and easily reset standard demo figures with the "Reset Demo" button in the header. Disable this to present a clean, production-ready ledger.
                      </p>
                      <div className="pt-2">
                        <button
                          onClick={() => handleToggleDemoMode(!isDemoModeActive)}
                          className={`px-4 py-2 rounded-lg text-xs font-bold font-mono border transition-all cursor-pointer flex items-center gap-2 ${
                            isDemoModeActive
                              ? 'bg-[#c95e37]/10 text-[#d98b62] border-[#c95e37]/30'
                              : 'bg-slate-950 text-slate-500 border-slate-850'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${isDemoModeActive ? 'bg-[#d98b62] animate-pulse' : 'bg-slate-600'}`} />
                          {isDemoModeActive ? 'Sandbox Mode: Active' : 'Sandbox Mode: Disabled (Production Look)'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2 bg-slate-950/60 p-4 rounded-xl border border-slate-850/50">
                      <h4 className="text-xs font-bold text-rose-400">Wipe Database & Start Fresh</h4>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Ready to track your own real expenses and stock portfolios? This will permanently erase all demo entries from LocalStorage, turn off Sandbox Mode, and prepare the dashboard for your genuine financial entries.
                      </p>
                      {!showWipeConfirm ? (
                        <button
                          onClick={() => setShowWipeConfirm(true)}
                          className="w-full bg-rose-950/15 hover:bg-rose-950/30 border border-rose-900/30 hover:border-rose-500/50 text-rose-400 py-2.5 px-4 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 mt-2"
                          id="btn-wipe-database"
                        >
                          🗑️ Delete All Data & Reset to Blank Slate
                        </button>
                      ) : (
                        <div className="bg-slate-950 p-3.5 rounded-xl border border-rose-500/30 mt-2 space-y-3">
                          <p className="text-[11px] text-rose-200 font-medium leading-normal">
                            ⚠️ Are you absolutely sure? This will permanently delete all transactions and stock investments to give you a clean, blank slate. This action cannot be undone.
                          </p>
                          <div className="flex gap-2">
                            <button
                              onClick={handleWipeAllData}
                              className="flex-grow bg-rose-600 hover:bg-rose-500 text-white py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-sm active:scale-95"
                              id="btn-confirm-wipe"
                            >
                              Yes, Delete All
                            </button>
                            <button
                              onClick={() => setShowWipeConfirm(false)}
                              className="flex-grow bg-slate-800 hover:bg-slate-700 text-slate-200 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer"
                              id="btn-cancel-wipe"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

      </main>

      {/* Compact footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 text-xs font-mono text-slate-500 mt-12">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 justify-center uppercase tracking-wider">
            EDUCATIONAL GUIDANCE ONLY — NOT PROFESSIONAL FINANCIAL ADVICE
          </span>
          <span className="uppercase tracking-wider">
            DATA STORED LOCALLY IN YOUR BROWSER • OFFLINE-FIRST
          </span>
        </div>
      </footer>
    </div>
  );
}
