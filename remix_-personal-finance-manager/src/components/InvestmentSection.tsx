import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  TrendingUp, 
  TrendingDown, 
  Plus, 
  Trash2, 
  RefreshCw, 
  DollarSign, 
  Activity, 
  Calendar, 
  Search,
  Sparkles,
  Info,
  Smartphone,
  LayoutGrid,
  List,
  Layers,
  Check,
  WifiOff,
  Globe,
  Coins,
  ChevronDown,
  ArrowRight
} from 'lucide-react';
import { Investment, fetchWithRetry } from '../types';
import { WORLD_CURRENCIES, formatCurrencyValue, convertCurrency } from '../utils/currencies';
import { CryptoStorage } from '../utils/crypto';

// Helper to map currency codes to country flags
const getCurrencyFlag = (code: string): string => {
  const flags: Record<string, string> = {
    USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', JPY: '🇯🇵', CAD: '🇨🇦', AUD: '🇦🇺', CHF: '🇨🇭', CNY: '🇨🇳',
    INR: '🇮🇳', SGD: '🇸🇬', HKD: '🇭🇰', NZD: '🇳🇿', KRW: '🇰🇷', BRL: '🇧🇷', RUB: '🇷🇺', ZAR: '🇿🇦',
    MXN: '🇲🇽', TRY: '🇹🇷', SAR: '🇸🇦', AED: '🇦🇪', ILS: '🇮🇱', SEK: '🇸🇪', NOK: '🇳🇴', DKK: '🇩🇰',
    PLN: '🇵🇱', THB: '🇹🇭', IDR: '🇮🇩', MYR: '🇲🇾', PHP: '🇵🇭', VND: '🇻🇳', TWD: '🇹🇼', ARS: '🇦🇷',
    COP: '🇨🇴', CLP: '🇨🇱', PEN: '🇵🇪', EGP: '🇪🇬', NGN: '🇳🇬', KES: '🇰🇪', GHS: '🇬🇭', MAD: '🇲🇦',
    DZD: '🇩🇿', TND: '🇹🇳', PKR: '🇵🇰', BDT: '🇧🇩', LKR: '🇱🇰', QAR: '🇶🇦', KWD: '🇰🇼', OMR: '🇴🇲',
    BHD: '🇧🇭', JOD: '🇯🇴', HUF: '🇭🇺', CZK: '🇨🇿', RON: '🇷🇴', BGN: '🇧🇬', ISK: '🇮🇸', UAH: '🇺🇦',
    KZT: '🇰🇿', UZS: '🇺🇿', AFN: '🇦🇫', NPR: '🇳🇵', BTN: '🇧🇹', MVR: '🇲🇻', MMR: '🇲🇲', KHR: '🇰🇭',
    LAK: '🇱🇦', MNT: '🇲🇳', IQD: '🇮🇶', IRR: '🇮🇷', SYP: '🇸🇾', YER: '🇾🇪', LBP: '🇱🇧', KPW: '🇰🇵',
    UYU: '🇺🇾', PYG: '🇵🇾', BOB: '🇧🇴', VEF: '🇻🇪', HTG: '🇭🇹', DOP: '🇩🇴', CUP: '🇨🇺', CRC: '🇨🇷',
    PAB: '🇵🇦', NIO: '🇳🇮', HNL: '🇭🇳', GTQ: '🇬🇹', BZD: '🇧🇿', JMD: '🇯🇲', TTD: '🇹🇹', BBD: '🇧🇧',
    BSD: '🇧🇸', KYD: '🇰🇾', SRD: '🇸🇷', GYD: '🇬🇾', FJD: '🇫🇯', PGK: '🇵🇬', SBD: '🇸🇧', VUV: '🇻🇺',
    TOP: '🇹🇴', WST: '🇼🇸', UGX: '🇺🇬', TZS: '🇹🇿', RWF: '🇷🇼', ETB: '🇪🇹', SDG: '🇸🇩', SSP: '🇸🇸',
    LYD: '🇱🇾', SLL: '🇸🇱', LRD: '🇱🇷', GMD: '🇬🇲', GNF: '🇬🇳', AOA: '🇦🇴', MZN: '🇲🇿', ZMW: '🇿🇲',
    MWK: '🇲🇼', BWP: '🇧🇼', SZL: '🇸🇿', LSL: '🇱🇸', NAD: '🇳🇦', MGA: '🇲🇬', MUR: '🇲🇺', SCR: '🇸🇨',
    CVE: '🇨🇻', DJF: '🇩🇯', ERN: '🇪🇷', SOS: '🇸🇴', BIF: '🇧🇮', CDF: '🇨🇩', KMF: '🇰🇲', ZWG: '🇿🇼'
  };
  return flags[code] || '🏳️';
};

interface InvestmentSectionProps {
  investments: Investment[];
  onAddInvestment: (inv: Omit<Investment, 'id'>) => void;
  onDeleteInvestment: (id: string) => void;
  onUpdatePrices: (prices: Record<string, number>) => void;
}

