export type User = {
  id: string;
  name: string;
  email: string;
  notificationsEnabled: boolean;
  createdAt: string;
};

export type Flashcard = {
  id: string;
  front: string;
  back: string;
};

export type Document = {
  id: string;
  title: string;
  content: string;
  summary: string;
  keyPoints: string[];
  flashcards: Flashcard[];
  createdAt: string;
  quizId: string;
  questionCount: number;
  estimatedMinutes: number;
  sourceType: "pdf" | "text";
  generator: "gemini" | "openai" | "local";
  lastScorePct?: number | null;
};

export type Question = {
  id: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

export type Quiz = {
  id: string;
  documentId: string;
  questions: Question[];
};

export type Result = {
  id: string;
  quizId: string;
  documentId: string;
  documentTitle: string;
  score: number;
  total: number;
  durationSeconds: number;
  takenAt: string;
};

export type Stats = {
  totalDocuments: number;
  quizzesTaken: number;
  averageScore: number;
  bestScore: number;
  streakDays: number;
};

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
};
