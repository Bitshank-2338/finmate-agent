import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Trash2, 
  ArrowUpDown, 
  Filter, 
  ChevronDown, 
  Calendar, 
  AlertCircle,
  Smartphone,
  LayoutGrid,
  List,
  Layers,
  Check
} from 'lucide-react';
import { Transaction, CATEGORY_COLORS, getYearMonth } from '../types';

// Helper to dynamically calculate perfectly contrasted pastel light background and deep dark text from hex color
function getLightAndDarkColors(hex: string) {
  // Strip # if present
  const cleanedHex = hex.startsWith('#') ? hex.slice(1) : hex;
  let r = parseInt(cleanedHex.slice(0, 2), 16);
  let g = parseInt(cleanedHex.slice(2, 4), 16);
  let b = parseInt(cleanedHex.slice(4, 6), 16);

  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  // Convert back to light HSL for background (high lightness, e.g. 88% for amazing contrast)
  const bgLightness = 88; 
  const bgSaturation = Math.round(s * 100 * 0.9); // keep vibrant but pastel
  const bgHue = Math.round(h * 360);

  // Convert back to dark HSL for text (low lightness, e.g. 14% for readability)
  const textLightness = 14; 
  const textSaturation = Math.min(100, Math.round(s * 100 * 1.25));

  const bgColor = `hsl(${bgHue}, ${bgSaturation}%, ${bgLightness}%)`;
  const textColor = `hsl(${bgHue}, ${textSaturation}%, ${textLightness}%)`;

  return { bgColor, textColor };
}

interface TransactionListProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: string) => void;
  selectedMonth: string; // To filter strictly or let them see all / toggle to active month
}

