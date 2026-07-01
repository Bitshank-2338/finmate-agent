import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { PlusCircle, Calendar, Tag, FileText, DollarSign, ToggleLeft, ToggleRight, Camera, UploadCloud, Sparkles, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { Transaction, TransactionType, EXPENSE_CATEGORIES, INCOME_CATEGORIES, normalizeDate, fetchWithRetry } from '../types';
import { compressImage } from '../utils/imageCompressor';

interface TransactionFormProps {
  onAddTransaction: (transaction: Omit<Transaction, 'id'>) => void;
  selectedMonth: string; // Used to default date helper
}

export default function TransactionForm({ onAddTransaction, selectedMonth }: TransactionFormProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Receipt Scanner States
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{ amount: number; date: string; merchant: string; category: string; transactionType: string } | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // In-app live webcam capture states
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');

  const startCamera = async () => {
    setIsCameraOpen(true);
    setScanError(null);
    setScanResult(null);
    // Allow React state to render the video element first
    setTimeout(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err: any) {
        console.warn('In-app getUserMedia camera failed, falling back to file picker camera capture:', err);
        setIsCameraOpen(false);
        // Standard mobile camera trigger fallback
        cameraInputRef.current?.click();
      }
    }, 100);
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
  };

  const toggleCameraFacing = async () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }
    const newFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(newFacing);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: newFacing, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error('Failed to switch camera direction:', err);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const base64Data = canvas.toDataURL('image/jpeg');
        stopCamera();
        processReceiptImage(base64Data, 'image/jpeg');
      }
    }
  };

  const processReceiptImage = async (base64Data: string, mimeType: string) => {
    setIsScanning(true);
    setScanError(null);
    setScanResult(null);

    try {
      let optimizedBase64 = base64Data;
      let optimizedMimeType = mimeType;
      try {
        optimizedBase64 = await compressImage(base64Data, 720, 720, 0.70);
        optimizedMimeType = 'image/jpeg';
      } catch (compressErr) {
        console.warn('Image compression failed, proceeding with original image:', compressErr);
      }

      const response = await fetchWithRetry('/api/scan-receipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          image: optimizedBase64,
          mimeType: optimizedMimeType,
        }),
      });

      if (!response.ok) {
        throw new Error('Server responded with an error during scanning.');
      }

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      // Check validation returned from Gemini
      if (data.isValidReceipt === false) {
        setScanError("Irrelevant Image Detected: This photo doesn't look like a valid shopping receipt. Please upload or snap a clear receipt with visible transactions.");
        setIsScanning(false);
        return;
      }

      // Fill form fields
      setAmount(data.amount.toString());
      const normalizedScannedDate = normalizeDate(data.date);
      setDate(normalizedScannedDate);
      setDescription(data.merchant);
      
      const parsedType = data.transactionType === 'income' ? 'income' : 'expense';
      setType(parsedType);
      
      const activeCategories = parsedType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
      if (data.category && activeCategories.includes(data.category as any)) {
         setCategory(data.category);
      } else {
        setCategory(activeCategories[0] || 'Others');
      }

      setScanResult({
        amount: data.amount,
        date: normalizedScannedDate,
        merchant: data.merchant,
        category: data.category,
        transactionType: parsedType,
      });

      // Clear any current validation error
      setErrors({});
    } catch (err: any) {
      console.error('Error scanning receipt:', err);
      setScanError(err.message || 'Error processing receipt image.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleReceiptUpload = async (file: File) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setScanError('Please upload a valid image file of a receipt.');
      return;
    }

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64Data = e.target?.result as string;
        if (!base64Data) {
          setScanError('Failed to read image file.');
          return;
        }
        await processReceiptImage(base64Data, file.type);
      };
      reader.onerror = () => {
        setScanError('Error reading file.');
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setScanError('Unexpected error parsing receipt image.');
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleReceiptUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleReceiptUpload(e.target.files[0]);
    }
  };

  // Reset category on type switch to default to the first of the new category list
  useEffect(() => {
    setCategory(type === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  }, [type]);

  // Stop camera tracks on component unmount
  useEffect(() => {
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Set default date based on selectedMonth
  useEffect(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const todayYm = `${yyyy}-${mm}`;
    
    if (selectedMonth === todayYm) {
      const dd = String(today.getDate()).padStart(2, '0');
      setDate(`${todayYm}-${dd}`);
    } else {
      setDate(`${selectedMonth}-01`);
    }
  }, [selectedMonth]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    // Validation
    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      newErrors.amount = 'Please enter a valid positive number';
    }
    if (!category) {
      newErrors.category = 'Please select a category';
    }
    if (!date) {
      newErrors.date = 'Please select a date';
    }
    if (!description.trim()) {
      newErrors.description = 'Please add a brief description';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Submit transaction
    onAddTransaction({
      type,
      amount: parsedAmount,
      category,
      date,
      description: description.trim()
    });

    // Reset some inputs, keeping type and date
    setAmount('');
    setDescription('');
    setErrors({});
    setScanResult(null);
  };

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="bg-slate-900 border border-slate-800 rounded-2xl p-6 relative overflow-hidden"
      id="transaction-form-container"
    >
      <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
        <PlusCircle className={`w-5 h-5 ${type === 'income' ? 'text-emerald-500' : 'text-rose-500'}`} />
        Add Transaction
      </h3>

      {/* Gemini AI Receipt Scanner Block */}
      <div 
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`relative overflow-hidden mb-6 rounded-xl border p-4.5 transition-all duration-300 ${
          isScanning 
            ? 'bg-slate-950/80 border-amber-500/40 shadow-md shadow-amber-500/5' 
            : dragActive
              ? 'bg-emerald-950/20 border-emerald-500/60 shadow-lg'
              : 'bg-slate-950/40 border-slate-800/80 hover:border-slate-700/80'
        }`}
        id="receipt-drop-zone"
      >
        {/* Scanning laser line */}
        {isScanning && (
          <div className="absolute left-0 w-full h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_10px_#f59e0b] animate-scan z-10" />
        )}

        <div className="flex flex-col items-center justify-center text-center space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-amber-400 uppercase font-mono">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
            Gemini AI Auto-Scanner
          </div>

          {isCameraOpen ? (
            <div className="w-full py-1 text-center space-y-3 z-10 relative">
              <div className="relative w-full rounded-lg overflow-hidden bg-black aspect-video border border-slate-800 shadow-inner">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {/* Visual alignment frame */}
                <div className="absolute inset-4 border-2 border-dashed border-amber-500/20 rounded-lg pointer-events-none flex items-center justify-center">
                  <span className="text-[10px] text-slate-400 uppercase tracking-widest font-mono bg-slate-950/80 px-2.5 py-1 rounded border border-slate-800">
                    Align Receipt Legibly
                  </span>
                </div>
              </div>
              
              <div className="flex gap-2 justify-center">
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Capture & Scan
                </button>
                <button
                  type="button"
                  onClick={toggleCameraFacing}
                  className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 p-2 rounded-lg text-xs font-medium transition-all cursor-pointer active:scale-95"
                  title="Switch Camera View"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="bg-slate-900 hover:bg-slate-800 text-rose-400 border border-slate-800 px-3.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer active:scale-95"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : isScanning ? (
            <div className="py-2.5 flex flex-col items-center space-y-2">
              <RefreshCw className="w-7 h-7 text-amber-400 animate-spin" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-200">Reading Receipt Image...</p>
                <p className="text-[10px] text-slate-400">Gemini is extracting amount, date, and category...</p>
              </div>
            </div>
          ) : scanResult ? (
            <div className="py-1 w-full space-y-2.5">
              <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-400 font-medium">
                <CheckCircle className="w-4 h-4" />
                Receipt Scanned & Filled Successfully!
              </div>
              <div className="grid grid-cols-2 gap-2 bg-slate-950/80 p-2.5 rounded-lg border border-slate-800 text-[10px] font-mono text-left">
                <div>
                  <span className="text-slate-500">{scanResult.transactionType === 'income' ? 'Source:' : 'Merchant:'}</span>{' '}
                  <span className="text-slate-200 font-semibold truncate block">{scanResult.merchant}</span>
                </div>
                <div>
                  <span className="text-slate-500">Amount:</span>{' '}
                  <span className={`${scanResult.transactionType === 'income' ? 'text-emerald-400' : 'text-rose-400'} font-bold block`}>
                    ${scanResult.amount.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Date:</span>{' '}
                  <span className="text-slate-200 block">{scanResult.date}</span>
                </div>
                <div>
                  <span className="text-slate-500">Type:</span>{' '}
                  <span className="text-slate-200 font-semibold block uppercase">{scanResult.transactionType}</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 leading-normal">
                Double-check the auto-filled fields below and click <strong className="text-emerald-400">{scanResult.transactionType === 'income' ? 'Log Income' : 'Log Expense'}</strong> to complete.
              </p>
            </div>
          ) : (
            <div className="py-1">
              <p className="text-xs font-semibold text-slate-200">Take a photo or upload a receipt</p>
              <p className="text-[10px] text-slate-300 mt-1 max-w-[280px] mx-auto">
                Drag & drop, click to browse, or snap with your camera. Gemini parses details instantly!
              </p>
              
              <div className="flex gap-2.5 mt-3 justify-center">
                {/* File picker */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white border border-slate-800 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Upload Photo
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  className="hidden"
                />

                {/* Camera Capture */}
                <button
                  type="button"
                  onClick={startCamera}
                  className="bg-slate-900 hover:bg-slate-850 text-slate-300 hover:text-white border border-slate-800 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Take Photo
                </button>
                <input
                  type="file"
                  ref={cameraInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                />
              </div>
            </div>
          )}

          {scanError && (
            <div className="flex items-center gap-1.5 bg-rose-950/20 border border-rose-900/30 text-rose-400 p-2 rounded-lg text-[10px] text-left w-full mt-2">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{scanError}</span>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Type selector toggle (Income vs Expense) */}
        <div className="flex bg-slate-950 p-1.5 rounded-lg border border-slate-800 relative">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-all z-10 cursor-pointer ${
              type === 'expense'
                ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
            id="toggle-expense-btn"
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className={`flex-1 py-2 text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-all z-10 cursor-pointer ${
              type === 'income'
                ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                : 'text-slate-400 hover:text-white'
            }`}
            id="toggle-income-btn"
          >
            Income
          </button>
        </div>

        {/* Amount Input */}
        <div>
          <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5 block">Amount ($)</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 font-mono">
              <DollarSign className="w-4 h-4" />
            </div>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (errors.amount) setErrors({ ...errors, amount: '' });
              }}
              className={`w-full bg-slate-950 text-white pl-10 pr-4 py-3 rounded-lg border ${
                errors.amount ? 'border-rose-500' : 'border-slate-800 hover:border-slate-700'
              } focus:border-emerald-500 focus:outline-none transition-colors font-mono text-sm`}
              id="input-transaction-amount"
            />
          </div>
          {errors.amount && (
            <p className="text-rose-500 text-xs mt-1 font-mono">{errors.amount}</p>
          )}
        </div>

        {/* Category Select Dropdown */}
        <div>
          <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5 block">Category</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
              <Tag className="w-4 h-4" />
            </div>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                if (errors.category) setErrors({ ...errors, category: '' });
              }}
              className={`w-full bg-slate-950 text-white pl-10 pr-10 py-3 rounded-lg border appearance-none ${
                errors.category ? 'border-rose-500' : 'border-slate-800 hover:border-slate-700'
              } focus:border-emerald-500 focus:outline-none transition-colors text-sm`}
              id="select-transaction-category"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat} className="text-slate-950 bg-white font-sans font-semibold">
                  {cat}
                </option>
              ))}
            </select>
            {/* Custom dropdown chevron */}
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-500">
              <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
              </svg>
            </div>
          </div>
          {errors.category && (
            <p className="text-rose-500 text-xs mt-1 font-mono">{errors.category}</p>
          )}
        </div>

        {/* Date Selector */}
        <div>
          <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5 block">Date</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
              <Calendar className="w-4 h-4" />
            </div>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (errors.date) setErrors({ ...errors, date: '' });
              }}
              className={`w-full bg-slate-950 text-white pl-10 pr-4 py-3 rounded-lg border ${
                errors.date ? 'border-rose-500' : 'border-slate-800 hover:border-slate-700'
              } focus:border-emerald-500 focus:outline-none transition-colors font-mono text-sm`}
              id="input-transaction-date"
            />
          </div>
          {errors.date && (
            <p className="text-rose-500 text-xs mt-1 font-mono">{errors.date}</p>
          )}
        </div>

        {/* Description Field */}
        <div>
          <label className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-1.5 block">Description</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
              <FileText className="w-4 h-4" />
            </div>
            <input
              type="text"
              placeholder="e.g. Weekly grocery shopping"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors({ ...errors, description: '' });
              }}
              className={`w-full bg-slate-950 text-white pl-10 pr-4 py-3 rounded-lg border ${
                errors.description ? 'border-rose-500' : 'border-slate-800 hover:border-slate-700'
              } focus:border-emerald-500 focus:outline-none transition-colors text-sm`}
              id="input-transaction-description"
            />
          </div>
          {errors.description && (
            <p className="text-rose-500 text-xs mt-1 font-mono">{errors.description}</p>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          className="w-full bg-emerald-600 text-white font-bold py-3 rounded-lg hover:bg-emerald-500 mt-4 transition-all cursor-pointer shadow-sm active:scale-[0.99]"
          id="btn-submit-transaction"
        >
          Log {type === 'income' ? 'Income' : 'Expense'}
        </button>
      </form>
    </motion.div>
  );
}
