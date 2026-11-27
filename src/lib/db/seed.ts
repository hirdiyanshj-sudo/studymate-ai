import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { getSqliteDb } from "./sqlite-schema";
import { ensureSchoolSeeded } from "./school-seed";
import { ensureCbseLibrarySeeded } from "./cbse-library-seed";

export const SUBJECT_CATALOG = [
  { name: "Mathematics", slug: "mathematics", category: "STEM", color: "#4F46E5", topics: ["Calculus & Derivatives", "Linear Algebra", "Differential Equations", "Probability & Combinatorics", "Trigonometry"] },
  { name: "Physics", slug: "physics", category: "STEM", color: "#0EA5E9", topics: ["Classical Mechanics", "Electromagnetism", "Thermodynamics", "Quantum Mechanics", "Optics"] },
  { name: "Chemistry", slug: "chemistry", category: "STEM", color: "#10B981", topics: ["Atomic Structure", "Chemical Bonding", "Thermodynamics & Kinetics", "Organic Reaction Mechanisms", "Electrochemistry"] },
  { name: "Biology", slug: "biology", category: "Life Sciences", color: "#22C55E", topics: ["Cell Biology", "Genetics & DNA", "Human Physiology", "Ecology & Evolution", "Biochemistry"] },
  { name: "Computer Science", slug: "computer-science", category: "Technology", color: "#8B5CF6", topics: ["Operating Systems", "Computer Networks", "Computer Architecture", "Theory of Computation", "Software Engineering"] },
  { name: "Programming", slug: "programming", category: "Technology", color: "#6366F1", topics: ["Python Fundamentals", "Object-Oriented Programming", "Asynchronous JavaScript", "Memory & Pointers", "Recursion & Backtracking"] },
  { name: "Artificial Intelligence", slug: "artificial-intelligence", category: "Technology", color: "#EC4899", topics: ["Search & Heuristics", "Knowledge Representation", "NLP & Transformers", "Reinforcement Learning", "AI Ethics"] },
  { name: "Machine Learning", slug: "machine-learning", category: "Technology", color: "#F43F5E", topics: ["Linear & Logistic Regression", "Decision Trees & Ensembles", "Neural Networks & Backprop", "Model Evaluation & Bias-Variance", "Clustering & PCA"] },
  { name: "Data Structures", slug: "data-structures", category: "Technology", color: "#14B8A6", topics: ["Arrays & Linked Lists", "Stacks & Queues", "Trees & Binary Search Trees", "Graphs & Shortest Paths", "Dynamic Programming"] },
  { name: "DBMS", slug: "dbms", category: "Technology", color: "#F59E0B", topics: ["ER Modeling & Relational Algebra", "SQL Queries & Joins", "Normalization (1NF-BCNF)", "Transactions & ACID", "Indexing & B+ Trees"] },
  { name: "Statistics", slug: "statistics", category: "STEM", color: "#06B6D4", topics: ["Descriptive Statistics", "Probability Distributions", "Hypothesis Testing", "Regression Analysis", "Bayesian Inference"] },
  { name: "Economics", slug: "economics", category: "Social Sciences", color: "#EAB308", topics: ["Microeconomics & Elasticity", "Macroeconomics & GDP", "Monetary & Fiscal Policy", "Market Structures", "International Trade"] },
  { name: "History", slug: "history", category: "Humanities", color: "#D97706", topics: ["Ancient Civilizations", "Industrial Revolution", "Modern World History", "Constitutional Movements", "Cold War Era"] },
  { name: "Geography", slug: "geography", category: "Social Sciences", color: "#059669", topics: ["Plate Tectonics & Landforms", "Climatology & Monsoons", "Ocean Currents", "Human & Economic Geography", "GIS & Cartography"] },
  { name: "English", slug: "english", category: "Humanities", color: "#7C3AED", topics: ["Academic Writing & Rhetoric", "Reading Comprehension", "Grammar & Syntax", "Literary Analysis", "Critical Reasoning"] },
];

let seeded = false;

