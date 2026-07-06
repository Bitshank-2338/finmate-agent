import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  RefreshCw, 
  AlertTriangle, 
  CheckCircle, 
  Info, 
  Send, 
  MessageSquare, 
  Compass,
  User,
  Activity,
  Award,
  History,
  Plus,
  Trash2
} from 'lucide-react';
import { Transaction, Investment, getYearMonth, fetchWithRetry } from '../types';
import { CryptoStorage } from '../utils/crypto';

interface AdviceRecommendation {
  id: string;
  title: string;
  impact: string; // High, Medium, Low
  category: string;
  type: 'warning' | 'success' | 'info';
  description: string;
}

interface AdviceData {
  runwayMonths: number;
  savingsRate: number;
  spendingAlert: string;
  recommendations: AdviceRecommendation[];
  isRealAI?: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  skillsExecuted?: Array<{ name: string; args: any; result: any; status?: 'success' | 'error' }>;
  agentMode?: string;
}

interface UserProfile {
  monthlyIncome?: number;
  savingsTarget?: number;
  savingsTargetMonths?: number;
  financialPriorities?: string[];
  weeklySpendLimit?: number;
  notes?: string;
}

const buildWelcomeContent = (selectedMonth: string) => `Hi! I'm **FinMate**, your personal finance coach for ${selectedMonth}. I don't just chat — I run real tools against your actual ledger and show you exactly which ones I used.

**Try one of my agent workflows:**
1. 🔍 *"Analyse my spending and tell me my largest avoidable expense."*
2. 🎯 *"I want to save ₹20,000 in 4 months — is that realistic?"*
3. 📅 *"Create a weekly budget plan and a 7-day savings challenge."*

I can also search your ledger, analyse categories, project savings growth, and remember your goals between chats.

⚖️ *I provide educational guidance only — not professional financial or investment advice.*`;

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  timestamp: string;
}

interface AIBotProps {
  transactions: Transaction[];
  investments: Investment[];
  budgetLimit: number;
  selectedMonth: string;
  discretionarySpike?: number;
  taxType?: 'net' | 'gross';
  emergencyFundStatus?: 'not_started' | 'saved';
  emergencyFundAmount?: number;
  targetMonths?: number;
}

