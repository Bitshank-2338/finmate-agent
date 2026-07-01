import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Settings, DollarSign, Sparkles, Check } from 'lucide-react';

interface BudgetSettingsProps {
  currentLimit: number;
  onUpdateLimit: (limit: number) => void;
}

export default function BudgetSettings({ currentLimit, onUpdateLimit }: BudgetSettingsProps) {
  const [limitInput, setLimitInput] = useState<string>(currentLimit.toString());
  const [isSaved, setIsSaved] = useState(false);

  const presets = [500, 1000, 2000, 5000, 10000];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(limitInput);
    if (!isNaN(parsed) && parsed >= 0) {
      onUpdateLimit(parsed);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2000);
    }
  };

  const handlePresetClick = (preset: number) => {
    setLimitInput(preset.toString());
    onUpdateLimit(preset);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden"
      id="budget-settings-container"
    >
      <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
        <Settings className="w-5 h-5 text-indigo-400" />
        Configure Spend Limits
      </h3>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2 block">
            Maximum Monthly Spending Limit ($)
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 font-mono">
              <DollarSign className="w-4 h-4" />
            </div>
            <input
              type="number"
              min="0"
              placeholder="e.g. 1500"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="w-full bg-slate-950 text-white pl-10 pr-4 py-3 rounded-lg border border-slate-800 hover:border-slate-700 focus:border-emerald-500 focus:outline-none transition-colors font-mono text-sm"
              id="input-budget-limit"
            />
          </div>
        </div>

        {/* Presets */}
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 block mb-2">
            Quick presets
          </span>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => {
              const isActive = currentLimit === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono border cursor-pointer transition-all ${
                    isActive
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                  }`}
                  id={`btn-preset-${preset}`}
                >
                  ${preset.toLocaleString()}
                </button>
              );
            })}
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          className={`w-full py-3 px-4 rounded-lg text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all duration-300 shadow-sm ${
            isSaved
              ? 'bg-emerald-600 hover:bg-emerald-500'
              : 'bg-indigo-600 hover:bg-indigo-500'
          }`}
          id="btn-save-budget"
        >
          {isSaved ? (
            <>
              <Check className="w-4 h-4" /> Limit Saved!
            </>
          ) : (
            <>
              Save Limit
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
}
