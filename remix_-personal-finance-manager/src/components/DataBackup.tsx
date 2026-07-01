import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Download, Upload, Shield, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Transaction } from '../types';

interface DataBackupProps {
  transactions: Transaction[];
  budgetLimit: number;
  onImportData: (data: { transactions: Transaction[]; budgetLimit: number }) => void;
}

export default function DataBackup({ transactions, budgetLimit, onImportData }: DataBackupProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ type: 'idle' | 'success' | 'error'; message: string }>({
    type: 'idle',
    message: '',
  });

  const handleExport = () => {
    try {
      const backupData = {
        app: 'Mrtika',
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        budgetLimit,
        transactions,
      };

      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
        JSON.stringify(backupData, null, 2)
      )}`;
      
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', jsonString);
      downloadAnchor.setAttribute(
        'download',
        `pfm_backup_${new Date().toISOString().split('T')[0]}.json`
      );
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      setStatus({
        type: 'success',
        message: 'Data successfully exported as JSON!',
      });
      setTimeout(() => setStatus({ type: 'idle', message: '' }), 3000);
    } catch (err) {
      setStatus({
        type: 'error',
        message: 'Failed to export data. Please try again.',
      });
    }
  };

  const handleImportTrigger = () => {
    fileInputRef.current?.click();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        // Simple validation to ensure it's ours or compatible
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON structure');
        }

        // Check if transactions is an array
        if (parsed.transactions && !Array.isArray(parsed.transactions)) {
          throw new Error('Transactions format is invalid');
        }

        const importedTransactions: Transaction[] = [];
        if (parsed.transactions) {
          for (const item of parsed.transactions) {
            if (
              typeof item.id === 'string' &&
              (item.type === 'income' || item.type === 'expense') &&
              typeof item.amount === 'number' &&
              typeof item.category === 'string' &&
              typeof item.date === 'string' &&
              typeof item.description === 'string'
            ) {
              importedTransactions.push({
                id: item.id,
                type: item.type,
                amount: item.amount,
                category: item.category,
                date: item.date,
                description: item.description,
              });
            } else {
              throw new Error('Transaction rows are malformed');
            }
          }
        }

        const importedBudgetLimit = typeof parsed.budgetLimit === 'number' ? parsed.budgetLimit : 1000;

        // Perform import action
        onImportData({
          transactions: importedTransactions,
          budgetLimit: importedBudgetLimit,
        });

        setStatus({
          type: 'success',
          message: `Successfully imported ${importedTransactions.length} transactions!`,
        });
        
        // Reset input
        if (fileInputRef.current) fileInputRef.current.value = '';
        setTimeout(() => setStatus({ type: 'idle', message: '' }), 4000);

      } catch (err: any) {
        setStatus({
          type: 'error',
          message: `Import failed: ${err?.message || 'Invalid backup file'}`,
        });
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    reader.readAsText(file);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4" id="backup-restore-container">
      <div className="flex items-center gap-2">
        <Shield className="w-5 h-5 text-indigo-400" />
        <h3 className="text-lg font-semibold text-white">Security & Backup</h3>
      </div>
      
      <p className="text-xs text-slate-400 leading-relaxed">
        Your privacy is guaranteed. All financial details are saved strictly in your local browser state (<code className="bg-slate-950 px-1 py-0.5 rounded text-indigo-300 font-mono">LocalStorage</code>). 
        Exporting acts as a manual backup, and importing lets you restore your ledger instantly.
      </p>

      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        {/* Export Button */}
        <button
          onClick={handleExport}
          className="flex-1 bg-slate-950 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 hover:bg-slate-900 py-3 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
          id="btn-export-data"
        >
          <Download className="w-4 h-4" />
          Export JSON
        </button>

        {/* Import Button */}
        <button
          onClick={handleImportTrigger}
          className="flex-1 bg-slate-950 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 hover:bg-slate-900 py-3 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
          id="btn-import-data"
        >
          <Upload className="w-4 h-4" />
          Import File
        </button>

        {/* Hidden input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImport}
          accept=".json"
          className="hidden"
          id="hidden-import-file-input"
        />
      </div>

      {/* Import Status Messages */}
      {status.type !== 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-xs font-mono mt-3 ${
            status.type === 'success'
              ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-400'
              : 'bg-rose-950/20 border-rose-500/30 text-rose-400'
          }`}
          id="backup-status-notification"
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{status.message}</span>
        </motion.div>
      )}
    </div>
  );
}