export default function InvestmentSection({
  investments,
  onAddInvestment,
  onDeleteInvestment,
  onUpdatePrices
}: InvestmentSectionProps) {
  // Portfolio base currency for global overview (e.g. USD, EUR, INR)
  const [portfolioBaseCurrency, setPortfolioBaseCurrency] = useState<string>(() => {
    const stored = CryptoStorage.getItem<string>('pfm_portfolio_base_currency');
    return (typeof stored === 'string' && stored.length > 0 && !stored.startsWith('U2FsdGVkX1')) ? stored : 'USD';
  });

  const handleBaseCurrencyChange = (code: string) => {
    setPortfolioBaseCurrency(code);
    CryptoStorage.setItem('pfm_portfolio_base_currency', code);
  };

  // Form State
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedCurrency, setSelectedCurrency] = useState('USD');
  const [customExchangeRate, setCustomExchangeRate] = useState('1.0');
  const [searchCurrencyQuery, setSearchCurrencyQuery] = useState('');
  const [isCurrencyDropdownOpen, setIsCurrencyDropdownOpen] = useState(false);

  // Per-row target conversion currencies (mapping: investmentId -> currencyCode)
  const [rowConversions, setRowConversions] = useState<Record<string, string>>({});

  // Active currency view tab filter ('ALL' or specific currency code like 'INR')
  const [activeCurrencyTab, setActiveCurrencyTab] = useState('ALL');

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [refreshSuccess, setRefreshSuccess] = useState(false);
  const [offlineAttempt, setOfflineAttempt] = useState(false);

  const currencyDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (currencyDropdownRef.current && !currencyDropdownRef.current.contains(event.target as Node)) {
        setIsCurrencyDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update default custom exchange rate when currency changes
  const handleCurrencySelect = (code: string) => {
    setSelectedCurrency(code);
    const curr = WORLD_CURRENCIES.find(c => c.code === code);
    if (curr) {
      setCustomExchangeRate(curr.usdToLocal.toString());
    }
    setIsCurrencyDropdownOpen(false);
    setSearchCurrencyQuery('');
  };

  // Form submission handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol || !name || !quantity || !buyPrice) return;

    onAddInvestment({
      symbol: symbol.toUpperCase().trim(),
      name: name.trim(),
      quantity: parseFloat(quantity),
      buyPrice: parseFloat(buyPrice),
      currentPrice: parseFloat(buyPrice), // default current price to buy price initially
      date,
      currencyCode: selectedCurrency,
      exchangeRate: parseFloat(customExchangeRate) || 1
    });

    // Reset Form
    setSymbol('');
    setName('');
    setQuantity('');
    setBuyPrice('');
  };

  // Quick auto-fill helper for common stocks
  const handleAutoFill = (sym: string, compName: string, estPrice: number, currCode = 'USD') => {
    setSymbol(sym);
    setName(compName);
    setBuyPrice(estPrice.toString());
    handleCurrencySelect(currCode);
  };

  // AI-powered price refresh
  const handleRefreshPrices = async () => {
    if (investments.length === 0) return;

    if (!navigator.onLine) {
      setOfflineAttempt(true);
      setTimeout(() => setOfflineAttempt(false), 5000);
      return;
    }

    setIsRefreshing(true);
    setRefreshError(null);
    setRefreshSuccess(false);

    const symbols = Array.from(new Set(investments.map(inv => inv.symbol)));

    try {
      const response = await fetchWithRetry('/api/stock-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols })
      });

      const data = await response.json();

      if (data.prices && Array.isArray(data.prices)) {
        const priceMap: Record<string, number> = {};
        data.prices.forEach((item: { symbol: string; price: number }) => {
          priceMap[item.symbol.toUpperCase()] = item.price;
        });
        
        onUpdatePrices(priceMap);
        setRefreshSuccess(true);
        setTimeout(() => setRefreshSuccess(false), 3000);
      } else {
        throw new Error(data.error || 'Invalid server response');
      }
    } catch (err: any) {
      console.error('Failed to update stock prices:', err);
      setRefreshError('Could not fetch real-time market data. Simulated backup pricing applied.');
      
      const priceMap: Record<string, number> = {};
      investments.forEach(inv => {
        const changePct = 1 + (Math.random() - 0.48) * 0.05; // -2.4% to +2.6% swing
        priceMap[inv.symbol.toUpperCase()] = parseFloat((inv.currentPrice * changePct).toFixed(2));
      });
      onUpdatePrices(priceMap);
      setTimeout(() => setRefreshError(null), 5000);
    } finally {
      setIsRefreshing(false);
    }
  };

  // 1. Resolve and normalise investments into USD standard pivot first
  const resolvedInvestments = investments.map(inv => {
    const currencyCode = inv.currencyCode || 'USD';
    const purchaseRate = inv.exchangeRate || (WORLD_CURRENCIES.find(c => c.code === currencyCode)?.usdToLocal || 1);
    const currentRate = WORLD_CURRENCIES.find(c => c.code === currencyCode)?.usdToLocal || 1;

    const localCostBasis = inv.buyPrice * inv.quantity;
    const localCurrentValue = inv.currentPrice * inv.quantity;
    const localPnL = localCurrentValue - localCostBasis;

    // Convert local currency to USD (Pivot)
    const usdCostBasis = localCostBasis / purchaseRate;
    const usdCurrentValue = localCurrentValue / currentRate;
    const usdPnL = usdCurrentValue - usdCostBasis;

    const pnlPercent = usdCostBasis > 0 ? (usdPnL / usdCostBasis) * 100 : 0;

    return {
      ...inv,
      currencyCode,
      purchaseRate,
      currentRate,
      localCostBasis,
      localCurrentValue,
      localPnL,
      usdCostBasis,
      usdCurrentValue,
      usdPnL,
      pnlPercent
    };
  });

  // 2. Portfolio aggregates in user's selected Portfolio Base Currency
  const totalUsdCostBasis = resolvedInvestments.reduce((sum, inv) => sum + inv.usdCostBasis, 0);
  const totalUsdCurrentValue = resolvedInvestments.reduce((sum, inv) => sum + inv.usdCurrentValue, 0);
  const totalUsdProfitLoss = totalUsdCurrentValue - totalUsdCostBasis;
  const totalProfitLossPercent = totalUsdCostBasis > 0 ? (totalUsdProfitLoss / totalUsdCostBasis) * 100 : 0;

  // Convert aggregates to Portfolio Base Currency
  const baseCurrencyInfo = WORLD_CURRENCIES.find(c => c.code === portfolioBaseCurrency) || WORLD_CURRENCIES[0];
  const portfolioCostBasisBase = totalUsdCostBasis * baseCurrencyInfo.usdToLocal;
  const portfolioCurrentValueBase = totalUsdCurrentValue * baseCurrencyInfo.usdToLocal;
  const portfolioProfitLossBase = totalUsdProfitLoss * baseCurrencyInfo.usdToLocal;

  // 3. Keep different currencies clear and separated
  // Get all unique currency codes currently present in the portfolio
  const portfolioCurrencies = Array.from(new Set(resolvedInvestments.map(inv => inv.currencyCode)));

  // Group investments by currency
  const groupedInvestments = portfolioCurrencies.reduce<Record<string, typeof resolvedInvestments>>((acc, code) => {
    acc[code] = resolvedInvestments.filter(inv => inv.currencyCode === code);
    return acc;
  }, {});

  // Currencies to display in listings
  const filteredCurrencies = activeCurrencyTab === 'ALL' 
    ? portfolioCurrencies 
    : portfolioCurrencies.filter(c => c === activeCurrencyTab);

  // Filtered list of currencies for dropdown selectors
  const filteredWorldCurrencies = WORLD_CURRENCIES.filter(curr => {
    const query = searchCurrencyQuery.toLowerCase();
    return (
      curr.code.toLowerCase().includes(query) ||
      curr.name.toLowerCase().includes(query) ||
      curr.country.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6" id="investment-workspace">
      
      {/* Portfolio Banner Stats & Base Currency Selection */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden space-y-6">
        
        {/* Top Header Row of Stats Card */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-xs font-bold font-mono text-[#d98b62] uppercase tracking-widest flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 animate-spin-slow" /> Global Asset Portfolio Summarizer
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Multi-currency holdings unified and converted in real-time.
            </p>
          </div>

          {/* Portfolio Base Currency Picker */}
          <div className="flex items-center gap-2 bg-slate-950 px-3.5 py-1.5 rounded-xl border border-slate-850">
            <span className="text-[10px] font-mono text-slate-400 font-bold">Unify Portfolio In:</span>
            <select
              value={portfolioBaseCurrency}
              onChange={(e) => handleBaseCurrencyChange(e.target.value)}
              className="bg-transparent text-xs font-bold text-white font-mono focus:outline-none cursor-pointer"
            >
              {WORLD_CURRENCIES.map(curr => (
                <option key={curr.code} value={curr.code} className="text-slate-950 bg-white font-mono text-xs">
                  {getCurrencyFlag(curr.code)} {curr.code} ({curr.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Global Financial Stats in Base Currency */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          
          {/* Cost Basis */}
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">Total Invested Capital</span>
            <div className="flex items-center gap-1.5">
              <span className="text-2xl font-bold text-white">
                {formatCurrencyValue(portfolioCostBasisBase, portfolioBaseCurrency)}
              </span>
            </div>
            <span className="text-[10px] text-slate-500 font-mono block">
              Converted purchase value
            </span>
          </div>

          {/* Current Value */}
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">Current Portfolio Value</span>
            <div className="flex items-center gap-1.5">
              <span className="text-2xl font-bold text-white">
                {formatCurrencyValue(portfolioCurrentValueBase, portfolioBaseCurrency)}
              </span>
            </div>
            <span className="text-[10px] text-slate-500 font-mono block">
              Current asset pricing converted
            </span>
          </div>

          {/* Net Profit & Loss */}
          <div className="space-y-1 col-span-1 md:col-span-2 bg-slate-950 p-4 rounded-xl border border-slate-850 flex flex-col justify-between">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Net Portfolio Profit / Loss</span>
              {totalUsdProfitLoss >= 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <TrendingUp className="w-3.5 h-3.5" /> UP TREND
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                  <TrendingDown className="w-3.5 h-3.5" /> DOWN TREND
                </span>
              )}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className={`text-2xl font-bold ${totalUsdProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {totalUsdProfitLoss >= 0 ? '+' : ''}
                {formatCurrencyValue(portfolioProfitLossBase, portfolioBaseCurrency)}
              </span>
              <span className={`text-xs font-mono font-bold ${totalUsdProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                ({totalUsdProfitLoss >= 0 ? '+' : ''}{totalProfitLossPercent.toFixed(2)}%)
              </span>
            </div>
            <p className="text-[10px] text-slate-500 font-mono mt-1">
              Reflected in <strong className="text-slate-300 font-semibold">{portfolioBaseCurrency}</strong> based on standard global conversion rates.
            </p>
          </div>

        </div>

        {/* Currency Diversity Allocation Bar */}
        {portfolioCurrencies.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-800/55">
            <span className="text-[9px] font-mono uppercase tracking-widest text-slate-400 block font-semibold">
              Asset Currency Diversity Allocation
            </span>
            <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden flex">
              {portfolioCurrencies.map((code) => {
                const group = groupedInvestments[code];
                const groupUsdValue = group.reduce((sum, i) => sum + i.usdCurrentValue, 0);
                const pct = totalUsdCurrentValue > 0 ? (groupUsdValue / totalUsdCurrentValue) * 100 : 0;
                
                // Color mapping
                const colors: Record<string, string> = {
                  USD: 'bg-emerald-500', EUR: 'bg-[#c95e37]', GBP: 'bg-indigo-500', 
                  JPY: 'bg-amber-500', INR: 'bg-sky-500', CAD: 'bg-teal-500'
                };
                const bgClass = colors[code] || 'bg-slate-600';
                
                if (pct <= 0) return null;
                return (
                  <div 
                    key={code}
                    className={`${bgClass} h-full`}
                    style={{ width: `${pct}%` }}
                    title={`${code}: ${pct.toFixed(1)}%`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {portfolioCurrencies.map((code) => {
                const group = groupedInvestments[code];
                const groupUsdValue = group.reduce((sum, i) => sum + i.usdCurrentValue, 0);
                const groupNativeValue = group.reduce((sum, i) => sum + i.localCurrentValue, 0);
                const pct = totalUsdCurrentValue > 0 ? (groupUsdValue / totalUsdCurrentValue) * 100 : 0;
                
                const colors: Record<string, string> = {
                  USD: 'text-emerald-400', EUR: 'text-[#d98b62]', GBP: 'text-indigo-400', 
                  JPY: 'text-amber-400', INR: 'text-sky-400', CAD: 'text-teal-400'
                };
                const textColor = colors[code] || 'text-slate-400';

                return (
                  <div key={code} className="flex items-center gap-1 text-[10px] font-mono">
                    <span className={textColor}>{getCurrencyFlag(code)} {code}</span>
                    <span className="text-slate-300 font-bold">{pct.toFixed(1)}%</span>
                    <span className="text-slate-500">({formatCurrencyValue(groupNativeValue, code)})</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* Main Workspace Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Side: Portfolio Holdings & Listings */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4" id="portfolio-holdings-list">
            
            {/* Header Controls: Refresh and Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#c95e37]" />
                  Active Asset Holdings ({investments.length})
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Track individual stock price changes and check total profit margin per asset.
                </p>
              </div>

              {/* Refresh Trigger */}
              {investments.length > 0 && (
                <button
                  onClick={handleRefreshPrices}
                  disabled={isRefreshing}
                  className="bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-300 px-3.5 py-2 rounded-lg text-xs font-semibold font-mono flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  id="btn-refresh-stocks"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  {isRefreshing ? 'AI Searching Market...' : 'AI Live Refresh'}
                </button>
              )}
            </div>

            {/* Notification messages */}
            {offlineAttempt && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs flex items-center gap-2 font-mono">
                <WifiOff className="w-4 h-4 text-rose-400 animate-bounce" />
                Live Refresh Unavailable: You are currently offline. Please check your internet connection and try again!
              </div>
            )}
            {refreshSuccess && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs flex items-center gap-2 font-mono">
                <Sparkles className="w-4 h-4" />
                Gemini with Google Search Grounding completed successfully. Real-time prices updated.
              </div>
            )}
            {refreshError && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl text-xs flex items-center gap-2 font-mono">
                <Info className="w-4 h-4" />
                {refreshError}
              </div>
            )}

            {/* KEEP DIFFERENT CURRENCIES CLEAR AND SEPARATED TABS */}
            {portfolioCurrencies.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-800/60 overflow-x-auto">
                <span className="text-[10px] font-mono text-slate-500 font-bold mr-1 block">Filter Currency Panel:</span>
                <button
                  onClick={() => setActiveCurrencyTab('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer border ${
                    activeCurrencyTab === 'ALL'
                      ? 'bg-[#c95e37] border-[#c95e37] text-white'
                      : 'bg-slate-950 border-slate-850 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  🌍 All ({investments.length})
                </button>
                {portfolioCurrencies.map(code => {
                  const qty = resolvedInvestments.filter(inv => inv.currencyCode === code).length;
                  return (
                    <button
                      key={code}
                      onClick={() => setActiveCurrencyTab(code)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer border flex items-center gap-1.5 ${
                        activeCurrencyTab === code
                          ? 'bg-[#c95e37] border-[#c95e37] text-white'
                          : 'bg-slate-950 border-slate-850 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>{getCurrencyFlag(code)}</span>
                      <span>{code} ({qty})</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Holdings Table */}
            {investments.length === 0 ? (
              <div className="text-center py-16 bg-slate-950 border border-dashed border-slate-800 rounded-xl">
                <Activity className="w-10 h-10 text-slate-600 mx-auto mb-3 animate-pulse" />
                <p className="text-slate-400 font-semibold text-sm">Your Investment Portfolio is Empty</p>
                <p className="text-slate-600 text-xs mt-1.5 max-w-sm mx-auto">
                  Log your stock holdings using the form on the right. Track stocks in any global currency (INR, EUR, GBP, USD, etc.) with custom rates and live calculation overlays.
                </p>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Loop through each currency group to render them clearly separated */}
                {filteredCurrencies.map((groupCode) => {
                  const groupAssets = groupedInvestments[groupCode] || [];
                  if (groupAssets.length === 0) return null;

                  // Group financials
                  const groupNativeCost = groupAssets.reduce((sum, inv) => sum + inv.localCostBasis, 0);
                  const groupNativeValue = groupAssets.reduce((sum, inv) => sum + inv.localCurrentValue, 0);
                  const groupNativePnL = groupNativeValue - groupNativeCost;

                  const groupUsdCost = groupAssets.reduce((sum, inv) => sum + inv.usdCostBasis, 0);
                  const groupUsdValue = groupAssets.reduce((sum, inv) => sum + inv.usdCurrentValue, 0);
                  const groupUsdPnL = groupUsdValue - groupUsdCost;
                  const groupPnLPercent = groupUsdCost > 0 ? (groupUsdPnL / groupUsdCost) * 100 : 0;

                  const isGroupUp = groupNativePnL >= 0;

                  return (
                    <div 
                      key={groupCode}
                      className="space-y-3 bg-slate-100 border border-slate-250 p-4 rounded-xl relative shadow-md"
                      id={`currency-bucket-${groupCode}`}
                    >
                      {/* Separate Currency Header with localized metrics */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 bg-white border border-slate-200 rounded-lg shadow-sm">
                        <div className="flex items-center gap-2.5">
                          <span className="text-2xl">{getCurrencyFlag(groupCode)}</span>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                              {groupCode} Denominated Holdings
                              <span className="text-[10px] bg-slate-900 border border-slate-850 text-white px-2.5 py-0.5 rounded font-mono font-bold shadow-sm">
                                {groupAssets.length} {groupAssets.length === 1 ? 'Asset' : 'Assets'}
                              </span>
                            </h4>
                            <p className="text-[11px] text-slate-700 font-mono font-bold">
                              Official country denomination: {WORLD_CURRENCIES.find(c => c.code === groupCode)?.country}
                            </p>
                          </div>
                        </div>

                        {/* Local Currency profit/loss summaries */}
                        <div className="text-left sm:text-right space-y-0.5 font-mono">
                          <span className="text-[9px] text-slate-600 font-bold uppercase tracking-wide block">Group Return Sub-Total</span>
                          <div className="flex items-center sm:justify-end gap-2">
                            <span className={`text-xs font-bold ${isGroupUp ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {isGroupUp ? '+' : ''}{formatCurrencyValue(groupNativePnL, groupCode)}
                            </span>
                            <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded border ${
                              isGroupUp 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}>
                              {isGroupUp ? '▲' : '▼'} {groupPnLPercent.toFixed(2)}%
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-700 font-medium block">
                            Native Cost: {formatCurrencyValue(groupNativeCost, groupCode)} → Value: {formatCurrencyValue(groupNativeValue, groupCode)}
                          </span>
                        </div>
                      </div>

                      {/* Desktop holdings table for this specific currency */}
                      <div className="hidden sm:block overflow-x-auto pt-1">
                        <div className="min-w-[650px] space-y-2">
                          
                          {/* Table Header Row */}
                          <div className="grid grid-cols-12 px-3 py-1 text-[10px] font-mono text-slate-600 font-bold uppercase tracking-wider select-none">
                            <div className="col-span-3">Asset Ticker</div>
                            <div className="col-span-2">Holding Shares</div>
                            <div className="col-span-2 text-right">Avg Buy Price</div>
                            <div className="col-span-2 text-right">Current Price</div>
                            <div className="col-span-2 text-right">Total Profit / Loss</div>
                            <div className="col-span-1 text-center">Action</div>
                          </div>

                          {/* Assets in this Currency Group */}
                          {groupAssets.map((inv) => {
                            // Row conversion option state
                            const targetConvertCode = rowConversions[inv.id] || 'NATIVE';
                            const isConverted = targetConvertCode !== 'NATIVE';

                            // Determine buy & current values (either native or converted)
                            let displayBuyPrice = inv.buyPrice;
                            let displayCurrentPrice = inv.currentPrice;
                            let displayCostBasis = inv.localCostBasis;
                            let displayCurrentValue = inv.localCurrentValue;
                            let displayPnL = inv.localPnL;
                            let displayCode = inv.currencyCode;

                            if (isConverted) {
                              const targetRate = WORLD_CURRENCIES.find(c => c.code === targetConvertCode)?.usdToLocal || 1;
                              displayBuyPrice = (inv.buyPrice / inv.purchaseRate) * targetRate;
                              displayCurrentPrice = (inv.currentPrice / inv.currentRate) * targetRate;
                              displayCostBasis = inv.usdCostBasis * targetRate;
                              displayCurrentValue = inv.usdCurrentValue * targetRate;
                              displayPnL = inv.usdPnL * targetRate;
                              displayCode = targetConvertCode;
                            }

                            const isUp = displayPnL >= 0;

                            return (
                              <div
                                key={inv.id}
                                className="grid grid-cols-12 items-center bg-white hover:bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 transition-colors group shadow-sm"
                                id={`stock-row-${inv.id}`}
                              >
                                {/* Symbol, Name & Conversion Selector */}
                                <div className="col-span-3 overflow-hidden flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-lg bg-[#c95e37]/15 border border-[#c95e37]/30 flex items-center justify-center shrink-0">
                                    <span className="text-[10px] font-extrabold text-[#c95e37] uppercase tracking-wide">
                                      {inv.symbol.substring(0, 2)}
                                    </span>
                                  </div>
                                  <div className="overflow-hidden space-y-0.5">
                                    <span className="text-xs font-bold text-slate-900 block truncate uppercase tracking-wider">
                                      {inv.symbol}
                                    </span>
                                    <span className="text-[10px] text-slate-800 font-extrabold block truncate max-w-[150px]" title={inv.name}>
                                      {inv.name}
                                    </span>
                                    
                                    {/* Conversion Dropdown Selection option for each stock */}
                                    <div className="flex items-center gap-1">
                                      <span className="text-[8px] text-slate-600 font-bold uppercase font-mono">Convert:</span>
                                      <select
                                        value={targetConvertCode}
                                        onChange={(e) => setRowConversions(prev => ({
                                          ...prev,
                                          [inv.id]: e.target.value
                                        }))}
                                        className="bg-slate-100 text-[9px] font-mono font-bold text-slate-800 border border-slate-300 hover:border-slate-400 rounded px-1 py-0.5 focus:outline-none cursor-pointer"
                                        title="Convert this stock's financials into any world currency"
                                      >
                                        <option value="NATIVE" className="text-slate-950 bg-white font-sans font-semibold">Native ({inv.currencyCode})</option>
                                        {WORLD_CURRENCIES.map(c => (
                                          <option key={c.code} value={c.code} className="text-slate-950 bg-white font-sans font-semibold">
                                            {c.code} ({c.symbol})
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>
                                </div>

                                {/* Quantity */}
                                <div className="col-span-2 font-mono text-[11px] text-slate-800 font-bold">
                                  {inv.quantity.toLocaleString(undefined, { maximumFractionDigits: 4 })} sh
                                </div>

                                {/* Buy Price */}
                                <div className="col-span-2 text-right font-mono text-[11px] text-slate-700 font-semibold">
                                  {formatCurrencyValue(displayBuyPrice, displayCode)}
                                  {isConverted && (
                                    <span className="block text-[8px] text-slate-500 font-semibold truncate">
                                      Orig: {formatCurrencyValue(inv.buyPrice, inv.currencyCode)}
                                    </span>
                                  )}
                                </div>

                                {/* Current Price */}
                                <div className="col-span-2 text-right font-mono text-[11px] text-slate-900 font-bold">
                                  {formatCurrencyValue(displayCurrentPrice, displayCode)}
                                  {isConverted && (
                                    <span className="block text-[8px] text-slate-500 font-semibold truncate">
                                      Orig: {formatCurrencyValue(inv.currentPrice, inv.currencyCode)}
                                    </span>
                                  )}
                                </div>

                                {/* Profit and Loss */}
                                <div className="col-span-2 text-right font-mono text-[11px] font-bold">
                                  <span className={isUp ? 'text-emerald-700' : 'text-rose-700'}>
                                    {isUp ? '+' : ''}
                                    {formatCurrencyValue(displayPnL, displayCode)}
                                  </span>
                                  <span className={`block text-[9px] font-extrabold ${isUp ? 'text-emerald-700 bg-emerald-50 border border-emerald-100 rounded px-1' : 'text-rose-700 bg-rose-50 border border-rose-100 rounded px-1'} mt-0.5 text-center max-w-[55px] ml-auto`}>
                                    {isUp ? '+' : ''}{inv.pnlPercent.toFixed(2)}%
                                  </span>
                                </div>

                                {/* Delete asset */}
                                <div className="col-span-1 flex justify-center">
                                  <button
                                    onClick={() => onDeleteInvestment(inv.id)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 active:scale-95 transition-all opacity-60 group-hover:opacity-100 cursor-pointer"
                                    title="Delete stock holdings entry"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}

                        </div>
                      </div>

                      {/* Mobile Card holdings layout for this specific currency */}
                      <div className="block sm:hidden space-y-3">
                        {groupAssets.map((inv) => {
                          const targetConvertCode = rowConversions[inv.id] || 'NATIVE';
                          const isConverted = targetConvertCode !== 'NATIVE';

                          // Determine buy & current values (either native or converted)
                          let displayBuyPrice = inv.buyPrice;
                          let displayCurrentPrice = inv.currentPrice;
                          let displayCostBasis = inv.localCostBasis;
                          let displayCurrentValue = inv.localCurrentValue;
                          let displayPnL = inv.localPnL;
                          let displayCode = inv.currencyCode;

                          if (isConverted) {
                            const targetRate = WORLD_CURRENCIES.find(c => c.code === targetConvertCode)?.usdToLocal || 1;
                            displayBuyPrice = (inv.buyPrice / inv.purchaseRate) * targetRate;
                            displayCurrentPrice = (inv.currentPrice / inv.currentRate) * targetRate;
                            displayCostBasis = inv.usdCostBasis * targetRate;
                            displayCurrentValue = inv.usdCurrentValue * targetRate;
                            displayPnL = inv.usdPnL * targetRate;
                            displayCode = targetConvertCode;
                          }

                          const isUp = displayPnL >= 0;

                          // Premium, permanent, highly legible Bento Card layout for narrow mobile screens
                          return (
                            <div
                              key={inv.id}
                              className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3 relative overflow-hidden shadow-md"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {/* Brighter, highly visible stock badge */}
                                  <div className="w-8 h-8 rounded-lg bg-[#c95e37]/10 border border-[#c95e37]/25 flex items-center justify-center shrink-0 font-mono text-[10px] font-extrabold text-[#c95e37] uppercase tracking-wide">
                                    {inv.symbol.substring(0, 2)}
                                  </div>
                                  <div className="overflow-hidden">
                                    <h4 className="text-xs font-bold text-slate-900 font-mono uppercase truncate tracking-wider">{inv.symbol}</h4>
                                    <p className="text-[10px] text-slate-800 font-extrabold truncate max-w-[130px]">{inv.name}</p>
                                  </div>
                                </div>
                                <button
                                  onClick={() => onDeleteInvestment(inv.id)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                                  title="Delete stock holdings"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Conversion Dropdown Widget inside Mobile Bento Card */}
                              <div className="flex items-center justify-between bg-slate-50 p-2 rounded-lg border border-slate-200">
                                <span className="text-[9px] font-mono text-slate-600 uppercase font-bold">Convert View:</span>
                                <select
                                  value={targetConvertCode}
                                  onChange={(e) => setRowConversions(prev => ({
                                    ...prev,
                                    [inv.id]: e.target.value
                                  }))}
                                  className="bg-transparent text-[10px] font-mono font-bold text-[#c95e37] focus:outline-none cursor-pointer"
                                >
                                  <option value="NATIVE" className="text-slate-950 bg-white font-sans font-semibold">Native ({inv.currencyCode})</option>
                                  {WORLD_CURRENCIES.map(c => (
                                    <option key={c.code} value={c.code} className="text-slate-950 bg-white font-sans font-semibold">
                                      {c.code} ({c.symbol})
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="grid grid-cols-2 gap-2 text-[10px]">
                                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 font-mono">
                                  <span className="text-[8px] text-slate-500 uppercase font-bold block">Holding Vol</span>
                                  <span className="text-xs font-bold text-slate-800 mt-0.5 block">{inv.quantity} shares</span>
                                </div>
                                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 font-mono">
                                  <span className="text-[8px] text-slate-500 uppercase font-bold block">Buy → Current</span>
                                  <span className="text-xs text-slate-700 font-medium mt-0.5 block">
                                    {formatCurrencyValue(displayBuyPrice, displayCode)} → {formatCurrencyValue(displayCurrentPrice, displayCode)}
                                  </span>
                                </div>
                                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100 font-mono">
                                  <span className="text-[8px] text-slate-500 uppercase font-bold block">Current Value</span>
                                  <span className="text-xs font-bold text-slate-800 mt-0.5 block">
                                    {formatCurrencyValue(displayCurrentValue, displayCode)}
                                  </span>
                                </div>
                                <div className={`p-2 rounded-lg border font-mono ${
                                  isUp ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-rose-50 border-rose-100 text-rose-700'
                                }`}>
                                  <span className="text-[8px] text-slate-600 uppercase font-bold block">Return Yield</span>
                                  <span className="text-xs font-extrabold mt-0.5 block">
                                    {isUp ? '+' : ''}{inv.pnlPercent.toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                    </div>
                  );
                })}
              </div>
            )}

          </div>
        </div>

        {/* Right Side: Log stock purchases Form */}
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-lg">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#c95e37]" />
              Log New Asset Purchase
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Securely store stock capital logs in any of the world's 160+ official currencies.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Searchable World Currency Dropdown Picker */}
            <div className="space-y-1.5" ref={currencyDropdownRef}>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block font-bold">
                🌍 Purchase Denomination / Country *
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsCurrencyDropdownOpen(!isCurrencyDropdownOpen)}
                  className="w-full bg-slate-950 text-left text-slate-200 px-3.5 py-2.5 text-sm rounded-lg border border-slate-850 hover:border-slate-800 focus:outline-none flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-mono font-semibold">
                    <span>{getCurrencyFlag(selectedCurrency)}</span>
                    <span className="text-white font-bold">{selectedCurrency}</span>
                    <span className="text-xs text-slate-500">
                      - {WORLD_CURRENCIES.find(c => c.code === selectedCurrency)?.country}
                    </span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${isCurrencyDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {isCurrencyDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="absolute z-50 left-0 right-0 mt-1 bg-slate-950 border border-slate-800 rounded-xl shadow-2xl p-2.5 max-h-[280px] overflow-y-auto space-y-2"
                    >
                      {/* Dropdown filter search box */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          placeholder="Search country, currency, or code..."
                          value={searchCurrencyQuery}
                          onChange={(e) => setSearchCurrencyQuery(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 text-xs text-white pl-9 pr-3 py-2 rounded-lg focus:outline-none focus:border-slate-700 font-mono"
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>

                      <div className="space-y-0.5 max-h-[190px] overflow-y-auto pt-1">
                        {filteredWorldCurrencies.length === 0 ? (
                          <div className="text-[10px] text-slate-600 font-mono text-center py-4">
                            No matching currencies found.
                          </div>
                        ) : (
                          filteredWorldCurrencies.map(curr => (
                            <button
                              key={curr.code}
                              type="button"
                              onClick={() => handleCurrencySelect(curr.code)}
                              className={`w-full flex items-center justify-between text-left text-xs px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                                selectedCurrency === curr.code
                                  ? 'bg-[#c95e37]/20 text-[#d98b62]'
                                  : 'hover:bg-slate-900 text-slate-300 hover:text-white'
                              }`}
                            >
                              <div className="flex items-center gap-2 overflow-hidden mr-2">
                                <span className="text-sm shrink-0">{getCurrencyFlag(curr.code)}</span>
                                <div className="overflow-hidden font-mono text-[11px]">
                                  <span className="font-bold text-white mr-1.5">{curr.code}</span>
                                  <span className="text-slate-400 font-medium truncate">{curr.country}</span>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                {curr.symbol}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Customisable Exchange Rate relative to USD */}
            {selectedCurrency !== 'USD' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-slate-950 p-3 rounded-xl border border-slate-850 space-y-2"
              >
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-400">
                  <span>Custom Conversion Rate</span>
                  <span className="text-[#d98b62]">1 USD = {customExchangeRate} {selectedCurrency}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    required
                    min="0.000001"
                    value={customExchangeRate}
                    onChange={(e) => setCustomExchangeRate(e.target.value)}
                    className="w-full bg-slate-900 text-slate-200 px-3 py-2 text-xs rounded-lg border border-slate-800 focus:outline-none focus:border-slate-700 font-mono"
                    title="Change exchange rate manually if needed"
                  />
                  <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                    {selectedCurrency} / USD
                  </span>
                </div>
                <p className="text-[9px] text-slate-500 font-mono leading-relaxed">
                  Default: 1 USD = {WORLD_CURRENCIES.find(c => c.code === selectedCurrency)?.usdToLocal} {selectedCurrency}. Feel free to fine-tune to represent actual historical rates.
                </p>
              </motion.div>
            )}

            {/* Symbol Ticker */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block font-bold">
                Stock Symbol / Ticker *
              </label>
              <input
                type="text"
                placeholder="e.g. INFY, TSLA, SHEL, NESN"
                required
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full bg-slate-950 text-slate-200 px-3.5 py-2.5 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none transition-colors uppercase font-mono"
              />
            </div>

            {/* Company Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block font-bold">
                Company Name / Asset *
              </label>
              <input
                type="text"
                placeholder="e.g. Infosys Ltd."
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-950 text-slate-200 px-3.5 py-2.5 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none transition-colors"
              />
            </div>

            {/* Shares Quantity & Price per share */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block font-bold">
                  Shares qty *
                </label>
                <input
                  type="number"
                  placeholder="e.g. 5"
                  required
                  step="any"
                  min="0.0001"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full bg-slate-950 text-slate-200 px-3.5 py-2.5 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none transition-colors font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block font-bold">
                  Price in {selectedCurrency} *
                </label>
                <input
                  type="number"
                  placeholder="e.g. 175.50"
                  required
                  step="any"
                  min="0.01"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  className="w-full bg-slate-950 text-slate-200 px-3.5 py-2.5 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none transition-colors font-mono"
                />
              </div>
            </div>

            {/* Total Cost Basis Preview */}
            {quantity && buyPrice && (
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 space-y-1 text-xs font-mono">
                <div className="flex justify-between items-center text-slate-400">
                  <span>Native Cost Basis:</span>
                  <span className="text-white font-bold font-mono">
                    {formatCurrencyValue(parseFloat(quantity) * parseFloat(buyPrice), selectedCurrency)}
                  </span>
                </div>
                {selectedCurrency !== 'USD' && (
                  <div className="flex justify-between items-center text-slate-500 text-[11px] pt-1 border-t border-slate-900">
                    <span>Est. Converted Cost:</span>
                    <span className="font-semibold">
                      {formatCurrencyValue((parseFloat(quantity) * parseFloat(buyPrice)) / (parseFloat(customExchangeRate) || 1), 'USD')}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Purchase Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400 block font-bold">
                Purchase Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-slate-950 text-slate-200 px-3.5 py-2.5 text-sm rounded-lg border border-slate-800 focus:border-slate-700 focus:outline-none transition-colors font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-[#c95e37] hover:bg-[#b04924] text-white py-3 px-4 rounded-xl text-xs font-semibold font-mono tracking-wider uppercase transition-colors duration-200 cursor-pointer flex items-center justify-center gap-2 shadow-md hover:shadow-lg mt-2"
            >
              <Plus className="w-4 h-4" /> Log Asset Holdings
            </button>
          </form>

          {/* Quick Sandbox Auto-fill helper */}
          <div className="pt-4 border-t border-slate-850 space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block font-bold">Quick Multi-Currency Shortcuts:</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleAutoFill('INFY', 'Infosys Limited', 1530.45, 'INR')}
                className="bg-slate-950 hover:bg-slate-850 text-slate-400 hover:text-white px-2.5 py-1.5 rounded text-[10px] font-mono border border-slate-850 transition-all cursor-pointer flex items-center gap-1"
                title="Log a stock in Indian Rupees (INR)"
              >
                🇮🇳 INFY (₹1.5k)
              </button>
              <button
                type="button"
                onClick={() => handleAutoFill('NESN', 'Nestlé S.A.', 94.80, 'CHF')}
                className="bg-slate-950 hover:bg-slate-850 text-slate-400 hover:text-white px-2.5 py-1.5 rounded text-[10px] font-mono border border-slate-850 transition-all cursor-pointer flex items-center gap-1"
                title="Log a stock in Swiss Francs (CHF)"
              >
                🇨🇭 NESN (CHF94)
              </button>
              <button
                type="button"
                onClick={() => handleAutoFill('ASML', 'ASML Holding N.V.', 925.50, 'EUR')}
                className="bg-slate-950 hover:bg-slate-850 text-slate-400 hover:text-white px-2.5 py-1.5 rounded text-[10px] font-mono border border-slate-850 transition-all cursor-pointer flex items-center gap-1"
                title="Log a stock in Euros (EUR)"
              >
                🇪🇺 ASML (€925)
              </button>
              <button
                type="button"
                onClick={() => handleAutoFill('NVDA', 'NVIDIA Corporation', 132.85, 'USD')}
                className="bg-slate-950 hover:bg-slate-850 text-slate-400 hover:text-white px-2.5 py-1.5 rounded text-[10px] font-mono border border-slate-850 transition-all cursor-pointer flex items-center gap-1"
              >
                🇺🇸 NVDA ($132)
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