export default function AIBot({
  transactions,
  investments,
  budgetLimit,
  selectedMonth,
  discretionarySpike = 1500,
  taxType = 'net',
  emergencyFundStatus = 'not_started',
  emergencyFundAmount = 0,
  targetMonths = 6,
}: AIBotProps) {
  const [advice, setAdvice] = useState<AdviceData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);

  // Load initial sessions from localStorage or default
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const saved = CryptoStorage.getItem<ChatSession[]>('ai_advisor_sessions');
    if (saved && Array.isArray(saved) && saved.length > 0) {
      return saved;
    }
    const defaultId = `session-${Date.now()}`;
    return [{
      id: defaultId,
      title: 'Current Advisory Chat',
      messages: [
        {
          id: 'welcome',
          role: 'assistant',
          content: buildWelcomeContent(selectedMonth),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ],
      timestamp: new Date().toLocaleDateString()
    }];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const saved = CryptoStorage.getItem<string>('ai_advisor_active_session_id');
    return saved || (sessions[0]?.id || `session-${Date.now()}`);
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');
  const [sendingChat, setSendingChat] = useState<boolean>(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Sync active session's messages into chatMessages
  useEffect(() => {
    const active = sessions.find(s => s.id === activeSessionId);
    if (active) {
      setChatMessages(active.messages);
    } else if (sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
      setChatMessages(sessions[0].messages);
    }
  }, [activeSessionId, sessions]);

  // Sync chatMessages back into sessions
  useEffect(() => {
    if (chatMessages.length > 0) {
      setSessions(prev => {
        const updated = prev.map(s => {
          if (s.id === activeSessionId) {
            let title = s.title;
            if (title === 'Current Advisory Chat' || title === 'New Advisory Chat') {
              const firstUserMsg = chatMessages.find(m => m.role === 'user');
              if (firstUserMsg) {
                title = firstUserMsg.content.slice(0, 30) + (firstUserMsg.content.length > 30 ? '...' : '');
              }
            }
            return {
              ...s,
              title,
              messages: chatMessages
            };
          }
          return s;
        });
        CryptoStorage.setItem('ai_advisor_sessions', updated);
        return updated;
      });
    }
  }, [chatMessages, activeSessionId]);

  // Persist activeSessionId
  useEffect(() => {
    CryptoStorage.setItem('ai_advisor_active_session_id', activeSessionId);
  }, [activeSessionId]);

  const handleCreateNewChat = () => {
    const newId = `session-${Date.now()}`;
    const newSession: ChatSession = {
      id: newId,
      title: 'New Advisory Chat',
      messages: [
        {
          id: 'welcome',
          role: 'assistant',
          content: buildWelcomeContent(selectedMonth),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ],
      timestamp: new Date().toLocaleDateString()
    };

    setSessions(prev => {
      const updated = [newSession, ...prev];
      CryptoStorage.setItem('ai_advisor_sessions', updated);
      return updated;
    });
    setActiveSessionId(newId);
  };

  const handleDeleteSession = (idToDelete: string) => {
    setSessions(prev => {
      const updated = prev.filter(s => s.id !== idToDelete);
      CryptoStorage.setItem('ai_advisor_sessions', updated);
      if (activeSessionId === idToDelete && updated.length > 0) {
        setActiveSessionId(updated[0].id);
      }
      return updated;
    });
  };

  // Suggested prompts — mirror the three core agent workflows
  const suggestedPrompts = [
    "Analyse my spending and tell me my largest avoidable expense.",
    "I want to save ₹20,000 in 4 months — is that realistic?",
    "Create a weekly budget plan and a 7-day savings challenge.",
    "How much did I spend on food?"
  ];

  // Agent memory: user profile persisted locally, sent with every request
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() =>
    CryptoStorage.getItem<UserProfile>('pfm_user_profile')
  );

  const handleClearMemory = () => {
    setUserProfile(null);
    CryptoStorage.removeItem('pfm_user_profile');
  };

  // Agent mode: reported by the server at startup, updated per-response so a
  // runtime Gemini failure that falls back to local mode is never silent.
  const [agentMode, setAgentMode] = useState<'gemini' | 'local' | null>(null);
  const [modeExplanation, setModeExplanation] = useState<string>('');
  useEffect(() => {
    fetch('/api/agent-mode')
      .then(r => r.json())
      .then(d => {
        setAgentMode(d.mode === 'gemini' ? 'gemini' : 'local');
        setModeExplanation(d.explanation || '');
      })
      .catch(() => setAgentMode(null));
  }, []);

  const fetchAdvice = async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const response = await fetchWithRetry('/api/financial-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactions,
          investments,
          budgetLimit,
          selectedMonth,
          discretionarySpike,
          taxType,
          emergencyFundStatus,
          emergencyFundAmount,
          targetMonths
        })
      });

      let data: any;
      try {
        data = await response.json();
      } catch (jsonErr) {
        // Fallback if not valid JSON
      }

      if (!response.ok) {
        const errorMsg = data?.error || data?.message || response.statusText || 'Internal Server Error';
        throw new Error(errorMsg);
      }

      setAdvice(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Could not reach financial AI advice server.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdvice();
  }, [transactions, investments, budgetLimit, selectedMonth, discretionarySpike, taxType, emergencyFundStatus, emergencyFundAmount, targetMonths]);

  useEffect(() => {
    if (chatOpen && chatMessages.length === 0) {
      // Seed initial greeting
      setChatMessages([
        {
          id: 'welcome',
          role: 'assistant',
          content: buildWelcomeContent(selectedMonth),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }
  }, [chatOpen]);

  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, sendingChat]);

  const handleSendChat = async (text: string) => {
    if (!text.trim() || sendingChat) return;
    
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setSendingChat(true);

    try {
      const messageHistory = chatMessages
        .filter(m => m.id !== 'welcome')
        .map(m => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.content
        }));
      messageHistory.push({ role: 'user', content: text });

      const response = await fetchWithRetry('/api/financial-advice/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messageHistory,
          transactions,
          investments,
          budgetLimit,
          selectedMonth,
          discretionarySpike,
          taxType,
          emergencyFundStatus,
          emergencyFundAmount,
          targetMonths,
          userProfile
        })
      });

      let data: any;
      try {
        data = await response.json();
      } catch (jsonErr) {
        // Fallback if not valid JSON
      }

      if (!response.ok) {
        const errorMsg = data?.error || data?.message || response.statusText || 'Internal Server Error';
        throw new Error(errorMsg);
      }

      // Persist agent memory updates (e.g. remembered income or savings goal)
      if (data.memoryUpdates && typeof data.memoryUpdates === 'object') {
        setUserProfile(data.memoryUpdates);
        CryptoStorage.setItem('pfm_user_profile', data.memoryUpdates);
      }

      // Never fall back silently: if Gemini failed mid-session and the server
      // answered via the local agent, flip the visible mode banner too.
      if (data.agentMode === 'local-deterministic' && agentMode === 'gemini') {
        setAgentMode('local');
        setModeExplanation('Gemini is unavailable, so FinMate is using a deterministic local workflow. Core financial tools remain functional, but language-model reasoning is disabled.');
      }

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.reply || "I am currently processing. Please try asking again shortly.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        skillsExecuted: data.skillsExecuted || [],
        agentMode: data.agentMode
      };
      setChatMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error(err);
      const errorMsg: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: `⚠️ Failed to connect: ${err.message || 'Check your internet connection or developer server status.'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages(prev => [...prev, errorMsg]);
    } finally {
      setSendingChat(false);
    }
  };

  // Quick stats derived locally
  const currentMonthTx = transactions.filter(t => t.date && getYearMonth(t.date) === selectedMonth);
  const expenses = currentMonthTx.filter(t => t.type === 'expense');
  const incomes = currentMonthTx.filter(t => t.type === 'income');
  const totalExpenses = expenses.reduce((sum, t) => sum + t.amount, 0);
  const totalIncome = incomes.reduce((sum, t) => sum + t.amount, 0);
  const netSavings = totalIncome - totalExpenses;
  const portfolioVal = investments.reduce((sum, inv) => sum + (inv.quantity * inv.currentPrice), 0);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl" id="financial-advice-container">
      {/* Header Banner */}
      <div className="bg-slate-900 p-6 border-b border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-[#c95e37]/20 p-3 rounded-xl border border-[#c95e37]/30">
            <Sparkles className="w-6 h-6 text-[#fa9f73]" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              Financial Intelligence
              {advice && (
                <span className="text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-300 flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${advice.isRealAI ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                  {advice.isRealAI ? 'Gemini AI Active' : 'Local Advisor Engine'}
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-700 font-medium">Context-aware portfolio audits, spend pacing alerts, and savings optimization</p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-stretch md:self-auto">
          <button
            onClick={() => fetchAdvice()}
            disabled={loading}
            className="p-2.5 rounded-lg bg-slate-950 hover:bg-slate-900/10 text-slate-100 hover:text-slate-800 border border-slate-800 hover:border-slate-700 transition-all cursor-pointer disabled:opacity-50"
            title="Refresh Advisor Analysis"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          
          <button
            onClick={() => {
              const nextVal = !chatOpen;
              setChatOpen(nextVal);
              if (!nextVal) setHistoryOpen(false);
            }}
            className={`flex-grow md:flex-grow-0 px-4 py-2.5 rounded-lg text-xs font-bold font-mono border transition-all cursor-pointer flex items-center justify-center gap-2 ${
              chatOpen 
                ? 'bg-[#c95e37] text-white border-[#c95e37] hover:bg-[#c95e37]/90 shadow-lg shadow-[#c95e37]/20' 
                : 'bg-slate-950 hover:bg-slate-900/10 text-slate-100 border-slate-800 hover:border-slate-700'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            {chatOpen ? 'Hide Assistant Chat' : 'Consult Advisor Bot'}
          </button>

          <button
            onClick={() => {
              const nextHistory = !historyOpen;
              setHistoryOpen(nextHistory);
              if (nextHistory && !chatOpen) {
                setChatOpen(true);
              }
            }}
            className={`flex-grow md:flex-grow-0 px-4 py-2.5 rounded-lg text-xs font-bold font-mono border transition-all cursor-pointer flex items-center justify-center gap-2 ${
              historyOpen 
                ? 'bg-[#fa9f73]/20 text-[#fa9f73] border-[#fa9f73]/40 shadow-lg shadow-[#fa9f73]/5' 
                : 'bg-slate-950 hover:bg-slate-900/10 text-slate-100 border-slate-800 hover:border-slate-700'
            }`}
            title="Toggle Previous Chats History"
          >
            <History className="w-4 h-4" />
            Chat History
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 border-slate-800">
        {/* Main Panel: Recommendations Feed */}
        <div className={`${chatOpen ? (historyOpen ? 'lg:col-span-6' : 'lg:col-span-7') : 'lg:col-span-12'} p-6 space-y-6 transition-all`}>
          {/* Quick Metrics Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="ai-quick-metrics-grid">
            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-855 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-100 font-mono uppercase tracking-wider block font-bold">Net Savings Rate</span>
                <span className={`text-lg font-bold font-mono tracking-tight ${netSavings >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {advice ? `${advice.savingsRate}%` : `${(totalIncome > 0 ? (netSavings / totalIncome) * 100 : 0).toFixed(1)}%`}
                </span>
              </div>
              <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-700">
                <Activity className="w-4 h-4 text-slate-100" />
              </div>
            </div>

            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-855 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-100 font-mono uppercase tracking-wider block font-bold">Emergency Runway</span>
                <span className="text-lg font-bold font-mono tracking-tight text-white">
                  {advice ? `${advice.runwayMonths} months` : `${totalExpenses > 0 ? (portfolioVal / totalExpenses).toFixed(1) : '0.0'} mo`}
                </span>
              </div>
              <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-700">
                <Compass className="w-4 h-4 text-slate-100" />
              </div>
            </div>

            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-855 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-100 font-mono uppercase tracking-wider block font-bold">Portfolio Assets (USD)</span>
                <span className="text-lg font-bold font-mono tracking-tight text-[#c95e37]">
                  ${portfolioVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-700">
                <Award className="w-4 h-4 text-[#c95e37]" />
              </div>
            </div>
          </div>

          {/* Core Spending alert banner */}
          {advice?.spendingAlert && (
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${totalExpenses > budgetLimit ? 'bg-rose-950/20 border border-rose-900/30 text-rose-400' : 'bg-emerald-950/20 border border-emerald-900/30 text-emerald-400'}`}>
                {totalExpenses > budgetLimit ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
              </div>
              <p className="text-xs text-slate-100 leading-relaxed font-sans">
                <strong>Status Update:</strong> {advice.spendingAlert}
              </p>
            </div>
          )}

          {/* Recommendations Feed */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-100 font-mono uppercase tracking-wider">
              📝 Active Action Items & Strategic Insights
            </h3>

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <RefreshCw className="w-6 h-6 text-[#c95e37] animate-spin" />
                <p className="text-xs text-slate-100 font-mono">Synthesizing ledger with Gemini financial modeling...</p>
              </div>
            ) : error ? (
              <div className="bg-rose-950/15 border border-rose-900/30 rounded-xl p-5 text-center space-y-2">
                <AlertTriangle className="w-5 h-5 text-rose-400 mx-auto" />
                <h4 className="text-xs font-bold text-white">Advice Compilation Failed</h4>
                <p className="text-[11px] text-slate-100 max-w-md mx-auto">{error}</p>
                <button
                  onClick={() => fetchAdvice()}
                  className="bg-slate-950 hover:bg-slate-900/10 text-slate-100 px-4 py-2 rounded-lg text-xs font-semibold border border-slate-800 hover:border-slate-700 transition-all mt-2 cursor-pointer"
                >
                  Retry API Consultation
                </button>
              </div>
            ) : advice?.recommendations && advice.recommendations.length > 0 ? (
              <div className="grid grid-cols-1 gap-4" id="recommendations-container">
                <AnimatePresence mode="popLayout">
                  {advice.recommendations.map((rec) => {
                    const isWarning = rec.type === 'warning';
                    const isSuccess = rec.type === 'success';
                    return (
                      <motion.div
                        key={rec.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-slate-950 hover:bg-slate-955 border border-slate-850 hover:border-slate-800 p-5 rounded-xl transition-all relative overflow-hidden group flex flex-col sm:flex-row items-start gap-4"
                      >
                        {/* Side Border highlight */}
                        <div className={`absolute top-0 bottom-0 left-0 w-1 ${
                          isWarning ? 'bg-rose-500' : isSuccess ? 'bg-emerald-500' : 'bg-slate-600'
                        }`} />

                        <div className={`p-2.5 rounded-lg shrink-0 ${
                          isWarning 
                            ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20' 
                            : isSuccess 
                              ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' 
                              : 'bg-slate-900 text-slate-100 border border-slate-800'
                        }`}>
                          {isWarning ? (
                            <AlertTriangle className="w-5 h-5" />
                          ) : isSuccess ? (
                            <CheckCircle className="w-5 h-5" />
                          ) : (
                            <Info className="w-5 h-5" />
                          )}
                        </div>

                        <div className="space-y-1.5 flex-grow">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold text-white">{rec.title}</h4>
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] font-mono uppercase bg-slate-900 text-slate-100 px-2 py-0.5 rounded border border-slate-800 font-bold">
                                {rec.category}
                              </span>
                              <span className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded ${
                                rec.impact === 'High' 
                                  ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20' 
                                  : rec.impact === 'Medium' 
                                    ? 'bg-amber-100 text-amber-850 border border-amber-200' 
                                    : 'bg-slate-900 text-slate-100 border border-slate-800'
                              }`}>
                                {rec.impact} Impact
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-slate-100 leading-relaxed font-sans">{rec.description}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            ) : (
              <div className="bg-slate-950 p-6 rounded-xl border border-slate-850 text-center font-mono text-xs text-slate-400">
                No advice loaded. Click the Sync button above to query recommendations.
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Interactive AI Chat Terminal */}
        {chatOpen && (
          <div className={`${historyOpen ? 'lg:col-span-6' : 'lg:col-span-5'} border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-row h-[520px] bg-slate-950/40 overflow-hidden`} id="ai-chat-panel">
            
            {/* History Sidebar */}
            {historyOpen && (
              <div className="w-44 sm:w-52 border-r border-slate-850 bg-slate-950/80 flex flex-col shrink-0 h-full overflow-hidden">
                <div className="p-3 border-b border-slate-850 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-100 font-mono uppercase tracking-wider">Saved Chats</span>
                  <button
                    onClick={handleCreateNewChat}
                    className="p-1.5 rounded bg-[#c95e37]/20 hover:bg-[#c95e37]/30 text-[#fa9f73] border border-[#c95e37]/40 cursor-pointer flex items-center justify-center transition-all"
                    title="Start New Chat Session"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex-grow overflow-y-auto p-1.5 space-y-1.5 scrollbar-thin">
                  {sessions.map((s) => {
                    const isActive = s.id === activeSessionId;
                    return (
                      <div 
                        key={s.id}
                        className={`group relative flex items-center justify-between rounded-lg p-2 transition-all text-left ${
                          isActive 
                            ? 'bg-slate-900 border border-slate-800 text-[#fa9f73]' 
                            : 'hover:bg-slate-900/60 text-slate-300 border border-transparent'
                        }`}
                      >
                        <button
                          onClick={() => setActiveSessionId(s.id)}
                          className="flex-grow text-left text-[11px] font-medium truncate pr-6 focus:outline-none cursor-pointer"
                        >
                          <div className="truncate font-sans font-semibold text-slate-100 group-hover:text-white">
                            {s.title || "Current Advisory Chat"}
                          </div>
                          <span className="text-[8px] text-slate-400 font-mono block mt-0.5">
                            {s.timestamp}
                          </span>
                        </button>
                        
                        {sessions.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSession(s.id);
                            }}
                            className="absolute right-1 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-955 text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
                            title="Delete Chat Session"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Chat Section */}
            <div className="flex-grow flex flex-col h-full overflow-hidden">
              {/* Terminal Header */}
              <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <h3 className="text-xs font-bold text-slate-200 font-mono uppercase tracking-wider truncate max-w-[120px] sm:max-w-none">
                    {sessions.find(s => s.id === activeSessionId)?.title || "Advisor Consultation Bot"}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  {userProfile && (userProfile.savingsTarget || userProfile.monthlyIncome) && (
                    <span
                      className="text-[9px] font-mono bg-[#c95e37]/10 text-[#d98b62] border border-[#c95e37]/30 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1.5"
                      title="Agent memory — facts FinMate remembers between chats (stored only in your browser)"
                    >
                      🧠 {userProfile.savingsTarget ? `Goal ₹${userProfile.savingsTarget.toLocaleString('en-IN')}${userProfile.savingsTargetMonths ? ` / ${userProfile.savingsTargetMonths}mo` : ''}` : `Income ₹${userProfile.monthlyIncome?.toLocaleString('en-IN')}`}
                      <button
                        onClick={handleClearMemory}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer bg-transparent border-0 p-0 leading-none"
                        title="Forget remembered profile data"
                        id="btn-clear-memory"
                      >
                        ✕
                      </button>
                    </span>
                  )}
                  <button
                    onClick={() => setChatMessages([])}
                    className="text-[10px] text-slate-400 hover:text-slate-100 font-mono uppercase cursor-pointer bg-transparent border-0 font-semibold"
                    title="Clear Conversation Logs"
                  >
                    Clear logs
                  </button>
                </div>
              </div>

              {/* Agent mode indicator — always visible, never a silent fallback */}
              <div
                id="agent-mode-banner"
                className={`px-4 py-2 border-b shrink-0 flex items-start gap-2 text-[10px] leading-relaxed ${
                  agentMode === 'gemini'
                    ? 'bg-emerald-950/30 border-emerald-900/40 text-emerald-200'
                    : 'bg-amber-950/30 border-amber-900/40 text-amber-100'
                }`}
              >
                <span className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${agentMode === 'gemini' ? 'bg-emerald-400' : 'bg-amber-400'} animate-pulse`} />
                <div>
                  <strong className="font-mono uppercase tracking-wider">
                    {agentMode === 'gemini' ? 'Gemini Agent Mode' : 'Local Deterministic Fallback'}
                  </strong>
                  {modeExplanation && <span className="block text-[9px] opacity-80 mt-0.5">{modeExplanation}</span>}
                </div>
              </div>

              {/* Message History Feed */}
              <div className="flex-grow overflow-y-auto p-4 space-y-4 scrollbar-thin">
                <AnimatePresence initial={false}>
                  {chatMessages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex gap-3 max-w-[85%] ${isUser ? 'ml-auto flex-row-reverse' : ''}`}
                      >
                        <div className={`p-2 rounded-lg shrink-0 h-8 w-8 flex items-center justify-center border ${
                          isUser 
                            ? 'bg-slate-900 text-[#d98b62] border-[#c95e37]/25' 
                            : 'bg-[#c95e37]/10 text-white border-[#c95e37]/25'
                        }`}>
                          {isUser ? <User className="w-4 h-4" /> : <Sparkles className="w-4 h-4 text-[#d98b62]" />}
                        </div>

                        <div className="space-y-1">
                          <div className={`p-3.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                            isUser 
                              ? 'bg-orange-50 text-slate-950 border border-orange-200 font-semibold rounded-tr-none' 
                              : 'bg-white text-slate-950 border border-slate-200 rounded-tl-none whitespace-pre-wrap font-sans font-semibold'
                          }`}>
                            {msg.content}
                          </div>

                          {/* Interactive Agent Skills CLI visualization */}
                          {!isUser && msg.skillsExecuted && msg.skillsExecuted.length > 0 && (
                            <div className="mt-1.5 p-3 bg-slate-950 border border-slate-850 text-slate-300 rounded-xl font-mono text-[10px] space-y-2 leading-relaxed shadow-inner max-w-full overflow-x-auto">
                              <div className="flex items-center gap-1.5 text-[#d98b62] border-b border-slate-900 pb-1 font-bold text-[9px] uppercase tracking-wider">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                <span>🔧 Agent tools executed ({msg.skillsExecuted.length})</span>
                                {msg.agentMode && (
                                  <span className="ml-auto text-slate-500 normal-case font-semibold">
                                    {msg.agentMode === 'gemini' ? 'Gemini agent' : 'Local deterministic agent'}
                                  </span>
                                )}
                              </div>
                              {msg.skillsExecuted.map((skill, sIdx) => (
                                <div key={sIdx} className="space-y-1 text-[11px]">
                                  <div className="text-slate-100 flex items-center gap-1 flex-wrap">
                                    <span className="text-amber-500 font-bold">$</span>
                                    <span className={skill.status === 'error' ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>{skill.status === 'error' ? '✗ ' : ''}{skill.name}</span>
                                    <span className="text-slate-500 font-bold">(</span>
                                    <span className="text-slate-300">
                                      {Object.entries(skill.args)
                                        .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
                                        .join(", ")}
                                    </span>
                                    <span className="text-slate-500 font-bold">)</span>
                                  </div>
                                  <div className="pl-3.5 text-slate-400 text-[10px] whitespace-pre-wrap border-l border-slate-800 py-0.5">
                                    <span className="text-emerald-500 font-semibold">stdout:</span> {
                                      typeof skill.result === 'object' 
                                        ? JSON.stringify(skill.result, null, 2) 
                                        : skill.result
                                    }
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <span className={`text-[9px] text-slate-400 font-mono block ${isUser ? 'text-right' : ''}`}>
                            {msg.timestamp}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {sendingChat && (
                  <div className="flex gap-3 max-w-[85%]">
                    <div className="p-2 rounded-lg shrink-0 h-8 w-8 flex items-center justify-center border bg-[#c95e37]/10 text-white border-[#c95e37]/20">
                      <Sparkles className="w-4 h-4 text-[#d98b62] animate-spin" />
                    </div>
                    <div className="space-y-1">
                      <div className="bg-white p-3.5 rounded-2xl rounded-tl-none border border-slate-200 flex items-center gap-1 shadow-sm">
                        <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatBottomRef} />
              </div>

              {/* Quick Prompts */}
              {chatMessages.length === 1 && !sendingChat && (
                <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-850 shrink-0">
                  <span className="text-[10px] text-slate-100 font-mono uppercase tracking-wider block mb-2 font-semibold">Suggested prompts:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestedPrompts.map((p, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendChat(p)}
                        className="text-[10px] text-slate-100 hover:text-white bg-slate-950 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer text-left truncate max-w-full font-semibold"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Chat Input Field */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat(chatInput);
                }}
                className="p-4 border-t border-slate-800 bg-slate-950 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask advice about your budget or assets..."
                  className="flex-grow bg-slate-900 border border-slate-850 focus:border-[#c95e37] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-400 focus:outline-none transition-colors"
                  disabled={sendingChat}
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || sendingChat}
                  className="p-3 rounded-xl bg-[#c95e37] hover:bg-[#c95e37]/90 text-white transition-all disabled:opacity-40 disabled:hover:bg-[#c95e37] cursor-pointer shrink-0 border-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Financial safety disclaimer — always visible */}
      <div className="border-t border-slate-800 bg-slate-950 px-6 py-3" id="finmate-disclaimer">
        <p className="text-[10px] text-slate-400 leading-relaxed font-sans">
          ⚖️ <strong className="text-slate-300">Educational guidance only.</strong> FinMate is not a licensed financial adviser and does not provide professional financial, investment, or tax advice.
          Calculations are based on the transactions you logged and clearly stated assumptions — never on guaranteed outcomes. For high-stakes decisions, consult a qualified professional.
          Your data stays in this browser's local storage.
        </p>
      </div>
    </div>
  );
}
