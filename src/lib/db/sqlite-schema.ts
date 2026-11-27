import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

let dbInstance: DatabaseSync | null = null;

export function getSqliteDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = path.join(dataDir, "studymate.db");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      verification_expires_at TEXT,
      auth_provider TEXT NOT NULL DEFAULT 'credentials',
      reset_token TEXT,
      reset_token_expires_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS academic_sessions (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      start_date TEXT,
      end_date TEXT,
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS textbooks (
      id TEXT PRIMARY KEY,
      class_level TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      title TEXT NOT NULL,
      publisher TEXT NOT NULL DEFAULT 'NCERT',
      academic_year TEXT NOT NULL DEFAULT '2025-26',
      edition TEXT NOT NULL DEFAULT 'Latest Edition',
      source_url TEXT NOT NULL DEFAULT '',
      license_note TEXT NOT NULL DEFAULT 'Official NCERT / Open Educational Link',
      is_verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chapters (
      id TEXT PRIMARY KEY,
      textbook_id TEXT NOT NULL REFERENCES textbooks(id) ON DELETE CASCADE,
      class_level TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      chapter_number INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      topics TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      exercises TEXT NOT NULL DEFAULT '[]',
      solutions TEXT NOT NULL DEFAULT '[]',
      page_range TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS document_embeddings (
      id TEXT PRIMARY KEY,
      material_id TEXT REFERENCES study_materials(id) ON DELETE CASCADE,
      chapter_id TEXT REFERENCES chapters(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      class_level TEXT NOT NULL DEFAULT 'All Classes',
      subject_name TEXT NOT NULL DEFAULT 'General Studies',
      chapter_label TEXT NOT NULL DEFAULT '',
      page_number INTEGER NOT NULL DEFAULT 1,
      chunk_index INTEGER NOT NULL DEFAULT 0,
      chunk_text TEXT NOT NULL,
      embedding TEXT NOT NULL DEFAULT '[]',
      embedding_model TEXT NOT NULL DEFAULT 'tfidf-fallback',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chapter_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      chapter_id TEXT REFERENCES chapters(id) ON DELETE CASCADE,
      class_level TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      chapter_name TEXT NOT NULL,
      completion_percent INTEGER NOT NULL DEFAULT 0,
      accuracy_percent REAL NOT NULL DEFAULT 0,
      last_studied_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      endpoint TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'success',
      prompt_chars INTEGER NOT NULL DEFAULT 0,
      response_chars INTEGER NOT NULL DEFAULT 0,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      education_level TEXT NOT NULL DEFAULT 'Undergraduate',
      class_or_semester TEXT NOT NULL DEFAULT 'Semester 3',
      subjects TEXT NOT NULL DEFAULT '["Mathematics","Physics","Computer Science"]',
      exam_goals TEXT NOT NULL DEFAULT 'Master core concepts and score 90%+ in finals',
      daily_goal_minutes INTEGER NOT NULL DEFAULT 120,
      preferred_teaching_mode TEXT NOT NULL DEFAULT 'detailed',
      theme_preference TEXT NOT NULL DEFAULT 'system',
      study_streak INTEGER NOT NULL DEFAULT 0,
      last_study_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'STEM',
      color TEXT NOT NULL DEFAULT '#4F46E5',
      description TEXT NOT NULL DEFAULT '',
      is_system INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS topics (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'medium',
      mastery_percent INTEGER NOT NULL DEFAULT 0,
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
      subject_name TEXT NOT NULL DEFAULT 'General Studies',
      teaching_mode TEXT NOT NULL DEFAULT 'detailed',
      material_id TEXT,
      title TEXT NOT NULL DEFAULT 'New Study Session',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      teaching_mode TEXT,
      citations TEXT NOT NULL DEFAULT '[]',
      check_question TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_materials (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
      subject_name TEXT NOT NULL DEFAULT 'General Studies',
      class_level TEXT NOT NULL DEFAULT 'All Classes',
      is_system INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      storage_path TEXT NOT NULL,
      extracted_text TEXT NOT NULL DEFAULT '',
      chunks TEXT NOT NULL DEFAULT '[]',
      summary TEXT NOT NULL DEFAULT '',
      short_notes TEXT NOT NULL DEFAULT '',
      long_notes TEXT NOT NULL DEFAULT '',
      formula_sheet TEXT NOT NULL DEFAULT '',
      key_definitions TEXT NOT NULL DEFAULT '',
      important_concepts TEXT NOT NULL DEFAULT '',
      important_questions TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sample_papers (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
      subject_name TEXT NOT NULL,
      class_level TEXT NOT NULL DEFAULT 'All Classes',
      topic_name TEXT NOT NULL DEFAULT 'Mixed Topics',
      title TEXT NOT NULL,
      paper_type TEXT NOT NULL DEFAULT 'custom',
      difficulty TEXT NOT NULL DEFAULT 'medium',
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      total_marks INTEGER NOT NULL DEFAULT 50,
      formats TEXT NOT NULL DEFAULT '["mcq","short_answer","numerical"]',
      is_system INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
      topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
      sample_paper_id TEXT REFERENCES sample_papers(id) ON DELETE CASCADE,
      quiz_id TEXT,
      subject_name TEXT NOT NULL,
      topic_name TEXT NOT NULL,
      question_type TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'medium',
      prompt TEXT NOT NULL,
      options TEXT NOT NULL DEFAULT '[]',
      correct_answer TEXT NOT NULL,
      explanation TEXT NOT NULL DEFAULT '',
      marks INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quizzes (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
      subject_name TEXT NOT NULL,
      class_level TEXT NOT NULL DEFAULT 'All Classes',
      topic_name TEXT NOT NULL DEFAULT 'General',
      title TEXT NOT NULL,
      quiz_mode TEXT NOT NULL DEFAULT 'subject',
      difficulty TEXT NOT NULL DEFAULT 'medium',
      time_limit_seconds INTEGER NOT NULL DEFAULT 0,
      total_questions INTEGER NOT NULL DEFAULT 5,
      is_system INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
      subject_name TEXT NOT NULL,
      topic_name TEXT NOT NULL DEFAULT 'General',
      score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 0,
      percentage REAL NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      incorrect_count INTEGER NOT NULL DEFAULT 0,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      weak_topics TEXT NOT NULL DEFAULT '[]',
      completed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS test_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sample_paper_id TEXT REFERENCES sample_papers(id) ON DELETE CASCADE,
      attempt_type TEXT NOT NULL DEFAULT 'sample_paper',
      title TEXT NOT NULL,
      subject_name TEXT NOT NULL,
      score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 0,
      percentage REAL NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      incorrect_count INTEGER NOT NULL DEFAULT 0,
      time_taken_seconds INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'in_progress',
      analysis TEXT NOT NULL DEFAULT '{}',
      started_at TEXT NOT NULL,
      submitted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS student_answers (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      quiz_attempt_id TEXT REFERENCES quiz_attempts(id) ON DELETE CASCADE,
      test_attempt_id TEXT REFERENCES test_attempts(id) ON DELETE CASCADE,
      subject_name TEXT NOT NULL,
      topic_name TEXT NOT NULL,
      submitted_answer TEXT,
      is_correct INTEGER NOT NULL DEFAULT 0,
      marks_awarded REAL NOT NULL DEFAULT 0,
      max_marks REAL NOT NULL DEFAULT 1,
      ai_feedback TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revision_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_name TEXT NOT NULL,
      topic_name TEXT NOT NULL,
      revision_type TEXT NOT NULL DEFAULT 'daily',
      accuracy_percent REAL NOT NULL DEFAULT 0,
      questions_count INTEGER NOT NULL DEFAULT 0,
      next_review_at TEXT NOT NULL,
      interval_days INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS flashcards (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_name TEXT NOT NULL,
      deck_name TEXT NOT NULL DEFAULT 'General Deck',
      front TEXT NOT NULL,
      back TEXT NOT NULL,
      hint TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'need_revision',
      ease_factor REAL NOT NULL DEFAULT 2.5,
      interval_days INTEGER NOT NULL DEFAULT 1,
      repetitions INTEGER NOT NULL DEFAULT 0,
      next_review_at TEXT NOT NULL,
      last_reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject_name TEXT NOT NULL,
      topic_name TEXT NOT NULL DEFAULT '',
      duration_minutes INTEGER NOT NULL DEFAULT 25,
      session_type TEXT NOT NULL DEFAULT 'focus',
      notes TEXT NOT NULL DEFAULT '',
      started_at TEXT NOT NULL,
      ended_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_goals (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      subject_name TEXT NOT NULL DEFAULT 'General Studies',
      target_minutes INTEGER NOT NULL DEFAULT 60,
      scheduled_date TEXT NOT NULL,
      start_time TEXT NOT NULL DEFAULT '09:00',
      goal_type TEXT NOT NULL DEFAULT 'daily',
      exam_date TEXT,
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS progress_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      summary TEXT NOT NULL,
      strengths TEXT NOT NULL DEFAULT '[]',
      weak_subjects TEXT NOT NULL DEFAULT '[]',
      weak_topics TEXT NOT NULL DEFAULT '[]',
      repeated_mistakes TEXT NOT NULL DEFAULT '[]',
      consistency_note TEXT NOT NULL DEFAULT '',
      recommendations TEXT NOT NULL DEFAULT '[]',
      metrics_snapshot TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing local SQLite databases
  const ensureColumn = (table: string, col: string, ddl: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl};`);
    }
  };
  ensureColumn("users", "role", "role TEXT NOT NULL DEFAULT 'student'");
  ensureColumn("users", "email_verified", "email_verified INTEGER NOT NULL DEFAULT 0");
  ensureColumn("users", "verification_token", "verification_token TEXT");
  ensureColumn("users", "verification_expires_at", "verification_expires_at TEXT");

  ensureColumn("sample_papers", "class_level", "class_level TEXT NOT NULL DEFAULT 'All Classes'");
  ensureColumn("sample_papers", "academic_year", "academic_year TEXT NOT NULL DEFAULT '2025-26'");
  ensureColumn("sample_papers", "chapter_name", "chapter_name TEXT NOT NULL DEFAULT 'Complete Syllabus'");

  ensureColumn("quizzes", "class_level", "class_level TEXT NOT NULL DEFAULT 'All Classes'");

  ensureColumn("study_materials", "class_level", "class_level TEXT NOT NULL DEFAULT 'All Classes'");
  ensureColumn("study_materials", "is_system", "is_system INTEGER NOT NULL DEFAULT 0");
  ensureColumn("study_materials", "textbook_id", "textbook_id TEXT");
  ensureColumn("study_materials", "chapter_id", "chapter_id TEXT");
  ensureColumn("study_materials", "academic_year", "academic_year TEXT NOT NULL DEFAULT '2025-26'");
  ensureColumn("study_materials", "page_count", "page_count INTEGER NOT NULL DEFAULT 1");
  ensureColumn("study_materials", "source_url", "source_url TEXT NOT NULL DEFAULT ''");
  ensureColumn("study_materials", "extraction_method", "extraction_method TEXT NOT NULL DEFAULT 'text'");

  ensureColumn("questions", "class_level", "class_level TEXT NOT NULL DEFAULT 'All Classes'");
  ensureColumn("questions", "chapter_id", "chapter_id TEXT");
  ensureColumn("questions", "chapter_name", "chapter_name TEXT NOT NULL DEFAULT ''");
  ensureColumn("questions", "source_reference", "source_reference TEXT NOT NULL DEFAULT ''");
  ensureColumn("questions", "question_origin", "question_origin TEXT NOT NULL DEFAULT 'verified_imported'");
  ensureColumn("questions", "validation_status", "validation_status TEXT NOT NULL DEFAULT 'verified'");
  ensureColumn("questions", "rubric", "rubric TEXT NOT NULL DEFAULT '[]'");
  ensureColumn("questions", "model_answer", "model_answer TEXT NOT NULL DEFAULT ''");

  ensureColumn("student_answers", "rubric_breakdown", "rubric_breakdown TEXT NOT NULL DEFAULT '[]'");
  ensureColumn("student_answers", "needs_manual_review", "needs_manual_review INTEGER NOT NULL DEFAULT 0");
  ensureColumn("student_answers", "manual_review_status", "manual_review_status TEXT NOT NULL DEFAULT 'none'");
  ensureColumn("student_answers", "manual_score", "manual_score REAL");
  ensureColumn("student_answers", "reviewer_notes", "reviewer_notes TEXT NOT NULL DEFAULT ''");

  // Allow NULL user_id for system Class 1-12 study_materials on pre-existing DBs
  const matCols = db.prepare("PRAGMA table_info(study_materials)").all() as Array<{ name: string; notnull: number }>;
  const uidCol = matCols.find((c) => c.name === "user_id");
  if (uidCol && uidCol.notnull === 1) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE study_materials_new (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
        subject_id TEXT REFERENCES subjects(id) ON DELETE SET NULL,
        subject_name TEXT NOT NULL DEFAULT 'General Studies',
        class_level TEXT NOT NULL DEFAULT 'All Classes',
        is_system INTEGER NOT NULL DEFAULT 0,
        title TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_type TEXT NOT NULL,
        file_size INTEGER NOT NULL DEFAULT 0,
        storage_path TEXT NOT NULL,
        extracted_text TEXT NOT NULL DEFAULT '',
        chunks TEXT NOT NULL DEFAULT '[]',
        summary TEXT NOT NULL DEFAULT '',
        short_notes TEXT NOT NULL DEFAULT '',
        long_notes TEXT NOT NULL DEFAULT '',
        formula_sheet TEXT NOT NULL DEFAULT '',
        key_definitions TEXT NOT NULL DEFAULT '',
        important_concepts TEXT NOT NULL DEFAULT '',
        important_questions TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );
      INSERT INTO study_materials_new SELECT id, user_id, subject_id, subject_name, class_level, is_system, title, file_name, file_type, file_size, storage_path, extracted_text, chunks, summary, short_notes, long_notes, formula_sheet, key_definitions, important_concepts, important_questions, created_at FROM study_materials;
      DROP TABLE study_materials;
      ALTER TABLE study_materials_new RENAME TO study_materials;
      PRAGMA foreign_keys = ON;
    `);
  }

  // Ensure seeded sample papers & demo student are aligned to 1st–12th Class
  db.prepare("UPDATE sample_papers SET class_level = 'Class 12', paper_type = 'school', title = '12th Class Mathematics — Calculus & Determinants Practice Paper' WHERE id = '11111111-1111-4111-8111-111111111101'").run();
  db.prepare("UPDATE sample_papers SET class_level = 'Class 11', title = '11th & 12th Class Physics Practice Paper — Mechanics & Fields' WHERE id = '11111111-1111-4111-8111-111111111102'").run();
  db.prepare("UPDATE sample_papers SET class_level = 'Class 12', title = '12th Class Computer Science & Algorithms — Board & Olympiad Paper' WHERE id = '11111111-1111-4111-8111-111111111103'").run();
  db.prepare("UPDATE sample_papers SET class_level = 'Class 12', title = '12th Class Computer Science (SQL & DBMS) Sample Paper' WHERE id = '11111111-1111-4111-8111-111111111104'").run();
  db.prepare("UPDATE quizzes SET class_level = 'Class 12' WHERE id IN ('22222222-2222-4222-8222-222222222201','22222222-2222-4222-8222-222222222202') AND class_level = 'All Classes'").run();
  db.prepare("UPDATE quizzes SET class_level = 'Class 11' WHERE id IN ('22222222-2222-4222-8222-222222222203','22222222-2222-4222-8222-222222222204') AND class_level = 'All Classes'").run();
  db.prepare("UPDATE student_profiles SET education_level = 'Secondary School (9th–10th Class)', class_or_semester = 'Class 10', exam_goals = 'Score 95%+ in 10th Class CBSE Board Exams' WHERE email = 'demo@studymate.ai' AND class_or_semester = 'Semester 4'").run();

  dbInstance = db;
  return db;
}
