export interface Subject {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface Question {
  id: string;
  subjectId: string;
  content: string;
  type: 'multiple-choice' | 'essay';
  options?: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface Session {
  id: string;
  subjectId: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  timeSpent: number; // in seconds
  date: string;
}

export interface AppData {
  subjects: Subject[];
  questions: Question[];
  sessions: Session[];
  settings: {
    theme: 'light' | 'dark';
    soundEnabled: boolean;
    autoSave: boolean;
    apiKey?: string;
  };
}

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'math', name: 'Toán học', icon: 'Calculator', color: 'bg-blue-500' },
  { id: 'literature', name: 'Ngữ văn', icon: 'BookOpen', color: 'bg-orange-500' },
  { id: 'english', name: 'Tiếng Anh', icon: 'Languages', color: 'bg-purple-500' },
  { id: 'physics', name: 'Vật lý', icon: 'Zap', color: 'bg-yellow-500' },
  { id: 'chemistry', name: 'Hóa học', icon: 'FlaskConical', color: 'bg-emerald-500' },
  { id: 'biology', name: 'Sinh học', icon: 'Dna', color: 'bg-pink-500' },
];
