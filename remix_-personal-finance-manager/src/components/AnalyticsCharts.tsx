import { useState } from 'react';
import { motion } from 'motion/react';
import { PieChart, BarChart3, TrendingDown, DollarSign } from 'lucide-react';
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

interface AnalyticsChartsProps {
  transactions: Transaction[];
  selectedMonth: string;
}

export default function AnalyticsCharts({ transactions, selectedMonth }: AnalyticsChartsProps) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  // Filter expenses for selected month
  const monthlyExpenses = transactions.filter(
    (t) => t.type === 'expense' && getYearMonth(t.date) === selectedMonth
  );

  const totalExpenseAmount = monthlyExpenses.reduce((sum, t) => sum + t.amount, 0);

  // Group by category
  const categoryTotals: Record<string, number> = {};
  monthlyExpenses.forEach((t) => {
    categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
  });

  // Convert to sorted array
  const categoryData = Object.entries(categoryTotals)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalExpenseAmount > 0 ? (amount / totalExpenseAmount) * 100 : 0,
      color: CATEGORY_COLORS[category] || '#6B7280',
    }))
    .sort((a, b) => b.amount - a.amount);

  // Donut chart calculations
  const radius = 50;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius; // ~314.16

  // Pre-calculate segments with unique, robust offsets to avoid React state/render mutations
  let currentPercentageSum = 0;
  const segments = categoryData.map((data) => {
    const percentage = data.percentage;
    const startPercentage = currentPercentageSum;
    currentPercentageSum += percentage;

    // To prevent overlapping on round caps, adjust the segment length slightly if multiple segments exist
    const hasMultiple = categoryData.length > 1;
    const gap = hasMultiple ? 1.5 : 0; // percentage gap
    const adjustedPercentage = Math.max(0.5, percentage - gap);

    const strokeDasharray = `${(adjustedPercentage / 100) * circumference} ${circumference}`;
    const strokeDashoffset = -(((startPercentage + gap / 2) / 100) * circumference);

    return {
      ...data,
      strokeDasharray,
      strokeDashoffset,
    };
  });

  const formattedAmount = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6" id="analytics-charts-container">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <PieChart className="w-5 h-5 text-emerald-500" />
          Expense Breakdown
        </h3>
        <span className="text-xs font-mono uppercase tracking-widest text-slate-400">This Month</span>
      </div>

      {categoryData.length === 0 ? (
        <div className="text-center py-12 bg-slate-950 border border-dashed border-slate-800 rounded-xl">
          <TrendingDown className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-slate-400 font-medium">No expenses to analyze yet</p>
          <p className="text-slate-600 text-xs mt-1">Add transactions marked as "Expense" to see analytics.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Donut Chart Visual */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
            <div className="relative w-56 h-56">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90 transform">
                {/* Background Track */}
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke="#0f172a"
                  strokeWidth={strokeWidth}
                />

                {/* Segments */}
                {segments.map((data, index) => {
                  const isHovered = activeCategory === data.category;
                  const isAnyHovered = activeCategory !== null;

                  return (
                    <motion.circle
                      key={data.category}
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="transparent"
                      stroke={data.color}
                      strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                      strokeDasharray={data.strokeDasharray}
                      strokeDashoffset={data.strokeDashoffset}
                      strokeLinecap="round"
                      onMouseEnter={() => setActiveCategory(data.category)}
                      onMouseLeave={() => setActiveCategory(null)}
                      onClick={() => setActiveCategory(activeCategory === data.category ? null : data.category)}
                      className="cursor-pointer transition-all duration-300"
                      style={{
                        opacity: !isAnyHovered || isHovered ? 1 : 0.35,
                      }}
                      initial={{ strokeDashoffset: circumference }}
                      animate={{ strokeDashoffset: data.strokeDashoffset }}
                      transition={{ duration: 0.8, ease: 'easeOut', delay: index * 0.04 }}
                    />
                  );
                })}
              </svg>

              {/* Center Details */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 pointer-events-none select-none">
                <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
                  {activeCategory ? activeCategory : 'Total Spent'}
                </span>
                <span 
                  className="text-xl font-bold mt-1 transition-colors duration-250 text-slate-900"
                  style={{ color: activeCategory ? CATEGORY_COLORS[activeCategory] : 'var(--text-primary)' }}
                >
                  {activeCategory
                    ? formattedAmount(categoryTotals[activeCategory])
                    : formattedAmount(totalExpenseAmount)}
                </span>
                <span 
                  className="text-xs font-semibold font-mono mt-0.5 transition-colors duration-250 text-emerald-600"
                  style={{ color: activeCategory ? CATEGORY_COLORS[activeCategory] : '#10b981' }}
                >
                  {activeCategory
                    ? `${((categoryTotals[activeCategory] / totalExpenseAmount) * 100).toFixed(0)}%`
                    : '100%'}
                </span>
              </div>
            </div>
            
            {/* Legend / Category List below the chart with same colors */}
            <div className="mt-5 w-full max-w-xs flex flex-wrap justify-center gap-x-3 gap-y-2 px-2" id="pie-chart-legend">
              {segments.map((data) => {
                const isHovered = activeCategory === data.category;
                const isAnyHovered = activeCategory !== null;
                const { bgColor, textColor } = getLightAndDarkColors(data.color);
                return (
                  <button
                    key={data.category}
                    onMouseEnter={() => setActiveCategory(data.category)}
                    onMouseLeave={() => setActiveCategory(null)}
                    onClick={() => setActiveCategory(activeCategory === data.category ? null : data.category)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                      isHovered 
                        ? 'scale-105 shadow-md' 
                        : 'hover:scale-102 hover:shadow-sm'
                    }`}
                    style={{ 
                      backgroundColor: bgColor,
                      color: textColor,
                      border: `1.5px solid ${isHovered ? data.color : `${data.color}35`}`,
                      boxShadow: isHovered ? `0 0 0 2px ${textColor}30` : 'none',
                      opacity: !isAnyHovered || isHovered ? 1 : 0.4
                    }}
                  >
                    <span 
                      className={`w-2 h-2 rounded-full shrink-0 transition-transform ${isHovered ? 'scale-125' : ''}`} 
                      style={{ backgroundColor: data.color }} 
                    />
                    <span>{data.category}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-[10px] text-slate-500 font-mono mt-3.5 text-center">
              Tap or hover slices/labels to isolate category
            </p>
          </div>

          {/* Progress List Visual */}
          <div className="lg:col-span-7 space-y-4">
            <span className="text-xs font-mono uppercase tracking-widest text-slate-400 flex items-center gap-1.5 mb-2">
              <BarChart3 className="w-3.5 h-3.5" />
              Categorized Intensity
            </span>

            <div className="space-y-3.5">
              {categoryData.map((data) => {
                const isHovered = activeCategory === data.category;
                return (
                  <div
                    key={data.category}
                    onMouseEnter={() => setActiveCategory(data.category)}
                    onMouseLeave={() => setActiveCategory(null)}
                    className={`space-y-1.5 p-2 rounded-xl transition-all ${
                      isHovered ? 'bg-slate-950' : 'bg-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: data.color }}
                        />
                        <span className="font-bold text-slate-900">{data.category}</span>
                      </div>
                      <div className="text-right font-mono text-slate-700">
                        <strong className="text-slate-950 font-bold">{formattedAmount(data.amount)}</strong>
                        <span className="text-[10px] text-slate-600 ml-1.5 font-bold">({data.percentage.toFixed(0)}%)</span>
                      </div>
                    </div>

                    {/* Progress slider line */}
                    <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden p-[1px] border border-slate-900">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${data.percentage}%` }}
                        transition={{ duration: 0.8, ease: 'easeOut' }}
                        className="h-full rounded-full"
                        style={{
                          backgroundColor: data.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
