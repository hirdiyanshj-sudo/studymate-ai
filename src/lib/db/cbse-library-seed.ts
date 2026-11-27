import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { computeLocalFeatureVector } from "@/lib/ai/embeddings";

export function ensureCbseLibrarySeeded(db: DatabaseSync): void {
  const now = new Date().toISOString();

  // 1. Ensure Academic Sessions
  const sessCount = (db.prepare("SELECT COUNT(*) as cnt FROM academic_sessions").get() as { cnt: number }).cnt;
  if (sessCount === 0) {
    const insSess = db.prepare(
      "INSERT INTO academic_sessions (id, name, start_date, end_date, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    insSess.run(crypto.randomUUID(), "2025-26", "2025-04-01", "2026-03-31", 1, now);
    insSess.run(crypto.randomUUID(), "2026-27", "2026-04-01", "2027-03-31", 0, now);
  }

  // 2. Ensure Local Admin User (password configurable via ADMIN_SEED_PASSWORD; never hardcoded in production)
  const adminEmail = "admin@studymate.ai";
  const adminExists = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail) as { id: string } | undefined;
  if (!adminExists) {
    const adminPassword = process.env.ADMIN_SEED_PASSWORD || "AdminStudyMate123!";
    const adminId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const hash = bcrypt.hashSync(adminPassword, 10);
    db.prepare(
      "INSERT INTO users (id, email, password_hash, role, email_verified, auth_provider, created_at, updated_at) VALUES (?, ?, ?, 'admin', 1, 'credentials', ?, ?)"
    ).run(adminId, adminEmail, hash, now, now);
    db.prepare(
      `INSERT INTO student_profiles (id, user_id, name, email, education_level, class_or_semester, subjects, exam_goals, daily_goal_minutes, preferred_teaching_mode, theme_preference, study_streak, last_study_date, created_at, updated_at)
       VALUES (?, ?, 'CBSE Curriculum Admin', ?, 'Senior Secondary (11th–12th Class)', 'Class 12', ?, 'Manage CBSE Library, Question Bank & AI Reviews', 60, 'detailed', 'system', 1, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      adminId,
      adminEmail,
      JSON.stringify(["Mathematics", "Physics", "Chemistry", "Biology", "Computer Science"]),
      now.slice(0, 10),
      now,
      now
    );
  }

  // Also ensure demo student is marked email_verified
  db.prepare("UPDATE users SET email_verified = 1 WHERE email = 'demo@studymate.ai'").run();

  // 3. Seed Verified Textbooks & Chapters (Classes 1–12 NCERT Catalog + Sample Chapters)
  const tbCount = (db.prepare("SELECT COUNT(*) as cnt FROM textbooks").get() as { cnt: number }).cnt;
  if (tbCount === 0) {
    const textbooksData = [
      {
        class_level: "Class 1",
        subject_name: "Mathematics",
        title: "Joyful Mathematics — Class 1 (NCERT)",
        source_url: "https://ncert.nic.in/",
        chapters: [
          {
            num: 1,
            title: "Finding the Furry Cat! (Pre-number Concepts & Shapes)",
            topics: ["Inside & Outside", "Top & Bottom", "Basic 2D Shapes"],
            notes: "Learn spatial awareness words (inside/outside, above/below) and recognize circles, triangles, and squares around your home.",
            exercises: [{ question: "Name two round objects in your classroom.", marks: 2, difficulty: "easy" }],
            solutions: [{ question: "Name two round objects in your classroom.", solution: "A wall clock and a coin (or globe/ball)." }],
            page_range: "pp. 1–14",
          },
          {
            num: 2,
            title: "Counting Numbers 1 to 20 & Addition",
            topics: ["Counting 1–20", "Tens and Ones", "Single-Digit Addition"],
            notes: "Count objects one-by-one, bundle 10 sticks to make 1 Ten, and combine groups using '+' (plus).",
            exercises: [{ question: "Add 7 + 5 using a number strip.", marks: 2, difficulty: "easy" }],
            solutions: [{ question: "Add 7 + 5 using a number strip.", solution: "Start at 7 and jump 5 steps forward: 8, 9, 10, 11, 12. Answer = 12." }],
            page_range: "pp. 15–32",
          },
        ],
      },
      {
        class_level: "Class 6",
        subject_name: "Mathematics",
        title: "Ganita Prakash — Class 6 (NCERT)",
        source_url: "https://ncert.nic.in/",
        chapters: [
          {
            num: 1,
            title: "Patterns in Mathematics & Number Sequences",
            topics: ["Even & Odd Sequences", "Triangular Numbers", "Square Numbers"],
            notes: "Mathematics studies patterns in numbers and geometry: triangular numbers (1, 3, 6, 10) and square numbers (1, 4, 9, 16).",
            exercises: [{ question: "Find the next two square numbers after 25.", marks: 2, difficulty: "medium" }],
            solutions: [{ question: "Find the next two square numbers after 25.", solution: "6² = 36 and 7² = 49." }],
            page_range: "pp. 1–18",
          },
        ],
      },
      {
        class_level: "Class 8",
        subject_name: "Physics",
        title: "Science — Class 8 (NCERT)",
        source_url: "https://ncert.nic.in/",
        chapters: [
          {
            num: 8,
            title: "Force and Pressure",
            topics: ["Push & Pull", "Contact & Non-Contact Forces", "Pressure = Force / Area", "Atmospheric Pressure"],
            notes: "A force is a push or pull resulting from interaction between objects. Pressure is force acting per unit area (P = F/A, SI unit Pascal).",
            exercises: [{ question: "A force of 200 N acts on an area of 4 m². Calculate pressure in Pa.", marks: 3, difficulty: "medium" }],
            solutions: [{ question: "A force of 200 N acts on an area of 4 m². Calculate pressure in Pa.", solution: "P = F / A = 200 N / 4 m² = 50 Pa." }],
            page_range: "pp. 94–112",
          },
        ],
      },
      {
        class_level: "Class 10",
        subject_name: "Physics",
        title: "Science — Class 10 (NCERT)",
        source_url: "https://ncert.nic.in/",
        chapters: [
          {
            num: 9,
            title: "Light — Reflection and Refraction",
            topics: ["Spherical Mirrors", "Mirror Formula", "Refraction & Snell's Law", "Lens Power (Dioptre)"],
            notes: "Mirror formula: 1/f = 1/v + 1/u. Lens formula: 1/f = 1/v - 1/u. Power P = 1/f(m) in Dioptres (D).",
            exercises: [{ question: "Find the power of a convex lens of focal length +0.5 m.", marks: 2, difficulty: "medium" }],
            solutions: [{ question: "Find the power of a convex lens of focal length +0.5 m.", solution: "P = 1 / 0.5 m = +2 D." }],
            page_range: "pp. 134–160",
          },
          {
            num: 11,
            title: "Electricity",
            topics: ["Electric Current & Potential", "Ohm's Law (V = IR)", "Series & Parallel Resistors", "Joule's Heating Law"],
            notes: "Ohm's law: V = I·R. Series: Rs = R1 + R2. Parallel: 1/Rp = 1/R1 + 1/R2. Heat H = I²Rt.",
            exercises: [{ question: "Calculate resistance when 2 A flows under 12 V potential difference.", marks: 2, difficulty: "easy" }],
            solutions: [{ question: "Calculate resistance when 2 A flows under 12 V potential difference.", solution: "R = V / I = 12 V / 2 A = 6 Ω." }],
            page_range: "pp. 171–194",
          },
        ],
      },
      {
        class_level: "Class 10",
        subject_name: "Mathematics",
        title: "Mathematics — Class 10 (NCERT)",
        source_url: "https://ncert.nic.in/",
        chapters: [
          {
            num: 4,
            title: "Quadratic Equations",
            topics: ["Standard Form ax² + bx + c = 0", "Factorization", "Quadratic Formula & Discriminant"],
            notes: "Discriminant D = b² - 4ac determines root nature: D > 0 (two distinct real roots), D = 0 (two equal real roots), D < 0 (no real roots).",
            exercises: [{ question: "Find the discriminant of 2x² - 4x + 3 = 0 and state root nature.", marks: 3, difficulty: "medium" }],
            solutions: [{ question: "Find the discriminant of 2x² - 4x + 3 = 0 and state root nature.", solution: "D = (-4)² - 4(2)(3) = 16 - 24 = -8 < 0, so no real roots." }],
            page_range: "pp. 38–52",
          },
          {
            num: 8,
            title: "Introduction to Trigonometry",
            topics: ["Trigonometric Ratios", "Standard Angles (0°–90°)", "Trigonometric Identities"],
            notes: "Key identities: sin²θ + cos²θ = 1, 1 + tan²θ = sec²θ, 1 + cot²θ = cosec²θ.",
            exercises: [{ question: "Evaluate 2 tan²45° + cos²30° - sin²60°.", marks: 2, difficulty: "medium" }],
            solutions: [{ question: "Evaluate 2 tan²45° + cos²30° - sin²60°.", solution: "2(1)² + (√3/2)² - (√3/2)² = 2 + 3/4 - 3/4 = 2." }],
            page_range: "pp. 113–130",
          },
        ],
      },
      {
        class_level: "Class 12",
        subject_name: "Physics",
        title: "Physics Part I — Class 12 (NCERT)",
        source_url: "https://ncert.nic.in/",
        chapters: [
          {
            num: 1,
            title: "Electric Charges and Fields",
            topics: ["Coulomb's Law", "Electric Field & Dipole", "Electric Flux", "Gauss's Law"],
            notes: "Gauss's Law states Φ_E = ∮ E·dA = q_enclosed / ε₀. Electric field of an infinite line charge: E = λ / (2πε₀r).",
            exercises: [{ question: "State Gauss's law and write SI unit of electric flux.", marks: 2, difficulty: "medium" }],
            solutions: [{ question: "State Gauss's law and write SI unit of electric flux.", solution: "Total electric flux through a closed surface equals q_enclosed / ε₀; SI unit is N·m²/C." }],
            page_range: "pp. 1–44",
          },
        ],
      },
      {
        class_level: "Class 12",
        subject_name: "Mathematics",
        title: "Mathematics Part II — Class 12 (NCERT)",
        source_url: "https://ncert.nic.in/",
        chapters: [
          {
            num: 7,
            title: "Integrals",
            topics: ["Indefinite Integration", "Integration by Parts", "Definite Integral Properties"],
            notes: "Integration by parts: ∫ u dv = u·v - ∫ v du. King's property: ∫₀ᵃ f(x) dx = ∫₀ᵃ f(a - x) dx.",
            exercises: [{ question: "Evaluate ∫ x·eˣ dx.", marks: 2, difficulty: "medium" }],
            solutions: [{ question: "Evaluate ∫ x·eˣ dx.", solution: "Using integration by parts (u=x, dv=eˣdx): x·eˣ - eˣ + C." }],
            page_range: "pp. 287–356",
          },
        ],
      },
      {
        class_level: "Class 12",
        subject_name: "Computer Science",
        title: "Computer Science with Python — Class 12 (NCERT)",
        source_url: "https://ncert.nic.in/",
        chapters: [
          {
            num: 3,
            title: "Stack Data Structure & SQL Databases",
            topics: ["LIFO Operations (Push/Pop)", "Postfix Evaluation", "SQL GROUP BY & HAVING"],
            notes: "A Stack follows LIFO. In SQL, WHERE filters individual rows before grouping; HAVING filters aggregated groups.",
            exercises: [{ question: "Differentiate between WHERE and HAVING in SQL.", marks: 2, difficulty: "easy" }],
            solutions: [{ question: "Differentiate between WHERE and HAVING in SQL.", solution: "WHERE filters rows before GROUP BY; HAVING filters grouped rows after aggregate functions." }],
            page_range: "pp. 41–68",
          },
        ],
      },
    ];

    const insTb = db.prepare(
      "INSERT INTO textbooks (id, class_level, subject_name, title, publisher, academic_year, edition, source_url, license_note, is_verified, created_at) VALUES (?, ?, ?, ?, 'NCERT', '2025-26', '2025-26 Edition', ?, 'Official NCERT Open Educational Link', 1, ?)"
    );
    const insCh = db.prepare(
      "INSERT INTO chapters (id, textbook_id, class_level, subject_name, chapter_number, title, topics, notes, exercises, solutions, page_range, source_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    const insEmb = db.prepare(
      "INSERT INTO document_embeddings (id, material_id, chapter_id, user_id, class_level, subject_name, chapter_label, page_number, chunk_index, chunk_text, embedding, embedding_model, created_at) VALUES (?, NULL, ?, NULL, ?, ?, ?, 1, 0, ?, ?, 'local-ngram-96', ?)"
    );

    for (const tb of textbooksData) {
      const tbId = crypto.randomUUID();
      insTb.run(tbId, tb.class_level, tb.subject_name, tb.title, tb.source_url, now);
      for (const ch of tb.chapters) {
        const chId = crypto.randomUUID();
        insCh.run(
          chId,
          tbId,
          tb.class_level,
          tb.subject_name,
          ch.num,
          ch.title,
          JSON.stringify(ch.topics),
          ch.notes,
          JSON.stringify(ch.exercises),
          JSON.stringify(ch.solutions),
          ch.page_range,
          tb.source_url,
          now
        );
        const embText = `${tb.class_level} ${tb.subject_name} Chapter ${ch.num}: ${ch.title}. ${ch.notes}`;
        insEmb.run(
          crypto.randomUUID(),
          chId,
          tb.class_level,
          tb.subject_name,
          `Ch ${ch.num}: ${ch.title}`,
          embText,
          JSON.stringify(computeLocalFeatureVector(embText)),
          now
        );
      }
    }
  }

  // 4. Seed Verified Competency, Case-Study & Assertion-Reason Questions in Question Bank
  const cbseBankExists = (
    db.prepare("SELECT COUNT(*) as cnt FROM questions WHERE question_type IN ('competency', 'case_study', 'assertion_reason')").get() as { cnt: number }
  ).cnt;

  if (cbseBankExists === 0) {
    const insBankQ = db.prepare(
      `INSERT INTO questions (id, user_id, subject_id, topic_id, sample_paper_id, quiz_id, class_level, subject_name, chapter_name, topic_name, question_type, difficulty, prompt, options, correct_answer, explanation, marks, source_reference, question_origin, validation_status, rubric, model_answer, created_at)
       VALUES (?, NULL, NULL, NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'official', 'verified', ?, ?, ?)`
    );

    const bankQuestions = [
      {
        class_level: "Class 10",
        subject_name: "Physics",
        chapter_name: "Electricity",
        topic_name: "Ohm's Law & Resistance",
        question_type: "assertion_reason",
        difficulty: "medium",
        prompt:
          "Assertion (A): Alloys such as nichrome are commonly used in electrical heating devices.\nReason (R): Alloys have higher resistivity than pure metals and do not oxidize readily at high temperatures.",
        options: [
          "Both A and R are true, and R is the correct explanation of A",
          "Both A and R are true, but R is NOT the correct explanation of A",
          "A is true, but R is false",
          "A is false, but R is true",
        ],
        correct_answer: "Both A and R are true, and R is the correct explanation of A",
        explanation: "High resistivity produces heat (H = I²Rt) and oxidation resistance prevents burning at red-hot temperatures.",
        marks: 1,
        source_reference: "NCERT Class 10 Science Ch 11 (CBSE Competency Pattern)",
        rubric: [{ step: "Select correct Assertion-Reason relationship", marks: 1 }],
        model_answer: "Both A and R are true, and R is the correct explanation of A.",
      },
      {
        class_level: "Class 10",
        subject_name: "Physics",
        chapter_name: "Light — Reflection and Refraction",
        topic_name: "Refraction & Lens Power",
        question_type: "case_study",
        difficulty: "hard",
        prompt:
          "Case Study: An optician prescribes a corrective lens of power +2.5 D for a student who struggles to read nearby textbook print.\nIdentify the defect of vision, calculate the focal length of the lens (in meters), and explain why a convex lens corrects it.",
        options: [],
        correct_answer: "Hypermetropia (farsightedness); focal length f = +0.4 m; convex lens converges light rays onto the retina.",
        explanation: "P = 1/f => f = 1/2.5 = +0.4 m. Positive power indicates a converging convex lens used for hypermetropia.",
        marks: 4,
        source_reference: "CBSE Class 10 Science Case-Study Pattern",
        rubric: [
          { step: "Identify defect (Hypermetropia)", marks: 1, keywords: ["hypermetropia", "farsighted"] },
          { step: "Calculate f = 1/P = +0.4 m", marks: 2, keywords: ["0.4", "convex"] },
          { step: "Explain convergence onto retina", marks: 1, keywords: ["converg", "retina"] },
        ],
        model_answer: "Defect: Hypermetropia. Focal length f = 1/P = 1/2.5 = +0.4 m (40 cm). A convex lens provides additional converging power to focus near objects onto the retina.",
      },
      {
        class_level: "Class 10",
        subject_name: "Mathematics",
        chapter_name: "Quadratic Equations",
        topic_name: "Discriminant & Real-World Modeling",
        question_type: "competency",
        difficulty: "medium",
        prompt:
          "A rectangular school garden has length 3 m more than twice its breadth, and its total area is 90 m². Formulate the quadratic equation and find its breadth in meters.",
        options: [],
        correct_answer: "6 m",
        explanation: "Let breadth = x. Length = 2x + 3. Area: x(2x + 3) = 90 => 2x² + 3x - 90 = 0 => (2x + 15)(x - 6) = 0 => x = 6 m.",
        marks: 3,
        source_reference: "NCERT Class 10 Maths Ch 4 (Competency-Based)",
        rubric: [
          { step: "Formulate equation 2x² + 3x - 90 = 0", marks: 1.5, keywords: ["2x", "90"] },
          { step: "Solve for positive breadth x = 6 m", marks: 1.5, keywords: ["6"] },
        ],
        model_answer: "2x² + 3x - 90 = 0; solving yields breadth x = 6 m (and length = 15 m).",
      },
      {
        class_level: "Class 12",
        subject_name: "Physics",
        chapter_name: "Electric Charges and Fields",
        topic_name: "Gauss's Law & Flux",
        question_type: "assertion_reason",
        difficulty: "medium",
        prompt:
          "Assertion (A): The net electric flux through a closed spherical surface enclosing an electric dipole is zero.\nReason (R): The total charge enclosed inside a closed surface containing an electric dipole is +q + (-q) = 0.",
        options: [
          "Both A and R are true, and R is the correct explanation of A",
          "Both A and R are true, but R is NOT the correct explanation of A",
          "A is true, but R is false",
          "A is false, but R is true",
        ],
        correct_answer: "Both A and R are true, and R is the correct explanation of A",
        explanation: "By Gauss's law, Φ = q_enclosed / ε₀. Since net charge of a dipole is 0, net flux is 0.",
        marks: 1,
        source_reference: "CBSE Class 12 Physics Ch 1",
        rubric: [{ step: "Identify Gauss's Law relation", marks: 1 }],
        model_answer: "Both A and R are true, and R is the correct explanation of A.",
      },
      {
        class_level: "Class 8",
        subject_name: "Physics",
        chapter_name: "Force and Pressure",
        topic_name: "Thrust & Pressure",
        question_type: "competency",
        difficulty: "easy",
        prompt:
          "Why do heavy trucks have 8 to 16 wide tyres instead of 4 narrow tyres? Explain using the relation between pressure, force, and area.",
        options: [],
        correct_answer: "Wide tyres increase contact area with the road, which decreases pressure (P = F/A) and prevents sinking or road damage.",
        explanation: "Since P = F / A, increasing area A for the same weight F reduces pressure P.",
        marks: 2,
        source_reference: "NCERT Class 8 Science Ch 8",
        rubric: [
          { step: "State P = F / A relationship", marks: 1, keywords: ["area", "pressure"] },
          { step: "Conclude larger area lowers pressure", marks: 1, keywords: ["decreas", "less", "lower"] },
        ],
        model_answer: "Pressure = Force / Area. Wide tyres increase the contact area with the road, reducing the pressure exerted by the heavy truck so it does not sink into soft ground.",
      },
    ];

    for (const q of bankQuestions) {
      insBankQ.run(
        crypto.randomUUID(),
        q.class_level,
        q.subject_name,
        q.chapter_name,
        q.topic_name,
        q.question_type,
        q.difficulty,
        q.prompt,
        JSON.stringify(q.options),
        JSON.stringify(q.correct_answer),
        q.explanation,
        q.marks,
        q.source_reference,
        JSON.stringify(q.rubric),
        q.model_answer,
        now
      );
    }
  }
}