export function ensureSeeded(): void {
  if (seeded) return;
  const db = getSqliteDb();
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM subjects WHERE is_system = 1").get() as { cnt: number };
  if (countRow && countRow.cnt > 0) {
    ensureSchoolSeeded(db);
    ensureCbseLibrarySeeded(db);
    seeded = true;
    return;
  }

  const now = new Date().toISOString();

  // 1. Seed Subjects & Topics
  const insertSubject = db.prepare(
    "INSERT INTO subjects (id, user_id, name, slug, category, color, description, is_system, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, 1, ?)"
  );
  const insertTopic = db.prepare(
    "INSERT INTO topics (id, subject_id, user_id, name, difficulty, mastery_percent, is_completed, created_at) VALUES (?, ?, NULL, ?, ?, 0, 0, ?)"
  );

  const subjectIds: Record<string, string> = {};
  for (const subj of SUBJECT_CATALOG) {
    const sid = crypto.randomUUID();
    subjectIds[subj.name] = sid;
    insertSubject.run(sid, subj.name, subj.slug, subj.category, subj.color, `${subj.name} comprehensive academic curriculum`, now);
    for (const topicName of subj.topics) {
      insertTopic.run(crypto.randomUUID(), sid, topicName, "medium", now);
    }
  }

  // 2. Seed System Sample Papers + Questions
  const papers = [
    {
      id: "11111111-1111-4111-8111-111111111101",
      subject_name: "Mathematics",
      class_level: "Class 12",
      topic_name: "Calculus & Matrices",
      title: "12th Class Mathematics — Calculus & Determinants Practice Paper",
      paper_type: "school",
      difficulty: "medium",
      duration_minutes: 45,
      total_marks: 20,
      formats: ["mcq", "msq", "numerical", "short_answer"],
      questions: [
        {
          topic_name: "Calculus & Derivatives",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "What is the derivative of f(x) = x³ · eˣ with respect to x?",
          options: ["3x²eˣ", "x²eˣ(3 + x)", "x³eˣ + 3x", "3x² + eˣ"],
          correct_answer: "x²eˣ(3 + x)",
          explanation: "By the product rule: d/dx(x³eˣ) = 3x²eˣ + x³eˣ = x²eˣ(3 + x).",
          marks: 2,
        },
        {
          topic_name: "Linear Algebra",
          question_type: "numerical",
          difficulty: "medium",
          prompt: "Find the determinant of the 2×2 matrix A = [[5, 3], [2, 4]]. Enter the exact integer value.",
          options: [],
          correct_answer: "14",
          explanation: "det(A) = (5 × 4) - (3 × 2) = 20 - 6 = 14.",
          marks: 4,
        },
        {
          topic_name: "Linear Algebra",
          question_type: "msq",
          difficulty: "medium",
          prompt: "Which of the following statements are ALWAYS true for an invertible n×n matrix A?",
          options: [
            "det(A) ≠ 0",
            "All eigenvalues of A are non-zero",
            "A is necessarily symmetric",
            "The columns of A are linearly independent",
          ],
          correct_answer: ["det(A) ≠ 0", "All eigenvalues of A are non-zero", "The columns of A are linearly independent"],
          explanation: "An invertible matrix has non-zero determinant, linearly independent columns, and no zero eigenvalues. It does not need to be symmetric.",
          marks: 4,
        },
        {
          topic_name: "Calculus & Derivatives",
          question_type: "numerical",
          difficulty: "medium",
          prompt: "Evaluate the definite integral ∫₀² (3x² + 2x) dx. Enter the numeric result.",
          options: [],
          correct_answer: "12",
          explanation: "Antiderivative is x³ + x². Evaluating from 0 to 2: (2³ + 2²) - 0 = 8 + 4 = 12.",
          marks: 5,
        },
        {
          topic_name: "Differential Equations",
          question_type: "short_answer",
          difficulty: "hard",
          prompt: "State the integrating factor and general solution method for the first-order linear ODE dy/dx + P(x)y = Q(x).",
          options: [],
          correct_answer: "Integrating factor is e^(∫P(x)dx); multiply both sides by it and integrate to get y·IF = ∫Q(x)·IF dx + C.",
          explanation: "Multiplying by μ(x) = exp(∫P(x)dx) turns the left-hand side into d/dx[y·μ(x)], allowing direct integration.",
          marks: 5,
        },
      ],
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      subject_name: "Physics",
      class_level: "Class 11",
      topic_name: "Classical Mechanics & Electromagnetism",
      title: "11th & 12th Class Physics Practice Paper — Mechanics & Fields",
      paper_type: "competitive",
      difficulty: "hard",
      duration_minutes: 40,
      total_marks: 16,
      formats: ["mcq", "numerical", "short_answer"],
      questions: [
        {
          topic_name: "Classical Mechanics",
          question_type: "numerical",
          difficulty: "medium",
          prompt: "A projectile is launched at 20 m/s at an angle of 30° above horizontal (take g = 10 m/s²). Calculate the maximum height reached in meters.",
          options: [],
          correct_answer: "5",
          explanation: "H = (u² sin²θ) / (2g) = (400 × 0.25) / 20 = 100 / 20 = 5 m.",
          marks: 4,
        },
        {
          topic_name: "Electromagnetism",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "According to Faraday's Law, the induced EMF in a closed loop is directly proportional to:",
          options: [
            "Total magnetic flux through the loop",
            "Rate of change of magnetic flux through the loop",
            "Square of the magnetic field strength",
            "Resistance of the coil",
          ],
          correct_answer: "Rate of change of magnetic flux through the loop",
          explanation: "Faraday's law states ε = -N (dΦ_B / dt), proportional to the time rate of change of magnetic flux.",
          marks: 3,
        },
        {
          topic_name: "Thermodynamics",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "In an isothermal expansion of an ideal gas, which quantity remains constant?",
          options: ["Pressure", "Volume", "Internal Energy", "Entropy"],
          correct_answer: "Internal Energy",
          explanation: "For an ideal gas, internal energy U depends solely on temperature. Since T is constant in an isothermal process, ΔU = 0.",
          marks: 3,
        },
        {
          topic_name: "Quantum Mechanics",
          question_type: "short_answer",
          difficulty: "hard",
          prompt: "Explain the physical meaning of Heisenberg's Uncertainty Principle (Δx · Δp ≥ ħ/2).",
          options: [],
          correct_answer: "It is fundamentally impossible to simultaneously measure both the exact position and exact momentum of a quantum particle with arbitrary precision because particles behave as wave packets.",
          explanation: "Localizing a wave packet in position space requires superposing a wider range of wavenumbers (momenta), creating a fundamental trade-off.",
          marks: 6,
        },
      ],
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      subject_name: "Data Structures",
      class_level: "Class 12",
      topic_name: "Trees, Graphs & Complexity",
      title: "12th Class Computer Science & Algorithms — Board & Olympiad Paper",
      paper_type: "previous_year",
      difficulty: "medium",
      duration_minutes: 35,
      total_marks: 15,
      formats: ["mcq", "msq", "short_answer"],
      questions: [
        {
          topic_name: "Trees & Binary Search Trees",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "Which traversal of a Binary Search Tree yields its elements in ascending sorted order?",
          options: ["Preorder", "Inorder", "Postorder", "Level-order"],
          correct_answer: "Inorder",
          explanation: "Inorder traversal visits Left -> Root -> Right, which visits BST keys in strictly non-decreasing order.",
          marks: 3,
        },
        {
          topic_name: "Graphs & Shortest Paths",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "What is the time complexity of Dijkstra's algorithm using a binary min-heap on a graph with V vertices and E edges?",
          options: ["O(V²)", "O((V + E) log V)", "O(V · E)", "O(E log E²)"],
          correct_answer: "O((V + E) log V)",
          explanation: "Each vertex extraction and edge relaxation uses binary heap operations costing O(log V), yielding O((V + E) log V).",
          marks: 4,
        },
        {
          topic_name: "Dynamic Programming",
          question_type: "msq",
          difficulty: "medium",
          prompt: "Which two properties must a problem satisfy to be effectively solved with Dynamic Programming?",
          options: [
            "Optimal Substructure",
            "Overlapping Subproblems",
            "Greedy Choice Property only",
            "Planar Graph Structure",
          ],
          correct_answer: ["Optimal Substructure", "Overlapping Subproblems"],
          explanation: "DP relies on optimal substructure (optimal solution built from optimal sub-solutions) and overlapping subproblems (memoizing repeated sub-calls).",
          marks: 4,
        },
        {
          topic_name: "Arrays & Linked Lists",
          question_type: "short_answer",
          difficulty: "medium",
          prompt: "Compare time complexities of random access and middle insertion in a dynamic array vs. a doubly linked list.",
          options: [],
          correct_answer: "Dynamic array has O(1) random access and O(n) middle insertion (due to shifting); doubly linked list has O(n) random access and O(1) insertion once the node pointer is known.",
          explanation: "Contiguous memory gives arrays O(1) indexing, whereas pointer-based lists enable O(1) relinking without shifting elements.",
          marks: 4,
        },
      ],
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      subject_name: "DBMS",
      class_level: "Class 12",
      topic_name: "SQL, Normalization & Transactions",
      title: "12th Class Computer Science (SQL & DBMS) Sample Paper",
      paper_type: "school",
      difficulty: "easy",
      duration_minutes: 30,
      total_marks: 12,
      formats: ["mcq", "short_answer"],
      questions: [
        {
          topic_name: "Normalization (1NF-BCNF)",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "A table in 2NF is in 3NF if and only if:",
          options: [
            "It has no repeating groups",
            "It has no partial dependencies",
            "It has no transitive dependencies of non-prime attributes on a candidate key",
            "Every determinant is a superkey",
          ],
          correct_answer: "It has no transitive dependencies of non-prime attributes on a candidate key",
          explanation: "3NF eliminates transitive dependencies of non-prime attributes on candidate keys (while BCNF requires every determinant to be a superkey).",
          marks: 3,
        },
        {
          topic_name: "Transactions & ACID",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "In ACID properties of database transactions, what does 'I' stand for?",
          options: ["Integrity", "Isolation", "Indexing", "Idempotency"],
          correct_answer: "Isolation",
          explanation: "ACID stands for Atomicity, Consistency, Isolation, and Durability.",
          marks: 3,
        },
        {
          topic_name: "SQL Queries & Joins",
          question_type: "short_answer",
          difficulty: "medium",
          prompt: "Explain the difference between INNER JOIN and LEFT OUTER JOIN in SQL.",
          options: [],
          correct_answer: "INNER JOIN returns only rows with matching keys in both tables; LEFT OUTER JOIN returns all rows from the left table and matched rows from the right table (or NULL if no match).",
          explanation: "OUTER joins preserve unmatched rows from one or both sides, filling missing columns with NULL.",
          marks: 6,
        },
      ],
    },
  ];

  const insertPaper = db.prepare(
    "INSERT INTO sample_papers (id, user_id, subject_id, subject_name, class_level, topic_name, title, paper_type, difficulty, duration_minutes, total_marks, formats, is_system, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)"
  );
  const insertQuestion = db.prepare(
    "INSERT INTO questions (id, user_id, subject_id, topic_id, sample_paper_id, quiz_id, subject_name, topic_name, question_type, difficulty, prompt, options, correct_answer, explanation, marks, created_at) VALUES (?, NULL, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );

  for (const p of papers) {
    const sid = subjectIds[p.subject_name] ?? null;
    insertPaper.run(
      p.id,
      sid,
      p.subject_name,
      p.class_level,
      p.topic_name,
      p.title,
      p.paper_type,
      p.difficulty,
      p.duration_minutes,
      p.total_marks,
      JSON.stringify(p.formats),
      now
    );
    for (const q of p.questions) {
      insertQuestion.run(
        crypto.randomUUID(),
        sid,
        p.id,
        null,
        p.subject_name,
        q.topic_name,
        q.question_type,
        q.difficulty,
        q.prompt,
        JSON.stringify(q.options),
        JSON.stringify(q.correct_answer),
        q.explanation,
        q.marks,
        now
      );
    }
  }

  // 3. Seed System Quizzes + Questions
  const quizzes = [
    {
      id: "22222222-2222-4222-8222-222222222201",
      subject_name: "Mathematics",
      topic_name: "Calculus & Probability",
      title: "Daily Challenge: Calculus & Probability Sprint",
      quiz_mode: "daily",
      difficulty: "medium",
      time_limit_seconds: 300,
      questions: [
        {
          topic_name: "Calculus & Derivatives",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "What is lim(x→0) [sin(5x) / x]?",
          options: ["0", "1", "5", "Undefined"],
          correct_answer: "5",
          explanation: "Using lim(u→0) sin(u)/u = 1, rewrite as 5 · lim(x→0) sin(5x)/(5x) = 5.",
          marks: 1,
        },
        {
          topic_name: "Probability & Combinatorics",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Two fair 6-sided dice are rolled. What is the probability that their sum equals 7?",
          options: ["1/12", "1/6", "7/36", "1/9"],
          correct_answer: "1/6",
          explanation: "There are 6 favorable outcomes: (1,6),(2,5),(3,4),(4,3),(5,2),(6,1) out of 36 total = 6/36 = 1/6.",
          marks: 1,
        },
        {
          topic_name: "Linear Algebra",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "If A is a 3×3 matrix with det(A) = 4, what is det(2A)?",
          options: ["8", "12", "32", "64"],
          correct_answer: "32",
          explanation: "For an n×n matrix, det(kA) = kⁿ det(A). Here 2³ × 4 = 8 × 4 = 32.",
          marks: 1,
        },
        {
          topic_name: "Calculus & Derivatives",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "What is the derivative of ln(x² + 1)?",
          options: ["1 / (x² + 1)", "2x / (x² + 1)", "2x · ln(x² + 1)", "x / (x² + 1)"],
          correct_answer: "2x / (x² + 1)",
          explanation: "By the chain rule: d/dx ln(u) = u'/u = 2x / (x² + 1).",
          marks: 1,
        },
      ],
    },
    {
      id: "22222222-2222-4222-8222-222222222202",
      subject_name: "Machine Learning",
      topic_name: "Core ML & Neural Networks",
      title: "Machine Learning Essentials Quiz",
      quiz_mode: "subject",
      difficulty: "medium",
      time_limit_seconds: 360,
      questions: [
        {
          topic_name: "Model Evaluation & Bias-Variance",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "A model achieves 99% accuracy on training data but 62% on validation data. This is a classic sign of:",
          options: ["Underfitting (High Bias)", "Overfitting (High Variance)", "Data Leakage only", "Optimal Generalization"],
          correct_answer: "Overfitting (High Variance)",
          explanation: "A large gap between training performance and validation performance indicates the model memorized noise (high variance / overfitting).",
          marks: 1,
        },
        {
          topic_name: "Linear & Logistic Regression",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Which activation function maps any real-valued number into the range (0, 1) for binary classification?",
          options: ["ReLU", "Sigmoid", "Tanh", "Leaky ReLU"],
          correct_answer: "Sigmoid",
          explanation: "σ(z) = 1 / (1 + e⁻ᶻ) outputs values strictly between 0 and 1, interpretable as probabilities.",
          marks: 1,
        },
        {
          topic_name: "Decision Trees & Ensembles",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Random Forest reduces variance compared to a single decision tree primarily through:",
          options: [
            "Bagging and random feature subsampling",
            "Gradient boosting on residuals",
            "L1 regularization of weights",
            "Removing all leaf nodes",
          ],
          correct_answer: "Bagging and random feature subsampling",
          explanation: "Bootstrap aggregation (bagging) + random subset of features at each split decorrelates trees and reduces variance.",
          marks: 1,
        },
        {
          topic_name: "Clustering & PCA",
          question_type: "mcq",
          difficulty: "hard",
          prompt: "Principal Component Analysis (PCA) finds orthogonal axes that maximize:",
          options: ["Classification margin", "Projected variance", "K-means inertia", "Cross-entropy loss"],
          correct_answer: "Projected variance",
          explanation: "PCA projects high-dimensional data onto eigenvectors of the covariance matrix corresponding to the largest eigenvalues (maximum variance).",
          marks: 1,
        },
      ],
    },
    {
      id: "22222222-2222-4222-8222-222222222203",
      subject_name: "Chemistry",
      topic_name: "Atomic Structure & Bonding",
      title: "Chemistry Quick Concept Check",
      quiz_mode: "topic",
      difficulty: "easy",
      time_limit_seconds: 0,
      questions: [
        {
          topic_name: "Chemical Bonding",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "What is the hybridization of the central carbon atom in methane (CH₄)?",
          options: ["sp", "sp²", "sp³", "dsp²"],
          correct_answer: "sp³",
          explanation: "Carbon forms 4 sigma bonds with tetrahedral geometry (109.5°), corresponding to sp³ hybridization.",
          marks: 1,
        },
        {
          topic_name: "Atomic Structure",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "Which quantum number determines the shape of an atomic orbital?",
          options: ["Principal (n)", "Azimuthal (l)", "Magnetic (m_l)", "Spin (m_s)"],
          correct_answer: "Azimuthal (l)",
          explanation: "The azimuthal (angular momentum) quantum number l defines subshell shape: s (l=0), p (l=1), d (l=2), f (l=3).",
          marks: 1,
        },
        {
          topic_name: "Electrochemistry",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "In a galvanic cell, oxidation always occurs at the:",
          options: ["Cathode", "Anode", "Salt bridge", "External load"],
          correct_answer: "Anode",
          explanation: "Remember 'An Ox, Red Cat': Oxidation occurs at the Anode, Reduction occurs at the Cathode.",
          marks: 1,
        },
      ],
    },
    {
      id: "22222222-2222-4222-8222-222222222204",
      subject_name: "Economics",
      topic_name: "Micro & Macroeconomics",
      title: "Economics Mastery Quiz",
      quiz_mode: "subject",
      difficulty: "medium",
      time_limit_seconds: 240,
      questions: [
        {
          topic_name: "Microeconomics & Elasticity",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "If price elasticity of demand is |Ed| > 1, demand is said to be:",
          options: ["Inelastic", "Unit elastic", "Elastic", "Perfectly inelastic"],
          correct_answer: "Elastic",
          explanation: "When % change in quantity demanded exceeds % change in price (|Ed| > 1), demand is elastic.",
          marks: 1,
        },
        {
          topic_name: "Macroeconomics & GDP",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "Which component is NOT included in the expenditure approach to GDP (C + I + G + NX)?",
          options: ["Household consumption", "Government purchases", "Transfer payments like pensions", "Net exports"],
          correct_answer: "Transfer payments like pensions",
          explanation: "Transfer payments are excluded because no current goods or services are produced in exchange.",
          marks: 1,
        },
        {
          topic_name: "Monetary & Fiscal Policy",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "To combat high inflation, a central bank typically conducts contractionary monetary policy by:",
          options: [
            "Lowering interest rates",
            "Buying government bonds",
            "Raising policy interest rates",
            "Reducing reserve requirements",
          ],
          correct_answer: "Raising policy interest rates",
          explanation: "Raising interest rates increases borrowing costs, cooling aggregate demand and inflationary pressure.",
          marks: 1,
        },
      ],
    },
  ];

  const insertQuiz = db.prepare(
    "INSERT INTO quizzes (id, user_id, subject_id, subject_name, topic_name, title, quiz_mode, difficulty, time_limit_seconds, total_questions, is_system, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)"
  );

  for (const qz of quizzes) {
    const sid = subjectIds[qz.subject_name] ?? null;
    insertQuiz.run(
      qz.id,
      sid,
      qz.subject_name,
      qz.topic_name,
      qz.title,
      qz.quiz_mode,
      qz.difficulty,
      qz.time_limit_seconds,
      qz.questions.length,
      now
    );
    for (const q of qz.questions) {
      insertQuestion.run(
        crypto.randomUUID(),
        sid,
        null,
        qz.id,
        qz.subject_name,
        q.topic_name,
        q.question_type,
        q.difficulty,
        q.prompt,
        JSON.stringify(q.options),
        JSON.stringify(q.correct_answer),
        q.explanation,
        q.marks,
        now
      );
    }
  }

  // 4. Seed Demo Student Account with realistic multi-day academic history
  const demoUserId = "99999999-9999-4999-8999-999999999999";
  const demoHash = bcrypt.hashSync("StudyMate123!", 10);
  db.prepare(
    "INSERT INTO users (id, email, password_hash, auth_provider, created_at, updated_at) VALUES (?, ?, ?, 'credentials', ?, ?)"
  ).run(demoUserId, "demo@studymate.ai", demoHash, now, now);

  const today = new Date().toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO student_profiles (id, user_id, name, email, education_level, class_or_semester, subjects, exam_goals, daily_goal_minutes, preferred_teaching_mode, theme_preference, study_streak, last_study_date, created_at, updated_at)
     VALUES (?, ?, 'Aarav Sharma', 'demo@studymate.ai', 'Secondary School (9th–10th Class)', 'Class 10', ?, 'Score 95%+ in 10th Class CBSE Board Exams', 150, 'detailed', 'system', 6, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    demoUserId,
    JSON.stringify(["Mathematics", "Physics", "Data Structures", "DBMS", "Machine Learning"]),
    today,
    now,
    now
  );

  // Seed demo study sessions across past 7 days
  const daysAgo = (d: number) => {
    const dt = new Date();
    dt.setDate(dt.getDate() - d);
    return dt.toISOString();
  };
  const dateAgo = (d: number) => daysAgo(d).slice(0, 10);

  const demoSessions = [
    { sub: "Mathematics", topic: "Eigenvalues & Eigenvectors", mins: 65, type: "focus", d: 6 },
    { sub: "Data Structures", topic: "Dynamic Programming on Trees", mins: 85, type: "tutor", d: 5 },
    { sub: "Physics", topic: "Faraday's Law & Induction", mins: 50, type: "quiz", d: 4 },
    { sub: "DBMS", topic: "BCNF & Conflict Serializability", mins: 70, type: "revision", d: 3 },
    { sub: "Machine Learning", topic: "Bias-Variance & Regularization", mins: 90, type: "focus", d: 2 },
    { sub: "Mathematics", topic: "Integration by Parts", mins: 60, type: "flashcards", d: 1 },
    { sub: "Data Structures", topic: "Dijkstra & Bellman-Ford", mins: 45, type: "focus", d: 0 },
  ];
  for (const s of demoSessions) {
    db.prepare(
      "INSERT INTO study_sessions (id, user_id, subject_name, topic_name, duration_minutes, session_type, notes, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(crypto.randomUUID(), demoUserId, s.sub, s.topic, s.mins, s.type, `Focused study block on ${s.topic}`, daysAgo(s.d), daysAgo(s.d));
  }

  // Seed demo quiz attempts & student answers so charts & revision recommender have genuine SQL rows
  const demoAttempts = [
    { qid: "22222222-2222-4222-8222-222222222201", sub: "Mathematics", top: "Calculus & Probability", score: 3, max: 4, pct: 75, ok: 3, bad: 1, d: 5, weak: ["Linear Algebra"] },
    { qid: "22222222-2222-4222-8222-222222222202", sub: "Machine Learning", top: "Core ML & Neural Networks", score: 4, max: 4, pct: 100, ok: 4, bad: 0, d: 3, weak: [] },
    { qid: "22222222-2222-4222-8222-222222222203", sub: "Chemistry", top: "Atomic Structure & Bonding", score: 2, max: 3, pct: 66.7, ok: 2, bad: 1, d: 2, weak: ["Electrochemistry"] },
    { qid: "22222222-2222-4222-8222-222222222201", sub: "Mathematics", top: "Calculus & Probability", score: 4, max: 4, pct: 100, ok: 4, bad: 0, d: 1, weak: [] },
  ];
  for (const a of demoAttempts) {
    db.prepare(
      "INSERT INTO quiz_attempts (id, user_id, quiz_id, subject_name, topic_name, score, max_score, percentage, correct_count, incorrect_count, time_taken_seconds, status, weak_topics, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 185, 'completed', ?, ?)"
    ).run(crypto.randomUUID(), demoUserId, a.qid, a.sub, a.top, a.score, a.max, a.pct, a.ok, a.bad, JSON.stringify(a.weak), daysAgo(a.d));
  }

  // Seed demo test attempt + incorrect student_answer for Revision Tests
  const demoTestAttemptId = crypto.randomUUID();
  db.prepare(
    "INSERT INTO test_attempts (id, user_id, sample_paper_id, attempt_type, title, subject_name, score, max_score, percentage, correct_count, incorrect_count, time_taken_seconds, status, analysis, started_at, submitted_at) VALUES (?, ?, ?, 'sample_paper', ?, 'Physics', 9, 16, 56.25, 2, 2, 1120, 'submitted', ?, ?, ?)"
  ).run(
    demoTestAttemptId,
    demoUserId,
    "11111111-1111-4111-8111-111111111102",
    "Competitive Physics Practice Paper — Mechanics & Fields",
    JSON.stringify({ strengths: ["Thermodynamics"], weakTopics: ["Classical Mechanics", "Quantum Mechanics"], recommendations: ["Practice projectile motion numericals and uncertainty principle derivations."] }),
    daysAgo(3),
    daysAgo(3)
  );

  // Grab a couple of seeded physics questions to link real student_answers
  const physQuestions = db
    .prepare("SELECT id, subject_name, topic_name, marks FROM questions WHERE sample_paper_id = ?")
    .all("11111111-1111-4111-8111-111111111102") as Array<{ id: string; subject_name: string; topic_name: string; marks: number }>;
  physQuestions.forEach((pq, idx) => {
    const isCorrect = idx === 1 || idx === 2 ? 1 : 0;
    db.prepare(
      "INSERT INTO student_answers (id, user_id, question_id, quiz_attempt_id, test_attempt_id, subject_name, topic_name, submitted_answer, is_correct, marks_awarded, max_marks, ai_feedback, created_at) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(
      crypto.randomUUID(),
      demoUserId,
      pq.id,
      demoTestAttemptId,
      pq.subject_name,
      pq.topic_name,
      JSON.stringify(isCorrect ? "Correct response" : "Incorrect attempt"),
      isCorrect,
      isCorrect ? pq.marks : 0,
      pq.marks,
      isCorrect ? "Well done! Concept applied accurately." : "Review core formula and step-by-step derivation.",
      daysAgo(3)
    );
  });

  // Seed demo flashcards
  const demoCards = [
    { sub: "Mathematics", deck: "Calculus Essentials", front: "What is the Fundamental Theorem of Calculus (Part 1)?", back: "If F(x) = ∫ₐˣ f(t) dt where f is continuous on [a,b], then F'(x) = f(x).", hint: "Connects differentiation and definite integration.", status: "known" },
    { sub: "Data Structures", deck: "Algorithms & Graphs", front: "Why does Dijkstra's algorithm fail with negative edge weights?", back: "Once a vertex is popped from the min-priority queue, Dijkstra assumes its shortest distance is finalized; a later negative edge can create a shorter path.", hint: "Greedy invariant breaks.", status: "need_revision" },
    { sub: "DBMS", deck: "Normalization", front: "Define Boyce-Codd Normal Form (BCNF).", back: "A relation R is in BCNF if for every non-trivial functional dependency X → Y, X is a superkey of R.", hint: "Stronger than 3NF.", status: "need_revision" },
    { sub: "Physics", deck: "Electromagnetism", front: "State Lenz's Law and its connection to energy conservation.", back: "The direction of induced current opposes the change in magnetic flux that produced it; otherwise energy would be created from nothing.", hint: "Sign in Faraday's Law.", status: "known" },
  ];
  for (const c of demoCards) {
    db.prepare(
      "INSERT INTO flashcards (id, user_id, subject_name, deck_name, front, back, hint, status, ease_factor, interval_days, repetitions, next_review_at, last_reviewed_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 2.5, 1, 1, ?, ?, ?)"
    ).run(crypto.randomUUID(), demoUserId, c.sub, c.deck, c.front, c.back, c.hint, c.status, now, now, now);
  }

  // Seed demo study goals
  const demoGoals = [
    { title: "Solve 10 Calculus integration problems", sub: "Mathematics", mins: 45, date: dateAgo(0), time: "10:00", type: "daily", done: 1 },
    { title: "Revise Dijkstra & Bellman-Ford edge cases", sub: "Data Structures", mins: 60, date: dateAgo(0), time: "16:00", type: "revision_reminder", done: 0 },
    { title: "Physics Mechanics Mock Paper", sub: "Physics", mins: 45, date: dateAgo(-1), time: "11:00", type: "exam_prep", done: 0 },
    { title: "DBMS Normalization (3NF vs BCNF) notes", sub: "DBMS", mins: 40, date: dateAgo(-2), time: "14:00", type: "weekly", done: 0 },
  ];
  for (const g of demoGoals) {
    db.prepare(
      "INSERT INTO study_goals (id, user_id, title, subject_name, target_minutes, scheduled_date, start_time, goal_type, exam_date, is_completed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)"
    ).run(crypto.randomUUID(), demoUserId, g.title, g.sub, g.mins, g.date, g.time, g.type, g.done, now);
  }

  ensureSchoolSeeded(db);
  ensureCbseLibrarySeeded(db);
  seeded = true;
}
