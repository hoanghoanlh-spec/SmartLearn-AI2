/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  LayoutDashboard, 
  BookOpen, 
  PlusCircle, 
  Settings, 
  BrainCircuit, 
  History, 
  ChevronRight, 
  Search, 
  Bell, 
  User,
  Calculator,
  Languages,
  Zap,
  FlaskConical,
  Dna,
  FileText,
  Upload,
  CheckCircle2,
  XCircle,
  Clock,
  Trophy,
  ArrowLeft,
  Eye,
  EyeOff,
  Save,
  Trash2,
  Download,
  AlertCircle,
  Loader2,
  Sparkles,
  MessageSquare,
  X,
  Send,
  Bot,
  CheckCircle2
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  LineChart,
  Line
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import confetti from 'canvas-confetti';
import Markdown from 'react-markdown';
import Swal from 'sweetalert2';

import { generateQuestionsFromContent, getAIExplanation } from './services/gemini';
import { exportToDocx, exportToPptx } from './services/export';
import { ChatMessage, sendChatMessage } from './services/tutor';
import { auth, loginWithGoogle, logoutUser, onAuthStateChanged, User as FirebaseUser } from './services/firebase';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const COLORS = ['#4A90E2', '#FF9500', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function App() {
  // --- State ---
  const [activeTab, setActiveTab] = useState<'dashboard' | 'subjects' | 'ai-assistant' | 'history' | 'settings'>('dashboard');
  const [data, setData] = useState<AppData>({
    subjects: DEFAULT_SUBJECTS,
    questions: [
      {
        id: 'q1',
        subjectId: 'math',
        content: 'Giải phương trình: 2x + 5 = 15',
        type: 'multiple-choice',
        options: ['x = 5', 'x = 10', 'x = 15', 'x = 20'],
        correctAnswer: 'x = 5',
        explanation: '2x = 15 - 5 => 2x = 10 => x = 5',
        difficulty: 'easy'
      },
      {
        id: 'q2',
        subjectId: 'literature',
        content: 'Ai là tác giả của tác phẩm "Truyện Kiều"?',
        type: 'multiple-choice',
        options: ['Nguyễn Trãi', 'Nguyễn Du', 'Ngô Tất Tố', 'Nam Cao'],
        correctAnswer: 'Nguyễn Du',
        explanation: 'Truyện Kiều là kiệt tác của Đại thi hào Nguyễn Du.',
        difficulty: 'easy'
      },
      {
        id: 'q3',
        subjectId: 'english',
        content: 'Choose the correct word: "She ___ to school every day."',
        type: 'multiple-choice',
        options: ['go', 'goes', 'going', 'gone'],
        correctAnswer: 'goes',
        explanation: 'Thì hiện tại đơn với chủ ngữ ngôi thứ 3 số ít (She) thêm "es" vào động từ "go".',
        difficulty: 'easy'
      }
    ],
    sessions: [
      {
        id: 's1',
        subjectId: 'math',
        score: 8,
        totalQuestions: 10,
        correctAnswers: 8,
        timeSpent: 320,
        date: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: 's2',
        subjectId: 'literature',
        score: 10,
        totalQuestions: 10,
        correctAnswers: 10,
        timeSpent: 450,
        date: new Date(Date.now() - 172800000).toISOString()
      }
    ],
    settings: {
      theme: 'light',
      soundEnabled: true,
      autoSave: true,
      apiKey: localStorage.getItem('gemini_api_key') || ''
    }
  });
  const [isLoading, setIsLoading] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [isQuizMode, setIsQuizMode] = useState(false);
  const [currentQuizQuestions, setCurrentQuizQuestions] = useState<Question[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStartTime, setQuizStartTime] = useState(0);
  const [quizResults, setQuizResults] = useState<{questionId: string, isCorrect: boolean, userAnswer: string}[]>([]);
  const [showExplanation, setShowExplanation] = useState<string | null>(null);

  // --- Auth State ---
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- AI Tutor State ---
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, isChatOpen]);

  // --- API Key & Config State ---
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [tempApiKey, setTempApiKey] = useState(localStorage.getItem('gemini_api_key') || '');
  const [tempModel, setTempModel] = useState(localStorage.getItem('gemini_model') || 'gemini-3-flash-preview');

  useEffect(() => {
    if (!localStorage.getItem('gemini_api_key')) {
      setShowApiKeyModal(true);
    }
  }, []);

  const handleSaveAIConfig = () => {
    if (!tempApiKey.trim()) return Swal.fire('Lỗi', 'Vui lòng nhập API Key', 'error');
    localStorage.setItem('gemini_api_key', tempApiKey.trim());
    localStorage.setItem('gemini_model', tempModel);
    setShowApiKeyModal(false);
    Swal.fire({ title: 'Đã lưu!', text: 'Cấu hình AI đã được cập nhật.', icon: 'success', timer: 2000, showConfirmButton: false });
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || isChatting) return;
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content: chatInput };
    setChatHistory(prev => [...prev, userMsg]);
    setChatInput('');
    setIsChatting(true);
    
    try {
      // If in quiz, pass current questions as context, otherwise subject questions, otherwise empty
      const context = isQuizMode ? currentQuizQuestions : 
                     (selectedSubject ? data.questions.filter(q => q.subjectId === selectedSubject.id) : []);
      const response = await sendChatMessage([...chatHistory, userMsg], userMsg.content, context);
      const aiMsg: ChatMessage = { id: (Date.now() + 1).toString(), role: 'model', content: response };
      setChatHistory(prev => [...prev, aiMsg]);
    } catch(e: any) {
      Swal.fire('Lỗi', e.message || 'Lỗi kết nối AI', 'error');
    } finally {
      setIsChatting(false);
    }
  };

  // --- Persistence ---
  useEffect(() => {
    const savedData = localStorage.getItem('smartsheet_data');
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setData(prev => ({ ...prev, ...parsed }));
      } catch (e) {
        console.error("Failed to parse saved data", e);
      }
    }
  }, []);

  useEffect(() => {
    if (data.settings.autoSave) {
      localStorage.setItem('smartsheet_data', JSON.stringify(data));
    }
  }, [data]);

  // --- Helpers ---
  const stats = useMemo(() => {
    const totalQuestions = data.questions.length;
    const totalSessions = data.sessions.length;
    const avgScore = totalSessions > 0 
      ? Math.round(data.sessions.reduce((acc, s) => acc + (s.score / s.totalQuestions) * 100, 0) / totalSessions)
      : 0;
    
    const subjectStats = data.subjects.map(s => ({
      name: s.name,
      count: data.questions.filter(q => q.subjectId === s.id).length,
      sessions: data.sessions.filter(sess => sess.subjectId === s.id).length
    }));

    const recentActivity = [...data.sessions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);

    return { totalQuestions, totalSessions, avgScore, subjectStats, recentActivity };
  }, [data]);

  const handleSaveApiKey = (key: string) => {
    localStorage.setItem('gemini_api_key', key);
    setData(prev => ({ ...prev, settings: { ...prev.settings, apiKey: key } }));
    Swal.fire({
      title: 'Đã lưu!',
      text: 'API Key đã được cập nhật thành công.',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false
    });
  };

  const handleGenerateQuestions = async (content: string, subjectId: string, difficulty: 'easy' | 'medium' | 'hard', count: number) => {
    setIsLoading(true);
    try {
      const newQuestions = await generateQuestionsFromContent(content, subjectId, difficulty, count);
      setData(prev => ({
        ...prev,
        questions: [...prev.questions, ...newQuestions]
      }));
      Swal.fire({
        title: 'Thành công!',
        text: `Đã tạo thêm ${newQuestions.length} câu hỏi mới.`,
        icon: 'success'
      });
      setActiveTab('subjects');
    } catch (error: any) {
      Swal.fire({
        title: 'Lỗi!',
        text: error.message || 'Không thể tạo câu hỏi. Vui lòng kiểm tra API Key.',
        icon: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const startQuiz = (subjectId: string) => {
    const subjectQuestions = data.questions.filter(q => q.subjectId === subjectId);
    if (subjectQuestions.length === 0) {
      Swal.fire('Chưa có câu hỏi', 'Vui lòng sử dụng Trợ lý AI để tạo câu hỏi cho môn học này trước.', 'info');
      return;
    }
    
    // Shuffle and pick max 10
    const shuffled = [...subjectQuestions].sort(() => 0.5 - Math.random()).slice(0, 10);
    setCurrentQuizQuestions(shuffled);
    setQuizIndex(0);
    setQuizScore(0);
    setQuizResults([]);
    setQuizStartTime(Date.now());
    setIsQuizMode(true);
  };

  const handleAnswer = (answer: string) => {
    const currentQ = currentQuizQuestions[quizIndex];
    const isCorrect = answer === currentQ.correctAnswer;
    
    const newScore = isCorrect ? quizScore + 1 : quizScore;
    
    if (isCorrect) setQuizScore(prev => prev + 1);
    setQuizResults(prev => [...prev, { questionId: currentQ.id, isCorrect, userAnswer: answer }]);

    if (quizIndex < currentQuizQuestions.length - 1) {
      setQuizIndex(prev => prev + 1);
    } else {
      finishQuiz(newScore);
    }
  };

  const finishQuiz = (finalComputedScore: number) => {
    const timeSpent = Math.round((Date.now() - quizStartTime) / 1000);
    
    const newSession: Session = {
      id: Math.random().toString(36).substr(2, 9),
      subjectId: selectedSubject?.id || 'unknown',
      score: finalComputedScore,
      totalQuestions: currentQuizQuestions.length,
      correctAnswers: finalComputedScore,
      timeSpent,
      date: new Date().toISOString()
    };

    setData(prev => ({
      ...prev,
      sessions: [...prev.sessions, newSession]
    }));

    setIsQuizMode(false);
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });

    Swal.fire({
      title: 'Hoàn thành!',
      html: `Bạn đạt <b>${finalComputedScore}/${currentQuizQuestions.length}</b> câu đúng trong <b>${timeSpent}s</b>.`,
      icon: 'success'
    });
  };

  // --- Components ---

  const SidebarItem = ({ icon: Icon, label, tab, active }: { icon: any, label: string, tab: any, active: boolean }) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 w-full group",
        active 
          ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-200" 
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      )}
    >
      <Icon size={20} className={cn("transition-transform duration-200", active ? "scale-110" : "group-hover:scale-110")} />
      <span className="font-medium">{label}</span>
    </button>
  );

  const SubjectIcon = ({ iconName, size = 24, className = "" }: { iconName: string, size?: number, className?: string }) => {
    switch (iconName) {
      case 'Calculator': return <Calculator size={size} className={className} />;
      case 'BookOpen': return <BookOpen size={size} className={className} />;
      case 'Languages': return <Languages size={size} className={className} />;
      case 'Zap': return <Zap size={size} className={className} />;
      case 'FlaskConical': return <FlaskConical size={size} className={className} />;
      case 'Dna': return <Dna size={size} className={className} />;
      default: return <FileText size={size} className={className} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#f8fafc]">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200 p-6 gap-8 shrink-0">
        <div className="flex items-center gap-2 px-2">
          <div className="w-10 h-10 gradient-bg rounded-xl flex items-center justify-center text-white shadow-lg">
            <BrainCircuit size={24} />
          </div>
          <h1 className="text-xl font-bold gradient-text">SmartSheet AI</h1>
        </div>

        <nav className="flex flex-col gap-2">
          <SidebarItem icon={LayoutDashboard} label="Dashboard" tab="dashboard" active={activeTab === 'dashboard'} />
          <SidebarItem icon={BookOpen} label="Môn học" tab="subjects" active={activeTab === 'subjects'} />
          <SidebarItem icon={Sparkles} label="Trợ lý AI" tab="ai-assistant" active={activeTab === 'ai-assistant'} />
          <SidebarItem icon={History} label="Lịch sử" tab="history" active={activeTab === 'history'} />
          <SidebarItem icon={Settings} label="Cài đặt" tab="settings" active={activeTab === 'settings'} />
        </nav>

        <div className="mt-auto">
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Tiến độ tuần</p>
            <div className="flex items-end gap-1 h-12 mb-2">
              {[40, 70, 45, 90, 65, 30, 50].map((h, i) => (
                <div key={i} className="flex-1 bg-blue-100 rounded-t-sm relative group">
                  <div 
                    className="absolute bottom-0 left-0 right-0 bg-blue-500 rounded-t-sm transition-all duration-500" 
                    style={{ height: `${h}%` }}
                  />
                </div>
              ))}
            </div>
            <p className="text-sm text-slate-600 font-medium">Hôm nay: +12 câu</p>
          </div>
        </div>
      </aside>

      {/* Mobile Nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-6 py-3 flex justify-between items-center z-50">
        <button onClick={() => setActiveTab('dashboard')} className={cn("p-2 rounded-lg", activeTab === 'dashboard' ? "text-blue-500" : "text-slate-400")}>
          <LayoutDashboard size={24} />
        </button>
        <button onClick={() => setActiveTab('subjects')} className={cn("p-2 rounded-lg", activeTab === 'subjects' ? "text-blue-500" : "text-slate-400")}>
          <BookOpen size={24} />
        </button>
        <button onClick={() => setActiveTab('ai-assistant')} className={cn("p-2 rounded-lg bg-blue-500 text-white shadow-lg -mt-8 border-4 border-white")}>
          <Sparkles size={24} />
        </button>
        <button onClick={() => setActiveTab('history')} className={cn("p-2 rounded-lg", activeTab === 'history' ? "text-blue-500" : "text-slate-400")}>
          <History size={24} />
        </button>
        <button onClick={() => setActiveTab('settings')} className={cn("p-2 rounded-lg", activeTab === 'settings' ? "text-blue-500" : "text-slate-400")}>
          <Settings size={24} />
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pb-24 md:pb-0">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-[#f8fafc]/80 backdrop-blur-md px-6 py-4 flex items-center justify-between border-b border-slate-200/50">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-bold text-slate-800 capitalize">
              {activeTab.replace('-', ' ')}
            </h2>
            <button 
              onClick={() => setShowApiKeyModal(true)}
              className="text-xs font-bold text-red-500 bg-red-50 px-3 py-1.5 rounded-lg border border-red-100 hover:bg-red-100 transition-colors flex items-center gap-1 ml-4"
            >
              <Settings size={14} /> Lấy API key để sử dụng app
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button className="p-2 text-slate-500 hover:bg-white hover:shadow-sm rounded-full transition-all">
              <Search size={20} />
            </button>
            <button className="p-2 text-slate-500 hover:bg-white hover:shadow-sm rounded-full transition-all relative">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-[#f8fafc]"></span>
            </button>
            <div className="h-8 w-[1px] bg-slate-200 mx-1"></div>
            <div className="flex items-center gap-4 pl-1">
              {authLoading ? (
                <Loader2 className="animate-spin text-slate-400" size={20} />
              ) : currentUser ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    {currentUser.photoURL ? (
                      <img src={currentUser.photoURL} alt="Avatar" className="w-8 h-8 rounded-full border border-slate-200" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-sm">
                        {currentUser.displayName?.charAt(0) || 'U'}
                      </div>
                    )}
                    <span className="hidden sm:inline text-sm font-semibold text-slate-700">{currentUser.displayName || 'Người dùng'}</span>
                  </div>
                  <button 
                    onClick={() => logoutUser()}
                    className="text-xs font-semibold text-red-500 hover:bg-red-50 px-2 py-1 rounded-md transition-colors"
                  >
                    Đăng xuất
                  </button>
                </div>
              ) : (
                <button 
                  onClick={async () => {
                    try {
                      await loginWithGoogle();
                    } catch(e) {
                      Swal.fire('Lỗi', 'Không thể đăng nhập. Vui lòng thiết lập cấu hình Firebase.', 'error');
                    }
                  }}
                  className="text-sm font-bold bg-blue-500 text-white px-4 py-2 rounded-xl hover:bg-blue-600 transition-colors shadow-sm shadow-blue-200"
                >
                  Đăng nhập
                </button>
              )}
            </div>
          </div>
        </header>

        <div className="p-6 max-w-6xl mx-auto">
          <AnimatePresence mode="wait">
            {/* Dashboard Tab */}
            {activeTab === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                {/* Hero Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-xl flex items-center justify-center">
                      <FileText size={24} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-400 uppercase">Tổng câu hỏi</p>
                      <h3 className="text-2xl font-bold text-slate-800">{stats.totalQuestions}</h3>
                    </div>
                  </div>
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 bg-emerald-50 text-emerald-500 rounded-xl flex items-center justify-center">
                      <Trophy size={24} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-400 uppercase">Điểm trung bình</p>
                      <h3 className="text-2xl font-bold text-slate-800">{stats.avgScore}%</h3>
                    </div>
                  </div>
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 bg-orange-50 text-orange-500 rounded-xl flex items-center justify-center">
                      <Clock size={24} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-400 uppercase">Lượt ôn tập</p>
                      <h3 className="text-2xl font-bold text-slate-800">{stats.totalSessions}</h3>
                    </div>
                  </div>
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="w-12 h-12 bg-purple-50 text-purple-500 rounded-xl flex items-center justify-center">
                      <Sparkles size={24} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-400 uppercase">Chuỗi ngày</p>
                      <h3 className="text-2xl font-bold text-slate-800">5 🔥</h3>
                    </div>
                  </div>
                </div>

                {/* Charts Section */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                    <h4 className="text-lg font-bold text-slate-800 mb-6">Phân bổ câu hỏi theo môn</h4>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.subjectStats}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                          <Tooltip 
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                          />
                          <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={32} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                    <h4 className="text-lg font-bold text-slate-800 mb-6">Tỷ lệ hoàn thành</h4>
                    <div className="h-64 flex flex-col items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={stats.subjectStats}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="count"
                          >
                            {stats.subjectStats.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
                        {stats.subjectStats.slice(0, 4).map((s, i) => (
                          <div key={i} className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }}></div>
                            <span className="text-xs font-medium text-slate-600 truncate max-w-[80px]">{s.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recent Activity */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                  <div className="flex items-center justify-between mb-6">
                    <h4 className="text-lg font-bold text-slate-800">Hoạt động gần đây</h4>
                    <button onClick={() => setActiveTab('history')} className="text-sm font-semibold text-blue-500 hover:text-blue-600">Xem tất cả</button>
                  </div>
                  <div className="space-y-4">
                    {stats.recentActivity.length > 0 ? stats.recentActivity.map((session, i) => {
                      const subject = data.subjects.find(s => s.id === session.subjectId);
                      return (
                        <div key={i} className="flex items-center justify-between p-4 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                          <div className="flex items-center gap-4">
                            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white", subject?.color || "bg-slate-400")}>
                              <SubjectIcon iconName={subject?.icon || 'FileText'} size={20} />
                            </div>
                            <div>
                              <h5 className="font-bold text-slate-800">{subject?.name}</h5>
                              <p className="text-xs text-slate-400">{new Date(session.date).toLocaleDateString('vi-VN')}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-bold text-slate-800">{session.correctAnswers}/{session.totalQuestions}</span>
                            <div className="w-24 h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden">
                              <div 
                                className="h-full bg-emerald-500" 
                                style={{ width: `${(session.correctAnswers/session.totalQuestions)*100}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    }) : (
                      <div className="text-center py-8 text-slate-400">
                        <History size={48} className="mx-auto mb-3 opacity-20" />
                        <p>Chưa có hoạt động nào được ghi lại.</p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Subjects Tab */}
            {activeTab === 'subjects' && (
              <motion.div 
                key="subjects"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-2xl font-bold text-slate-800">Kho tài liệu & Bài tập</h3>
                  <button className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:shadow-sm transition-all">
                    <PlusCircle size={18} />
                    Thêm môn học
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {data.subjects.map((subject) => {
                    const qCount = data.questions.filter(q => q.subjectId === subject.id).length;
                    return (
                      <div 
                        key={subject.id}
                        className="group bg-white rounded-2xl p-6 shadow-sm border border-slate-100 hover:shadow-md hover:border-blue-200 transition-all cursor-pointer"
                        onClick={() => {
                          setSelectedSubject(subject);
                          // Open subject detail view or quiz
                        }}
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg", subject.color)}>
                            <SubjectIcon iconName={subject.icon} size={28} />
                          </div>
                          <div className="flex flex-col items-end">
                            <span className="text-2xl font-bold text-slate-800">{qCount}</span>
                            <span className="text-xs font-semibold text-slate-400 uppercase">Câu hỏi</span>
                          </div>
                        </div>
                        <h4 className="text-xl font-bold text-slate-800 mb-1">{subject.name}</h4>
                        <p className="text-sm text-slate-500 mb-6">Chương trình chuẩn GDPT</p>
                        
                        <div className="flex gap-2">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSubject(subject);
                              startQuiz(subject.id);
                            }}
                            className="flex-1 py-2.5 bg-blue-500 text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors"
                          >
                            Ôn luyện ngay
                          </button>
                          
                          <button 
                            onClick={async (e) => {
                              e.stopPropagation();
                              const subjectQuestions = data.questions.filter(q => q.subjectId === subject.id);
                              if (subjectQuestions.length === 0) {
                                return Swal.fire('Thông báo', 'Môn học chưa có câu hỏi nào để xuất.', 'info');
                              }
                              await exportToDocx(subject.name, subjectQuestions);
                            }}
                            className="p-2.5 bg-slate-50 text-blue-600 rounded-xl hover:bg-slate-100 transition-colors"
                            title="Xuất file DOCX"
                          >
                            <FileText size={20} />
                          </button>

                          <button 
                            onClick={async (e) => {
                              e.stopPropagation();
                              const subjectQuestions = data.questions.filter(q => q.subjectId === subject.id);
                              if (subjectQuestions.length === 0) {
                                return Swal.fire('Thông báo', 'Môn học chưa có câu hỏi nào để xuất.', 'info');
                              }
                              await exportToPptx(subject.name, subjectQuestions);
                            }}
                            className="p-2.5 bg-slate-50 text-orange-600 rounded-xl hover:bg-slate-100 transition-colors"
                            title="Xuất file PPTX"
                          >
                            <Download size={20} />
                          </button>

                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSubject(subject);
                              setActiveTab('ai-assistant');
                            }}
                            className="p-2.5 bg-slate-50 text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
                          >
                            <Sparkles size={20} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* AI Assistant Tab */}
            {activeTab === 'ai-assistant' && (
              <motion.div 
                key="ai-assistant"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-3xl mx-auto space-y-8"
              >
                <div className="text-center space-y-2">
                  <div className="w-16 h-16 gradient-bg rounded-2xl flex items-center justify-center text-white shadow-xl mx-auto mb-4">
                    <Sparkles size={32} />
                  </div>
                  <h3 className="text-2xl font-bold text-slate-800">Trợ lý AI SmartSheet</h3>
                  <p className="text-slate-500">Chuyển đổi tài liệu của bạn thành ngân hàng câu hỏi thông minh chỉ trong vài giây.</p>
                </div>

                <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 space-y-6">
                  <div className="space-y-4">
                    <label className="text-sm font-bold text-slate-700 block">Chọn môn học</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {data.subjects.map(s => (
                        <button
                          key={s.id}
                          onClick={() => setSelectedSubject(s)}
                          className={cn(
                            "flex items-center gap-2 p-3 rounded-xl border transition-all text-sm font-medium",
                            selectedSubject?.id === s.id 
                              ? "border-blue-500 bg-blue-50 text-blue-600 shadow-sm" 
                              : "border-slate-100 bg-slate-50 text-slate-500 hover:border-slate-200"
                          )}
                        >
                          <SubjectIcon iconName={s.icon} size={16} />
                          {s.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="text-sm font-bold text-slate-700 block">Nội dung tài liệu (Văn bản, Ghi chú...)</label>
                    <textarea 
                      id="ai-content"
                      className="w-full h-48 p-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none text-slate-700"
                      placeholder="Dán nội dung bài học hoặc tài liệu vào đây để AI phân tích..."
                    ></textarea>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase">Độ khó</label>
                      <select id="ai-difficulty" className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 outline-none">
                        <option value="easy">Dễ (Cơ bản)</option>
                        <option value="medium">Trung bình (Vận dụng)</option>
                        <option value="hard">Khó (Vận dụng cao)</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase">Số lượng câu</label>
                      <select id="ai-count" className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 outline-none">
                        <option value="5">5 câu hỏi</option>
                        <option value="10">10 câu hỏi</option>
                        <option value="15">15 câu hỏi</option>
                      </select>
                    </div>
                  </div>

                  <button 
                    disabled={isLoading}
                    onClick={() => {
                      const content = (document.getElementById('ai-content') as HTMLTextAreaElement).value;
                      const difficulty = (document.getElementById('ai-difficulty') as HTMLSelectElement).value as any;
                      const count = parseInt((document.getElementById('ai-count') as HTMLSelectElement).value);
                      
                      if (!selectedSubject) return Swal.fire('Thông báo', 'Vui lòng chọn môn học.', 'warning');
                      if (!content.trim()) return Swal.fire('Thông báo', 'Vui lòng nhập nội dung tài liệu.', 'warning');
                      
                      handleGenerateQuestions(content, selectedSubject.id, difficulty, count);
                    }}
                    className="w-full py-4 gradient-bg text-white rounded-2xl font-bold shadow-lg shadow-blue-200 hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="animate-spin" size={20} />
                        Đang phân tích tài liệu...
                      </>
                    ) : (
                      <>
                        <Sparkles size={20} />
                        Bắt đầu tạo câu hỏi
                      </>
                    )}
                  </button>
                </div>

                <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100 flex gap-4">
                  <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-blue-500 shrink-0 shadow-sm">
                    <AlertCircle size={20} />
                  </div>
                  <div className="space-y-1">
                    <h5 className="font-bold text-blue-900">Mẹo nhỏ</h5>
                    <p className="text-sm text-blue-700 leading-relaxed">
                      Bạn có thể dán toàn bộ nội dung một chương sách hoặc bài giảng. AI sẽ tự động phân loại các ý chính và tạo ra các dạng câu hỏi trắc nghiệm kèm lời giải chi tiết.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* History Tab */}
            {activeTab === 'history' && (
              <motion.div 
                key="history"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-2xl font-bold text-slate-800">Lịch sử ôn tập</h3>
                  <button 
                    onClick={() => {
                      Swal.fire({
                        title: 'Xóa lịch sử?',
                        text: "Hành động này không thể hoàn tác!",
                        icon: 'warning',
                        showCancelButton: true,
                        confirmButtonColor: '#ef4444',
                        cancelButtonColor: '#64748b',
                        confirmButtonText: 'Xóa ngay',
                        cancelButtonText: 'Hủy'
                      }).then((result) => {
                        if (result.isConfirmed) {
                          setData(prev => ({ ...prev, sessions: [] }));
                        }
                      })
                    }}
                    className="text-sm font-semibold text-red-500 hover:text-red-600 flex items-center gap-1"
                  >
                    <Trash2 size={16} />
                    Xóa tất cả
                  </button>
                </div>

                <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Môn học</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Ngày thực hiện</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Kết quả</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Thời gian</th>
                          <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Hành động</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.sessions.length > 0 ? [...data.sessions].reverse().map((session, i) => {
                          const subject = data.subjects.find(s => s.id === session.subjectId);
                          return (
                            <tr key={i} className="hover:bg-slate-50 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center text-white", subject?.color || "bg-slate-400")}>
                                    <SubjectIcon iconName={subject?.icon || 'FileText'} size={16} />
                                  </div>
                                  <span className="font-bold text-slate-700">{subject?.name}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-sm text-slate-500">
                                {new Date(session.date).toLocaleString('vi-VN')}
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <span className={cn(
                                    "px-2 py-1 rounded-md text-xs font-bold",
                                    (session.correctAnswers / session.totalQuestions) >= 0.8 ? "bg-emerald-100 text-emerald-600" :
                                    (session.correctAnswers / session.totalQuestions) >= 0.5 ? "bg-orange-100 text-orange-600" : "bg-red-100 text-red-600"
                                  )}>
                                    {Math.round((session.correctAnswers / session.totalQuestions) * 100)}%
                                  </span>
                                  <span className="text-sm font-medium text-slate-600">{session.correctAnswers}/{session.totalQuestions}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-sm text-slate-500">
                                {Math.floor(session.timeSpent / 60)}p {session.timeSpent % 60}s
                              </td>
                              <td className="px-6 py-4">
                                <button className="p-2 text-slate-400 hover:text-blue-500 transition-colors">
                                  <Eye size={18} />
                                </button>
                              </td>
                            </tr>
                          );
                        }) : (
                          <tr>
                            <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                              <History size={48} className="mx-auto mb-3 opacity-20" />
                              <p>Chưa có lịch sử ôn tập nào.</p>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Settings Tab */}
            {activeTab === 'settings' && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-2xl mx-auto space-y-6"
              >
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 space-y-8">
                  <div className="space-y-4">
                    <h4 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      <BrainCircuit size={20} className="text-blue-500" />
                      Cấu hình Gemini AI
                    </h4>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 block">Gemini API Key</label>
                      <div className="relative">
                        <input 
                          type="password" 
                          id="settings-api-key"
                          defaultValue={data.settings.apiKey}
                          className="w-full p-4 pr-12 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                          placeholder="Nhập API Key của bạn..."
                        />
                        <button 
                          onClick={() => {
                            const input = document.getElementById('settings-api-key') as HTMLInputElement;
                            input.type = input.type === 'password' ? 'text' : 'password';
                          }}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <Eye size={20} />
                        </button>
                      </div>
                      <p className="text-xs text-slate-400">
                        Lấy API Key miễn phí tại <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-blue-500 underline">Google AI Studio</a>.
                      </p>
                    </div>
                    <button 
                      onClick={() => {
                        const key = (document.getElementById('settings-api-key') as HTMLInputElement).value;
                        handleSaveApiKey(key);
                      }}
                      className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all flex items-center justify-center gap-2"
                    >
                      <Save size={18} />
                      Lưu cấu hình
                    </button>
                  </div>

                  <div className="h-[1px] bg-slate-100"></div>

                  <div className="space-y-4">
                    <h4 className="text-lg font-bold text-slate-800">Tùy chọn ứng dụng</h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-600 shadow-sm">
                            <Zap size={20} />
                          </div>
                          <div>
                            <p className="font-bold text-slate-700">Tự động lưu</p>
                            <p className="text-xs text-slate-400">Lưu dữ liệu vào LocalStorage</p>
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={data.settings.autoSave} 
                            onChange={(e) => setData(prev => ({ ...prev, settings: { ...prev.settings, autoSave: e.target.checked } }))}
                            className="sr-only peer" 
                          />
                          <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
                        </label>
                      </div>

                      <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-600 shadow-sm">
                            <Download size={20} />
                          </div>
                          <div>
                            <p className="font-bold text-slate-700">Xuất dữ liệu</p>
                            <p className="text-xs text-slate-400">Tải về file JSON dự phòng</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => {
                            const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `smartsheet-backup-${new Date().toISOString().split('T')[0]}.json`;
                            a.click();
                          }}
                          className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                        >
                          <Download size={20} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-center">
                  <p className="text-xs text-slate-400">SmartSheet AI v1.0.0 • Made with ❤️ for Education</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Quiz Overlay */}
      <AnimatePresence>
        {isQuizMode && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-white flex flex-col"
          >
            <header className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <button 
                onClick={() => {
                  Swal.fire({
                    title: 'Thoát bài tập?',
                    text: "Tiến độ hiện tại sẽ không được lưu.",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Thoát',
                    cancelButtonText: 'Tiếp tục'
                  }).then(res => {
                    if (res.isConfirmed) setIsQuizMode(false);
                  })
                }}
                className="p-2 hover:bg-slate-100 rounded-full text-slate-500"
              >
                <ArrowLeft size={24} />
              </button>
              <div className="flex flex-col items-center">
                <span className="text-xs font-bold text-slate-400 uppercase">Đang ôn luyện</span>
                <span className="font-bold text-slate-800">{selectedSubject?.name}</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500 font-bold">
                {quizIndex + 1}/{currentQuizQuestions.length}
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center">
              <div className="max-w-2xl w-full space-y-8">
                {/* Progress Bar */}
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div 
                    className="h-full bg-blue-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${((quizIndex + 1) / currentQuizQuestions.length) * 100}%` }}
                  />
                </div>

                <div className="space-y-6">
                  <div className="bg-slate-50 p-8 rounded-3xl border border-slate-100">
                    <h3 className="text-xl md:text-2xl font-bold text-slate-800 leading-relaxed">
                      {currentQuizQuestions[quizIndex].content}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {currentQuizQuestions[quizIndex].type === 'multiple-choice' ? (
                      currentQuizQuestions[quizIndex].options?.map((option, i) => (
                        <button
                          key={i}
                          onClick={() => handleAnswer(option)}
                          className="group flex items-center gap-4 p-5 rounded-2xl border-2 border-slate-100 hover:border-blue-500 hover:bg-blue-50 transition-all text-left"
                        >
                          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center font-bold text-slate-400 group-hover:border-blue-200 group-hover:text-blue-500 transition-all">
                            {String.fromCharCode(65 + i)}
                          </div>
                          <span className="text-lg font-medium text-slate-700">{option}</span>
                        </button>
                      ))
                    ) : (
                      <div className="space-y-4">
                        <textarea 
                          id="essay-answer"
                          className="w-full h-40 p-4 rounded-2xl border-2 border-slate-100 focus:border-blue-500 outline-none transition-all"
                          placeholder="Nhập câu trả lời của bạn tại đây..."
                        ></textarea>
                        <button 
                          onClick={() => {
                            const val = (document.getElementById('essay-answer') as HTMLTextAreaElement).value;
                            handleAnswer(val);
                          }}
                          className="w-full py-4 bg-blue-500 text-white rounded-2xl font-bold shadow-lg"
                        >
                          Nộp bài
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <footer className="p-6 border-t border-slate-100 flex justify-center">
              <button 
                onClick={async () => {
                  const q = currentQuizQuestions[quizIndex];
                  setIsLoading(true);
                  const explanation = await getAIExplanation(q.content, "Chưa trả lời", q.correctAnswer);
                  setIsLoading(false);
                  Swal.fire({
                    title: 'Gợi ý từ AI',
                    html: `<div class="text-left text-sm leading-relaxed">${explanation}</div>`,
                    icon: 'info'
                  });
                }}
                className="flex items-center gap-2 text-blue-500 font-bold hover:bg-blue-50 px-4 py-2 rounded-xl transition-all"
              >
                <Sparkles size={18} />
                Trợ giúp từ AI
              </button>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Tutor Chat Window */}
      <AnimatePresence>
        {isChatOpen && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-24 right-6 w-[380px] h-[550px] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col z-[100]"
          >
            {/* Chat Header */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 shrink-0 flex items-center justify-between text-white">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
                  <Bot size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-sm">Gia sư AI</h4>
                  <p className="text-xs text-blue-100">Đang hoạt động</p>
                </div>
              </div>
              <button 
                onClick={() => setIsChatOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/20 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
              {chatHistory.length === 0 && (
                <div className="text-center text-slate-400 my-8">
                  <MessageSquare size={48} className="mx-auto mb-3 opacity-20" />
                  <p className="text-sm">Hãy đặt một câu hỏi, AI Tutor sẽ giúp bạn lập tức!</p>
                </div>
              )}
              {chatHistory.map((msg) => (
                <div key={msg.id} className={cn("flex", msg.role === 'user' ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "max-w-[85%] rounded-2xl p-3 text-sm",
                    msg.role === 'user' ? "bg-blue-600 text-white rounded-tr-sm" : "bg-white text-slate-700 shadow-sm border border-slate-100 rounded-tl-sm prose prose-sm"
                  )}>
                    <Markdown>{msg.content}</Markdown>
                  </div>
                </div>
              ))}
              {isChatting && (
                <div className="flex justify-start">
                  <div className="bg-white px-4 py-3 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Chat Input */}
            <div className="p-4 bg-white border-t border-slate-100 shrink-0">
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-full p-1 pl-4">
                <input 
                  type="text" 
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Hỏi gia sư..."
                  className="flex-1 bg-transparent border-none outline-none text-sm text-slate-700 placeholder:text-slate-400"
                />
                <button 
                  onClick={handleSendMessage}
                  disabled={isChatting || !chatInput.trim()}
                  className="w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center disabled:opacity-50 hover:bg-blue-600 transition-all shrink-0"
                >
                  <Send size={16} className="-ml-0.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Chat Button */}
      {!isChatOpen && (
        <button 
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-full shadow-xl shadow-blue-200/50 flex items-center justify-center hover:scale-105 transition-transform z-50 animate-bounce cursor-pointer border-4 border-white"
        >
          <MessageSquare size={24} />
        </button>
      )}

      {/* API Key Modal */}
      <AnimatePresence>
        {showApiKeyModal && (
          <div className="fixed inset-0 z-[200] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-slate-100"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-xl flex items-center justify-center">
                  <Settings size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-800">Cấu hình AI</h3>
                  <p className="text-sm text-slate-500">Thiết lập Model & API Key</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="space-y-3">
                  <label className="text-sm font-bold text-slate-700 block">1. Chọn Model AI</label>
                  <div className="grid gap-2">
                    {[
                      { id: 'gemini-3-flash-preview', label: 'gemini-3-flash-preview (Default)' },
                      { id: 'gemini-3-pro-preview', label: 'gemini-3-pro-preview' },
                      { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash' }
                    ].map(model => (
                      <button
                        key={model.id}
                        onClick={() => setTempModel(model.id)}
                        className={cn(
                          "w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all flex items-center justify-between",
                          tempModel === model.id ? "border-blue-500 bg-blue-50 text-blue-700 shadow-sm" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                        )}
                      >
                        {model.label}
                        {tempModel === model.id && <CheckCircle2 size={18} className="text-blue-500" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-sm font-bold text-slate-700 block">2. Nhập API Key</label>
                  <input 
                    type="password"
                    value={tempApiKey}
                    onChange={e => setTempApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <AlertCircle size={14} className="text-orange-500" />
                    Chưa có Key? Mở <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline font-semibold">AI Studio</a>
                  </p>
                </div>

                <div className="space-y-2 mt-4">
                  <button 
                    onClick={handleSaveAIConfig}
                    className="w-full py-3.5 bg-blue-500 text-white rounded-xl font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-200"
                  >
                    Lưu Cấu Hình
                  </button>
                  {localStorage.getItem('gemini_api_key') && (
                    <button 
                      onClick={() => setShowApiKeyModal(false)}
                      className="w-full py-3 bg-white text-slate-500 rounded-xl font-semibold hover:bg-slate-50 transition-colors"
                    >
                      Đóng
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 z-[200] bg-white/60 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white p-8 rounded-3xl shadow-2xl flex flex-col items-center gap-4 border border-slate-100">
            <Loader2 className="animate-spin text-blue-500" size={48} />
            <p className="font-bold text-slate-800">SmartSheet AI đang xử lý...</p>
          </div>
        </div>
      )}
    </div>
  );
}