export default function TransactionList({ transactions, onDeleteTransaction, selectedMonth }: TransactionListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'>('date-desc');
  const [scopeFilter, setScopeFilter] = useState<'month' | 'all'>('month');

  // Gather unique categories based on transactions
  const uniqueCategories = Array.from(new Set(transactions.map(t => t.category)));

  // Filter transactions
  const filteredTransactions = transactions.filter((t) => {
    // Search filter
    const matchesSearch =
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.category.toLowerCase().includes(searchTerm.toLowerCase());

    // Type filter
    const matchesType = typeFilter === 'all' || t.type === typeFilter;

    // Category filter
    const matchesCategory = categoryFilter === 'all' || t.category === categoryFilter;

    // Scope filter (Selected Month vs All Time)
    const matchesScope = scopeFilter === 'all' || getYearMonth(t.date) === selectedMonth;

    return matchesSearch && matchesType && matchesCategory && matchesScope;
  });

  // Sort transactions
  const sortedTransactions = [...filteredTransactions].sort((a, b) => {
    if (sortBy === 'date-desc') {
      const dateA = new Date(a.date + 'T00:00:00').getTime();
      const dateB = new Date(b.date + 'T00:00:00').getTime();
      if (dateA !== dateB) {
        return dateB - dateA;
      }
      
      // Tie-breaker: Newer (added later, has lower index in original transactions list) comes first
      const indexA = transactions.findIndex(t => t.id === a.id);
      const indexB = transactions.findIndex(t => t.id === b.id);
      return indexA - indexB;
    }
    if (sortBy === 'date-asc') {
      const dateA = new Date(a.date + 'T00:00:00').getTime();
      const dateB = new Date(b.date + 'T00:00:00').getTime();
      if (dateA !== dateB) {
        return dateA - dateB;
      }
      
      // Tie-breaker: Older (added earlier, has higher index in original transactions list) comes first
      const indexA = transactions.findIndex(t => t.id === a.id);
      const indexB = transactions.findIndex(t => t.id === b.id);
      return indexB - indexA;
    }
    if (sortBy === 'amount-desc') {
      if (b.amount !== a.amount) {
        return b.amount - a.amount;
      }
      const indexA = transactions.findIndex(t => t.id === a.id);
      const indexB = transactions.findIndex(t => t.id === b.id);
      return indexA - indexB;
    }
    if (sortBy === 'amount-asc') {
      if (a.amount !== b.amount) {
        return a.amount - b.amount;
      }
      const indexA = transactions.findIndex(t => t.id === a.id);
      const indexB = transactions.findIndex(t => t.id === b.id);
      return indexA - indexB;
    }
    return 0;
  });

  const formattedAmount = (amount: number, type: 'income' | 'expense') => {
    const formatted = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
    return type === 'income' ? `+${formatted}` : `-${formatted}`;
  };

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr + 'T00:00:00'); // Prevent timezone offset shift
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6" id="transaction-list-container">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h3 className="text-lg font-semibold text-white">Transaction History</h3>
        
        {/* Toggle Scope: Monthly vs All Time */}
        <div className="flex bg-slate-950 p-1.5 rounded-lg border border-slate-800 text-xs font-mono">
          <button
            onClick={() => setScopeFilter('month')}
            className={`px-3.5 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
              scopeFilter === 'month' 
                ? 'bg-[#c95e37] text-white shadow-md' 
                : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
            }`}
          >
            This Month
          </button>
          <button
            onClick={() => setScopeFilter('all')}
            className={`px-3.5 py-1.5 rounded-md font-semibold transition-all cursor-pointer ${
              scopeFilter === 'all' 
                ? 'bg-[#52697a] text-white shadow-md' 
                : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
            }`}
          >
            All Time ({transactions.length})
          </button>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
        {/* Search Input */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search transactions..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 text-slate-200 pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none transition-colors"
          />
        </div>

        {/* Type Filter */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
            <Filter className="w-4 h-4" />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as any);
              setCategoryFilter('all'); // Reset category on type switch
            }}
            className="w-full bg-slate-900 text-slate-200 pl-9 pr-8 py-2 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none appearance-none"
          >
            <option value="all" className="text-slate-950 bg-white font-sans font-semibold">All Types</option>
            <option value="expense" className="text-slate-950 bg-white font-sans font-semibold">Expenses Only</option>
            <option value="income" className="text-slate-950 bg-white font-sans font-semibold">Incomes Only</option>
          </select>
          <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Category Filter */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
            <Filter className="w-4 h-4" />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full bg-slate-900 text-slate-200 pl-9 pr-8 py-2 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none appearance-none"
          >
            <option value="all" className="text-slate-950 bg-white font-sans font-semibold">All Categories</option>
            {uniqueCategories.map((cat) => (
              <option key={cat} value={cat} className="text-slate-950 bg-white font-sans font-semibold">
                {cat}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Sort selector */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
            <ArrowUpDown className="w-4 h-4" />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="w-full bg-slate-900 text-slate-200 pl-9 pr-8 py-2 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none appearance-none"
          >
            <option value="date-desc" className="text-slate-950 bg-white font-sans font-semibold">Newest First</option>
            <option value="date-asc" className="text-slate-950 bg-white font-sans font-semibold">Oldest First</option>
            <option value="amount-desc" className="text-slate-950 bg-white font-sans font-semibold">Highest Amount</option>
            <option value="amount-asc" className="text-slate-950 bg-white font-sans font-semibold">Lowest Amount</option>
          </select>
          <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Transactions List Table / Row-view */}
      <div>
        {sortedTransactions.length === 0 ? (
          <div className="text-center py-12 bg-slate-950 border border-dashed border-slate-800 rounded-xl px-4">
            <AlertCircle className="w-8 h-8 text-slate-600 mx-auto mb-2 animate-bounce" />
            <p className="text-slate-400 font-medium">No transactions found</p>
            <p className="text-slate-600 text-xs mt-1">Try adjusting your search query, filters, or log a new transaction.</p>
            {scopeFilter === 'month' && transactions.length > 0 && (
              <p className="text-amber-500/90 text-xs font-mono mt-4 max-w-md mx-auto leading-relaxed border border-amber-500/20 bg-amber-500/5 p-3 rounded-lg">
                💡 <strong>Heads up:</strong> You have <strong>{transactions.length}</strong> transaction{transactions.length === 1 ? '' : 's'} logged in other months. Since you are filtered to "This Month", they are hidden. Switch to <strong className="underline hover:text-amber-400 cursor-pointer" onClick={() => setScopeFilter('all')}>"All Time"</strong> or adjust the month header to see them.
              </p>
            )}
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table (Screens larger than sm) - KEPT THE SAME */}
            <div className="hidden sm:block overflow-x-auto">
              <div className="space-y-2.5 min-w-[500px] md:min-w-0">
                {/* Table Header mock */}
                <div className="grid grid-cols-12 px-4 py-2 text-xs font-mono text-slate-500 uppercase tracking-wider select-none">
                  <div className="col-span-5">Description / Category</div>
                  <div className="col-span-3">Date</div>
                  <div className="col-span-3 text-right">Amount</div>
                  <div className="col-span-1 text-center">Action</div>
                </div>

                <AnimatePresence initial={false}>
                  {sortedTransactions.map((t) => {
                    const color = CATEGORY_COLORS[t.category] || '#6B7280';
                    return (
                      <motion.div
                        key={t.id}
                        initial={{ opacity: 0, height: 0, y: -10 }}
                        animate={{ opacity: 1, height: 'auto', y: 0 }}
                        exit={{ opacity: 0, height: 0, y: -10 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        className="grid grid-cols-12 items-center bg-slate-950 hover:bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-xl px-4 py-3 transition-colors group shadow-sm"
                        id={`transaction-row-${t.id}`}
                      >
                        {/* Desc and Category */}
                        <div className="col-span-5 flex items-center gap-3">
                          {/* Color dot */}
                          <span 
                            className="w-3 h-3 rounded-full flex-shrink-0" 
                            style={{ backgroundColor: color }}
                          />
                          <div className="overflow-hidden">
                            <span className="text-sm font-bold text-white block truncate">
                              {t.description}
                            </span>
                            <span 
                              className="text-xs font-bold px-2.5 py-0.5 rounded inline-block mt-1 border"
                              style={{
                                backgroundColor: getLightAndDarkColors(color).bgColor,
                                color: getLightAndDarkColors(color).textColor,
                                borderColor: `${color}40`
                              }}
                            >
                              {t.category}
                            </span>
                          </div>
                        </div>

                        {/* Date */}
                        <div className="col-span-3 flex items-center gap-1.5 text-xs font-semibold text-slate-300 font-mono">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {formatDate(t.date)}
                        </div>

                        {/* Amount */}
                        <div className="col-span-3 text-right font-bold font-mono text-sm">
                          <span className={t.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}>
                            {formattedAmount(t.amount, t.type)}
                          </span>
                        </div>

                        {/* Delete Action */}
                        <div className="col-span-1 flex justify-center">
                          <button
                            onClick={() => onDeleteTransaction(t.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 active:scale-95 transition-all opacity-40 group-hover:opacity-100 cursor-pointer"
                            title="Delete transaction"
                            id={`btn-delete-transaction-${t.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>

            {/* Mobile Specific Highly Legible Layout Views */}
            <div className="block sm:hidden space-y-4">
              {/* Mobile Transaction List */}
              <div className="space-y-3">
                <AnimatePresence initial={false}>
                  {sortedTransactions.map((t) => {
                    const color = CATEGORY_COLORS[t.category] || '#6B7280';

                    // Premium, permanent, highly legible layout for transaction entries on mobile
                    return (
                      <motion.div
                        key={t.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="bg-slate-900 border border-slate-750 rounded-xl p-3.5 space-y-2.5 relative overflow-hidden shadow-sm"
                        style={{ borderLeft: `4px solid ${color}` }}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="overflow-hidden">
                            <span 
                              className="text-[9px] font-extrabold px-2 py-0.5 rounded uppercase font-mono tracking-wider border inline-block"
                              style={{
                                backgroundColor: getLightAndDarkColors(color).bgColor,
                                color: getLightAndDarkColors(color).textColor,
                                borderColor: `${color}40`
                              }}
                            >
                              {t.category}
                            </span>
                            <h4 className="text-xs font-bold text-white mt-1.5 font-sans truncate max-w-[170px]">
                              {t.description}
                            </h4>
                          </div>

                          <div className="text-right shrink-0">
                            <span className={`text-xs font-bold font-mono block ${t.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {formattedAmount(t.amount, t.type)}
                            </span>
                            <span className="text-[10px] text-slate-200 font-bold font-mono block mt-0.5">
                              {formatDate(t.date)}
                            </span>
                          </div>
                        </div>

                        <div className="border-t border-slate-850 pt-2 flex justify-end">
                          <button
                            onClick={() => onDeleteTransaction(t.id)}
                            className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 py-1.5 px-3 rounded-lg text-xs font-bold font-mono flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer min-h-[40px]"
                            title="Delete transaction"
                            id={`btn-delete-transaction-mobile-${t.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          </>
        )}
      </div>

      {/* If some transactions are hidden because of scope/filters */}
      {scopeFilter === 'month' && transactions.length > filteredTransactions.length && (
        <div className="mt-4 p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl text-xs text-slate-300 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono">
          <div className="flex items-center gap-2">
            <span className="text-amber-500 font-bold">💡 Tip:</span>
            <span>
              Showing {filteredTransactions.length} of {transactions.length} logged transactions.
              <strong> {transactions.length - filteredTransactions.length} transaction{transactions.length - filteredTransactions.length === 1 ? ' is' : 's are'} in other months</strong>.
            </span>
          </div>
          <button
            onClick={() => setScopeFilter('all')}
            className="text-[#c95e37] hover:text-[#d98b62] hover:underline font-bold font-sans text-xs shrink-0 cursor-pointer border border-[#c95e37]/20 bg-[#c95e37]/5 px-3 py-1.5 rounded-lg transition-all"
          >
            Show All Time
          </button>
        </div>
      )}
    </div>
  );
}
