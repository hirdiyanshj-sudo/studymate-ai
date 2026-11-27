export type UserRole = "student" | "admin";

export type TeachingMode =
  | "beginner"
  | "detailed"
  | "exam"
  | "quick_revision"
  | "numerical"
  | "interactive";

export type QuestionType =
  | "mcq"
  | "msq"
  | "short_answer"
  | "long_answer"
  | "numerical"
  | "competency"
  | "case_study"
  | "assertion_reason";

export type DifficultyLevel = "easy" | "medium" | "hard" | "mixed";

export type QuestionOrigin = "official" | "verified_imported" | "ai_generated";

export interface StudentProfile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role?: UserRole;
  email_verified?: boolean;
  education_level: string;
  class_or_semester: string;
  subjects: string[];
  exam_goals: string;
  daily_goal_minutes: number;
  preferred_teaching_mode: TeachingMode;
  theme_preference: "light" | "dark" | "system";
  study_streak: number;
  last_study_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Citation {
  sourceType: "study_material" | "external_web" | "knowledge_base" | "cbse_chapter";
  title: string;
  snippet: string;
  url?: string;
  materialId?: string;
  chapterId?: string;
  pageNumber?: number;
  similarity?: number;
}

export interface ChatSession {
  id: string;
  user_id: string;
  subject_name: string;
  teaching_mode: TeachingMode;
  material_id: string | null;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  user_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  teaching_mode: TeachingMode | null;
  citations: Citation[];
  check_question: string | null;
  metadata: {
    provider?: string;
    model?: string;
    usedFallback?: boolean;
    hasImage?: boolean;
    fileName?: string;
  };
  created_at: string;
}

export interface MaterialChunk {
  index: number;
  text: string;
  pageNumber?: number;
  chapterLabel?: string;
}

export interface StudyMaterial {
  id: string;
  user_id: string | null;
  subject_name: string;
  class_level?: string;
  is_system?: boolean;
  textbook_id?: string | null;
  chapter_id?: string | null;
  academic_year?: string;
  page_count?: number;
  source_url?: string;
  extraction_method?: string;
  title: string;
  file_name: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  extracted_text: string;
  chunks: MaterialChunk[];
  summary: string;
  short_notes: string;
  long_notes: string;
  formula_sheet: string;
  key_definitions: string;
  important_concepts: string;
  important_questions: string[];
  created_at: string;
}

export interface RubricStep {
  step: string;
  marks: number;
  keywords?: string[];
}

export interface QuestionItem {
  id: string;
  subject_name: string;
  class_level?: string;
  chapter_id?: string | null;
  chapter_name?: string;
  topic_name: string;
  question_type: QuestionType;
  difficulty: DifficultyLevel;
  prompt: string;
  options: string[];
  correct_answer: string | string[] | number;
  explanation: string;
  marks: number;
  source_reference?: string;
  question_origin?: QuestionOrigin;
  validation_status?: "verified" | "pending_review" | "rejected";
  rubric?: RubricStep[];
  model_answer?: string;
}

export interface SamplePaper {
  id: string;
  user_id: string | null;
  subject_name: string;
  class_level?: string;
  academic_year?: string;
  chapter_name?: string;
  topic_name: string;
  title: string;
  paper_type: "subject" | "topic" | "university" | "school" | "competitive" | "previous_year" | "custom";
  difficulty: DifficultyLevel;
  duration_minutes: number;
  total_marks: number;
  formats: QuestionType[];
  is_system: boolean;
  created_at: string;
  question_count?: number;
}

export interface QuizItem {
  id: string;
  user_id: string | null;
  subject_name: string;
  class_level?: string;
  topic_name: string;
  title: string;
  quiz_mode: "daily" | "subject" | "topic" | "random" | "difficulty" | "ai_generated" | "timed" | "practice";
  difficulty: DifficultyLevel;
  time_limit_seconds: number;
  total_questions: number;
  is_system: boolean;
  created_at: string;
}

export interface QuizAttempt {
  id: string;
  user_id: string;
  quiz_id: string;
  subject_name: string;
  topic_name: string;
  score: number;
  max_score: number;
  percentage: number;
  correct_count: number;
  incorrect_count: number;
  time_taken_seconds: number;
  status: "in_progress" | "completed";
  weak_topics: string[];
  completed_at: string;
}

export interface TestAttempt {
  id: string;
  user_id: string;
  sample_paper_id: string | null;
  attempt_type: "sample_paper" | "revision_test";
  title: string;
  subject_name: string;
  score: number;
  max_score: number;
  percentage: number;
  correct_count: number;
  incorrect_count: number;
  time_taken_seconds: number;
  status: "in_progress" | "submitted";
  analysis: {
    strengths?: string[];
    weakTopics?: string[];
    recommendations?: string[];
  };
  started_at: string;
  submitted_at: string | null;
}

export interface Flashcard {
  id: string;
  user_id: string;
  subject_name: string;
  deck_name: string;
  front: string;
  back: string;
  hint: string;
  status: "known" | "need_revision";
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  next_review_at: string;
  last_reviewed_at: string | null;
  created_at: string;
}

export interface StudySession {
  id: string;
  user_id: string;
  subject_name: string;
  topic_name: string;
  duration_minutes: number;
  session_type: "focus" | "tutor" | "quiz" | "revision" | "flashcards" | "reading";
  notes: string;
  started_at: string;
  ended_at: string;
}

export interface StudyGoal {
  id: string;
  user_id: string;
  title: string;
  subject_name: string;
  target_minutes: number;
  scheduled_date: string;
  start_time: string;
  goal_type: "daily" | "weekly" | "exam_prep" | "revision_reminder";
  exam_date: string | null;
  is_completed: boolean;
  created_at: string;
}

export interface ProgressReport {
  id: string;
  user_id: string;
  summary: string;
  strengths: string[];
  weak_subjects: string[];
  weak_topics: string[];
  repeated_mistakes: string[];
  consistency_note: string;
  recommendations: string[];
  metrics_snapshot: Record<string, unknown>;
  created_at: string;
}

export interface Textbook {
  id: string;
  class_level: string;
  subject_name: string;
  title: string;
  publisher: string;
  academic_year: string;
  edition: string;
  source_url: string;
  license_note: string;
  is_verified: boolean;
  created_at: string;
}

export interface ChapterItem {
  id: string;
  textbook_id: string;
  class_level: string;
  subject_name: string;
  chapter_number: number;
  title: string;
  topics: string[];
  notes: string;
  exercises: Array<{ question: string; marks?: number; difficulty?: string }>;
  solutions: Array<{ question: string; solution: string }>;
  page_range: string;
  source_url: string;
  created_at: string;
}

export interface AIUsageLog {
  id: string;
  user_id: string | null;
  endpoint: string;
  provider: string;
  model: string;
  status: string;
  prompt_chars: number;
  response_chars: number;
  latency_ms: number;
  error_message: string;
  created_at: string;
}

export interface AcademicSession {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  created_at: string;
}
