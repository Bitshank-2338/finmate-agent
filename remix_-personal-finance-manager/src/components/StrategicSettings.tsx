import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Shield, Sparkles, HelpCircle, Save, Check, DollarSign } from 'lucide-react';

interface StrategicSettingsProps {
  discretionarySpike: number;
  taxType: 'net' | 'gross';
  emergencyFundStatus: 'not_started' | 'saved';
  emergencyFundAmount: number;
  targetMonths: number;
  totalExpenses: number;
  onUpdateStrategicSettings: (settings: {
    discretionarySpike: number;
    taxType: 'net' | 'gross';
    emergencyFundStatus: 'not_started' | 'saved';
    emergencyFundAmount: number;
    targetMonths: number;
  }) => void;
}

export default function StrategicSettings({
  discretionarySpike,
  taxType,
  emergencyFundStatus,
  emergencyFundAmount,
  targetMonths,
  totalExpenses,
  onUpdateStrategicSettings,
}: StrategicSettingsProps) {
  const [spikeInput, setSpikeInput] = useState<string>(discretionarySpike.toString());
  const [taxInput, setTaxInput] = useState<'net' | 'gross'>(taxType);
  const [efStatusInput, setEfStatusInput] = useState<'not_started' | 'saved'>(emergencyFundStatus);
  const [efAmountInput, setEfAmountInput] = useState<string>(emergencyFundAmount.toString());
  const [targetMonthsInput, setTargetMonthsInput] = useState<number>(targetMonths);
  const [isSaved, setIsSaved] = useState(false);

  // Sync state if props change
  useEffect(() => {
    setSpikeInput(discretionarySpike.toString());
    setTaxInput(taxType);
    setEfStatusInput(emergencyFundStatus);
    setEfAmountInput(emergencyFundAmount.toString());
    setTargetMonthsInput(targetMonths);
  }, [discretionarySpike, taxType, emergencyFundStatus, emergencyFundAmount, targetMonths]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const spike = parseFloat(spikeInput) || 0;
    const efAmount = efStatusInput === 'saved' ? (parseFloat(efAmountInput) || 0) : 0;

    onUpdateStrategicSettings({
      discretionarySpike: spike,
      taxType: taxInput,
      emergencyFundStatus: efStatusInput,
      emergencyFundAmount: efAmount,
      targetMonths: targetMonthsInput,
    });

    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  // Live Calculations
  const monthlyOutflow = totalExpenses > 0 ? totalExpenses : 2500; // Fallback estimate
  const targetCushion = monthlyOutflow * targetMonthsInput;
  const currentSaved = efStatusInput === 'saved' ? (parseFloat(efAmountInput) || 0) : 0;
  const shortfall = Math.max(0, targetCushion - currentSaved);
  const progressPercent = targetCushion > 0 ? Math.min(100, (currentSaved / targetCushion) * 100) : 100;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden space-y-6"
      id="strategic-settings-container"
    >
      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl" />
      
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <Shield className="w-5 h-5 text-indigo-400" />
          Strategic Advice Inputs & Guardrails
        </h3>
        <span className="text-[10px] font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800 text-slate-400">
          AI-READY
        </span>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Left Column: Input Fields */}
        <div className="space-y-5">
          {/* 1. Look Beyond Current Month: Discretionary Spend Spikes */}
          <div>
            <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5 block flex items-center gap-1.5">
              Discretionary Spend Spike ($)
              <HelpCircle className="w-3.5 h-3.5 text-slate-500 cursor-help" title="Enter the approximate peak discretionary spending (outings, travel, events) on heavy months." />
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 font-mono text-xs">
                <DollarSign className="w-4 h-4" />
              </div>
              <input
                type="number"
                min="0"
                placeholder="e.g. 1500"
                value={spikeInput}
                onChange={(e) => setSpikeInput(e.target.value)}
                className="w-full bg-slate-950 text-white pl-10 pr-4 py-2.5 rounded-lg border border-slate-800 hover:border-slate-700 focus:border-indigo-500 focus:outline-none transition-colors font-mono text-xs"
                id="input-discretionary-spike"
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1.5">
              Spike estimate for travel, outings, & partying on heavy spending months.
            </p>
          </div>

          {/* 2. Tax Clarification */}
          <div>
            <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2 block">
              Income Structure Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTaxInput('net')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold font-mono border cursor-pointer transition-all ${
                  taxInput === 'net'
                    ? 'bg-indigo-600/10 text-indigo-400 border-indigo-500/30 font-bold'
                    : 'bg-slate-950 text-slate-400 border-slate-850 hover:text-white'
                }`}
              >
                Take-home pay (Net)
              </button>
              <button
                type="button"
                onClick={() => setTaxInput('gross')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold font-mono border cursor-pointer transition-all ${
                  taxInput === 'gross'
                    ? 'bg-indigo-600/10 text-indigo-400 border-indigo-500/30 font-bold'
                    : 'bg-slate-950 text-slate-400 border-slate-850 hover:text-white'
                }`}
              >
                Pre-tax pay (Gross)
              </button>
            </div>
            <p className="text-[10px] text-slate-500 mt-1.5">
              {taxInput === 'gross' 
                ? "💡 AI will automatically factor in estimated tax withholdings (~25-30%) in advice metrics." 
                : "💡 Core calculations will assume logged income is fully liquid."}
            </p>
          </div>

          {/* 3. Emergency Fund Configuration */}
          <div className="space-y-4">
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2 block">
                Emergency Fund Status
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEfStatusInput('not_started')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold font-mono border cursor-pointer transition-all ${
                    efStatusInput === 'not_started'
                      ? 'bg-amber-600/10 text-amber-400 border-amber-500/30 font-bold'
                      : 'bg-slate-950 text-slate-400 border-slate-850 hover:text-white'
                  }`}
                >
                  No fund yet
                </button>
                <button
                  type="button"
                  onClick={() => setEfStatusInput('saved')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold font-mono border cursor-pointer transition-all ${
                    efStatusInput === 'saved'
                      ? 'bg-emerald-600/10 text-emerald-400 border-emerald-500/30 font-bold'
                      : 'bg-slate-950 text-slate-400 border-slate-850 hover:text-white'
                  }`}
                >
                  I have savings
                </button>
              </div>
            </div>

            {efStatusInput === 'saved' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="space-y-2"
              >
                <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1 block">
                  Amount Saved ($)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 font-mono text-xs">
                    <DollarSign className="w-4 h-4" />
                  </div>
                  <input
                    type="number"
                    min="0"
                    placeholder="e.g. 5000"
                    value={efAmountInput}
                    onChange={(e) => setEfAmountInput(e.target.value)}
                    className="w-full bg-slate-950 text-white pl-10 pr-4 py-2.5 rounded-lg border border-slate-800 hover:border-slate-700 focus:border-indigo-500 focus:outline-none transition-colors font-mono text-xs"
                    id="input-emergency-fund-amount"
                  />
                </div>
              </motion.div>
            )}

            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5 block flex items-center justify-between">
                <span>Target Cash Buffer</span>
                <span className="text-indigo-400 font-bold">{targetMonthsInput} Months</span>
              </label>
              <input
                type="range"
                min="3"
                max="12"
                step="1"
                value={targetMonthsInput}
                onChange={(e) => setTargetMonthsInput(parseInt(e.target.value))}
                className="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
                <span>3 Months</span>
                <span>6 M</span>
                <span>9 M</span>
                <span>12 Months</span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className={`w-full py-2.5 px-4 rounded-lg text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all duration-300 shadow-sm ${
              isSaved
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-indigo-600 hover:bg-indigo-500'
            }`}
            id="btn-save-strategic-settings"
          >
            {isSaved ? (
              <>
                <Check className="w-4 h-4" /> Strategic Inputs Saved!
              </>
            ) : (
              <>
                <Save className="w-4 h-4" /> Update Strategy Parameters
              </>
            )}
          </button>
        </div>

        {/* Right Column: Live Calculation & Insights card */}
        <div className="force-dark-card force-white-text p-5 rounded-2xl border flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <h4 className="text-xs font-bold text-white uppercase tracking-widest font-mono flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 animate-pulse text-white" /> Live Advisory Cushion Math
            </h4>
            
            <p className="text-[11px] text-white leading-relaxed">
              Based on your current month's actual expenses (<strong>₹{monthlyOutflow.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</strong>), your target liquid emergency fund is structured as:
            </p>

            <div className="space-y-3 force-dark-card-inner p-4 rounded-xl border">
              <div className="flex justify-between text-xs">
                <span className="text-white font-medium">Monthly Living Buffer:</span>
                <span className="text-white font-semibold font-mono">₹{monthlyOutflow.toLocaleString('en-IN', { maximumFractionDigits: 0 })} /mo</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-white font-medium">Cushion Months Target:</span>
                <span className="text-white font-semibold font-mono">{targetMonthsInput} Months</span>
              </div>
              <div className="border-t border-slate-850 my-1 pt-1" />
              <div className="flex justify-between text-sm font-bold">
                <span className="text-white">Target Cushion Buffer:</span>
                <span className="text-white font-mono">₹{targetCushion.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-white">Current Reserved Savings:</span>
                <span className="text-white font-mono">₹{currentSaved.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[10px] text-white font-mono">
                <span>Cushion Fund Progress</span>
                <span>{progressPercent.toFixed(0)}%</span>
              </div>
              <div className="w-full force-dark-card-inner rounded-full h-2 overflow-hidden border">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    progressPercent >= 100 
                      ? 'bg-emerald-500' 
                      : progressPercent > 50 
                        ? 'bg-indigo-500' 
                        : 'bg-amber-500'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="force-dark-card-inner p-3 rounded-xl border text-[10px] leading-relaxed">
            {shortfall > 0 ? (
              <span className="text-white font-medium block">
                ⚠️ Advisory recommendation: You have a cushion shortfall of <strong>₹{shortfall.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</strong>. We highly advise prioritizing building this liquid cash buffer in a High-Yield Savings Account (HYSA) before purchasing individual stock shares.
              </span>
            ) : (
              <span className="text-white font-medium block">
                ✅ Cushion target fully secured! Your liquid emergency buffer is fully funded. You are clear to channel all future monthly surplus aggressively into your stock brokerage portfolio.
              </span>
            )}
          </div>
        </div>

      </form>
    </motion.div>
  );
}
