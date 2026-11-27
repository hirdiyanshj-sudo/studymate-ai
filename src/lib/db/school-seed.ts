import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export const CLASS_LEVELS = [
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
] as const;

interface SeedQuestion {
  topic_name: string;
  question_type: "mcq" | "msq" | "short_answer" | "long_answer" | "numerical";
  difficulty: "easy" | "medium" | "hard";
  prompt: string;
  options: string[];
  correct_answer: string | string[];
  explanation: string;
  marks: number;
}

interface ClassCurriculumSpec {
  classLevel: string;
  band: string;
  papers: Array<{
    subject_name: string;
    topic_name: string;
    difficulty: "easy" | "medium" | "hard";
    duration_minutes: number;
    questions: SeedQuestion[];
  }>;
  quiz: {
    subject_name: string;
    topic_name: string;
    difficulty: "easy" | "medium" | "hard";
    questions: SeedQuestion[];
  };
  material: {
    subject_name: string;
    title: string;
    summary: string;
    short_notes: string;
    long_notes: string;
    formula_sheet: string;
    key_definitions: string;
    important_concepts: string;
    important_questions: string[];
  };
}

const CURRICULUM_CLASSES_1_TO_12: ClassCurriculumSpec[] = [
  {
    classLevel: "Class 1",
    band: "Primary",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Numbers, Addition & Shapes",
        difficulty: "easy",
        duration_minutes: 20,
        questions: [
          {
            topic_name: "Counting & Place Value",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "Which number comes right after 19?",
            options: ["18", "20", "21", "10"],
            correct_answer: "20",
            explanation: "Counting forward by 1 from 19 gives 20.",
            marks: 2,
          },
          {
            topic_name: "Basic Addition",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Riya has 6 apples and gets 3 more apples. How many apples does she have in total?",
            options: [],
            correct_answer: "9",
            explanation: "6 + 3 = 9 apples.",
            marks: 3,
          },
          {
            topic_name: "Basic Shapes",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "How many sides does a triangle have?",
            options: ["2", "3", "4", "5"],
            correct_answer: "3",
            explanation: "A triangle always has 3 straight sides and 3 corners.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "English",
        topic_name: "Vowels, Nouns & Simple Sentences",
        difficulty: "medium",
        duration_minutes: 20,
        questions: [
          {
            topic_name: "Vowels & Consonants",
            question_type: "msq",
            difficulty: "medium",
            prompt: "Select all the vowels from the letters below:",
            options: ["A", "B", "E", "K"],
            correct_answer: ["A", "E"],
            explanation: "The five English vowels are A, E, I, O, and U.",
            marks: 4,
          },
          {
            topic_name: "Naming Words (Nouns)",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Which word is a naming word (noun) in: 'The happy dog runs fast.'?",
            options: ["happy", "dog", "runs", "fast"],
            correct_answer: "dog",
            explanation: "'dog' names an animal, so it is a noun.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Biology",
        topic_name: "Living Things, Plants & Senses (EVS)",
        difficulty: "hard",
        duration_minutes: 25,
        questions: [
          {
            topic_name: "Five Senses",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Which body part helps us smell a flower?",
            options: ["Ears", "Nose", "Eyes", "Hands"],
            correct_answer: "Nose",
            explanation: "We use our nose for the sense of smell.",
            marks: 2,
          },
          {
            topic_name: "Plants Around Us",
            question_type: "short_answer",
            difficulty: "hard",
            prompt: "Name two things a green plant needs to grow healthy.",
            options: [],
            correct_answer: "Sunlight and water (also air and soil).",
            explanation: "Plants need sunlight, water, air, and soil nutrients to grow.",
            marks: 4,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Mathematics",
      topic_name: "Class 1 Number Sense",
      difficulty: "easy",
      questions: [
        {
          topic_name: "Subtraction",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "What is 10 - 4?",
          options: ["5", "6", "7", "4"],
          correct_answer: "6",
          explanation: "Taking away 4 from 10 leaves 6.",
          marks: 1,
        },
        {
          topic_name: "Comparing Numbers",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "Which number is the greatest: 14, 29, 18, 9?",
          options: ["14", "29", "18", "9"],
          correct_answer: "29",
          explanation: "29 has 2 tens and 9 ones, which is bigger than all the others.",
          marks: 1,
        },
        {
          topic_name: "Patterns",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "What comes next in 2, 4, 6, 8, ___?",
          options: ["9", "10", "11", "12"],
          correct_answer: "10",
          explanation: "We are skip-counting by 2s: 8 + 2 = 10.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Mathematics",
      title: "Class 1 Starter Pack — Numbers, Shapes & Phonics",
      summary: "Class 1 builds core confidence in counting up to 100, single-digit addition & subtraction, basic 2D shapes, vowels, and living vs. non-living things.",
      short_notes: "- Numbers 1–100: Tens and Ones place value.\n- Addition means putting groups together (+).\n- Subtraction means taking away (-).\n- Shapes: Circle (0 sides), Triangle (3 sides), Square (4 equal sides).",
      long_notes: "### Class 1 Study Guide\n1. **Tens and Ones**: In 25, 2 is in the tens place (20) and 5 is in the ones place (5).\n2. **Vowels**: A, E, I, O, U are special letters used in almost every word.\n3. **EVS Basics**: Living things breathe, grow, and need food/water.",
      formula_sheet: "- `Total = Part 1 + Part 2`\n- `Left = Total - Taken Away`\n- `1 Ten = 10 Ones`",
      key_definitions: "- **Noun**: Name of a person, place, animal, or thing.\n- **Triangle**: A closed shape with 3 sides and 3 corners.",
      important_concepts: "1. Counting forwards and backwards\n2. Adding with fingers or number line\n3. Identifying vowels and naming words",
      important_questions: [
        "Write numbers from 10 to 20 in backwards order.",
        "How many tens and ones are in the number 37?",
        "Name 3 living things and 3 non-living things in your room.",
      ],
    },
  },
  {
    classLevel: "Class 2",
    band: "Primary",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "2-Digit Operations, Time & Multiplication",
        difficulty: "easy",
        duration_minutes: 25,
        questions: [
          {
            topic_name: "2-Digit Addition",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Add 34 + 25. Enter the total.",
            options: [],
            correct_answer: "59",
            explanation: "Ones: 4 + 5 = 9. Tens: 3 + 2 = 5. Total = 59.",
            marks: 3,
          },
          {
            topic_name: "Multiplication Tables",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "What is 4 × 5?",
            options: ["15", "20", "25", "9"],
            correct_answer: "20",
            explanation: "4 groups of 5 equal 5 + 5 + 5 + 5 = 20.",
            marks: 2,
          },
          {
            topic_name: "Telling Time",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "How many minutes are there in 1 hour?",
            options: ["30", "45", "60", "100"],
            correct_answer: "60",
            explanation: "1 full hour on a clock has 60 minutes.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "English",
        topic_name: "Pronouns, Verbs & Punctuation",
        difficulty: "medium",
        duration_minutes: 25,
        questions: [
          {
            topic_name: "Action Words (Verbs)",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Identify the verb (action word) in: 'Birds fly in the blue sky.'",
            options: ["Birds", "fly", "blue", "sky"],
            correct_answer: "fly",
            explanation: "'fly' tells us the action the birds do.",
            marks: 3,
          },
          {
            topic_name: "Plural Forms",
            question_type: "short_answer",
            difficulty: "medium",
            prompt: "Write the plural form of 'child' and 'box'.",
            options: [],
            correct_answer: "children and boxes",
            explanation: "'child' is an irregular plural (children); 'box' ends in x so add -es (boxes).",
            marks: 4,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Money, Length & Word Problems",
        difficulty: "hard",
        duration_minutes: 30,
        questions: [
          {
            topic_name: "Word Problems",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "A storybook has 85 pages. Aarav read 38 pages yesterday. How many pages are left to read?",
            options: [],
            correct_answer: "47",
            explanation: "85 - 38: borrow 1 ten from 8 -> 15 - 8 = 7 ones; 7 - 3 = 4 tens. Answer = 47.",
            marks: 5,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Mathematics",
      topic_name: "Class 2 Multiplication & Time",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Skip Counting",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "3 groups of 6 equals:",
          options: ["9", "12", "18", "24"],
          correct_answer: "18",
          explanation: "3 × 6 = 18.",
          marks: 1,
        },
        {
          topic_name: "Calendar",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "How many days are in a normal year?",
          options: ["360", "365", "366", "356"],
          correct_answer: "365",
          explanation: "A standard year has 365 days (366 in a leap year).",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Mathematics",
      title: "Class 2 Complete Guide — Carry/Borrow, Tables & Grammar",
      summary: "Master 2-digit addition with carry, subtraction with borrowing, tables of 2 to 10, reading clocks, and basic verbs/pronouns.",
      short_notes: "- Multiplication is repeated addition.\n- 1 hour = 60 minutes; 1 day = 24 hours.\n- Verbs are action words (run, jump, read).",
      long_notes: "### Class 2 Concepts\n- When adding ones that equal 10 or more, carry 1 ten to the tens column.\n- When subtracting a larger ones digit, borrow 1 ten (= 10 ones) from the tens place.",
      formula_sheet: "- `1 meter = 100 centimeters`\n- `1 hour = 60 minutes`\n- `1 week = 7 days`",
      key_definitions: "- **Verb**: A word showing action or state.\n- **Even Numbers**: Numbers ending in 0, 2, 4, 6, or 8.",
      important_concepts: "1. Regrouping in addition/subtraction\n2. Even and odd numbers\n3. Parts of speech basics",
      important_questions: [
        "Explain the difference between even and odd numbers with 3 examples each.",
        "Solve 72 - 46 step by step.",
      ],
    },
  },
  {
    classLevel: "Class 3",
    band: "Primary",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "3-Digit Numbers, Division & Fractions",
        difficulty: "easy",
        duration_minutes: 30,
        questions: [
          {
            topic_name: "Place Value (Hundreds)",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "What is the place value of 7 in 472?",
            options: ["7", "70", "700", "72"],
            correct_answer: "70",
            explanation: "7 is in the tens column, so its place value is 7 × 10 = 70.",
            marks: 2,
          },
          {
            topic_name: "Equal Sharing (Division)",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "24 candies are shared equally among 6 children. How many candies does each child get?",
            options: [],
            correct_answer: "4",
            explanation: "24 ÷ 6 = 4 candies each.",
            marks: 3,
          },
        ],
      },
      {
        subject_name: "Biology",
        topic_name: "Human Body, Food & Water Cycle (Science)",
        difficulty: "medium",
        duration_minutes: 30,
        questions: [
          {
            topic_name: "Parts of a Plant",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Which part of a plant makes food using sunlight?",
            options: ["Root", "Stem", "Leaf", "Seed"],
            correct_answer: "Leaf",
            explanation: "Green leaves contain chlorophyll and make food by photosynthesis.",
            marks: 2,
          },
          {
            topic_name: "Water Cycle",
            question_type: "short_answer",
            difficulty: "medium",
            prompt: "What happens during evaporation in the water cycle?",
            options: [],
            correct_answer: "Heat from the sun turns liquid water into water vapour, which rises into the air.",
            explanation: "Evaporation is liquid changing to gas (water vapour) due to heat.",
            marks: 4,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Fractions & Multi-Step Reasoning",
        difficulty: "hard",
        duration_minutes: 35,
        questions: [
          {
            topic_name: "Fractions",
            question_type: "mcq",
            difficulty: "hard",
            prompt: "A pizza is cut into 8 equal slices. Meera eats 3 slices. What fraction of the pizza is LEFT?",
            options: ["3/8", "5/8", "8/3", "1/2"],
            correct_answer: "5/8",
            explanation: "8 - 3 = 5 slices left out of 8 total slices, which is 5/8.",
            marks: 4,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Mathematics",
      topic_name: "Class 3 Division & Fractions",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Division",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "45 ÷ 5 = ?",
          options: ["7", "8", "9", "10"],
          correct_answer: "9",
          explanation: "5 × 9 = 45, so 45 ÷ 5 = 9.",
          marks: 1,
        },
        {
          topic_name: "Fractions",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "In the fraction 3/4, what is the denominator?",
          options: ["3", "4", "7", "1"],
          correct_answer: "4",
          explanation: "The bottom number (4) is the denominator; it shows total equal parts.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Mathematics",
      title: "Class 3 Study Pack — 3-Digit Math, Fractions & Science",
      summary: "Covers 3-digit place value, division facts, unit fractions, plant photosynthesis, and states of water.",
      short_notes: "- Division is repeated subtraction / equal sharing.\n- Numerator = top number; Denominator = bottom number.\n- Leaves are the 'kitchen' of the plant.",
      long_notes: "### Class 3 Core Summary\n- **Fractions**: Represents part of a whole divided into equal pieces.\n- **Water Cycle**: Evaporation -> Condensation (clouds) -> Precipitation (rain).",
      formula_sheet: "- `Dividend = Divisor × Quotient + Remainder`\n- `1 kilogram = 1000 grams`",
      key_definitions: "- **Photosynthesis**: Process by which green plants make food using sunlight, water, and carbon dioxide.\n- **Fraction**: Part of a whole (Numerator / Denominator).",
      important_concepts: "1. Multiplication-division fact families\n2. Comparing like fractions\n3. States of matter (solid, liquid, gas)",
      important_questions: [
        "Explain the three steps of the water cycle.",
        "Divide 56 by 8 and check your answer using multiplication.",
      ],
    },
  },
  {
    classLevel: "Class 4",
    band: "Primary",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Factors, Multiples & Perimeter",
        difficulty: "easy",
        duration_minutes: 30,
        questions: [
          {
            topic_name: "Perimeter",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Find the perimeter (in cm) of a square whose each side is 9 cm.",
            options: [],
            correct_answer: "36",
            explanation: "Perimeter of a square = 4 × side = 4 × 9 = 36 cm.",
            marks: 3,
          },
          {
            topic_name: "Factors & Multiples",
            question_type: "msq",
            difficulty: "medium",
            prompt: "Select ALL numbers that are factors of 12:",
            options: ["3", "4", "5", "6"],
            correct_answer: ["3", "4", "6"],
            explanation: "12 divides evenly by 1, 2, 3, 4, 6, and 12 (not 5).",
            marks: 4,
          },
        ],
      },
      {
        subject_name: "Geography",
        topic_name: "Landforms, Continents & Weather",
        difficulty: "medium",
        duration_minutes: 30,
        questions: [
          {
            topic_name: "Continents & Oceans",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Which is the largest continent on Earth by area?",
            options: ["Africa", "Asia", "Europe", "North America"],
            correct_answer: "Asia",
            explanation: "Asia is the largest continent in both land area and population.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Area, Equivalent Fractions & Multi-Digit Multiplication",
        difficulty: "hard",
        duration_minutes: 35,
        questions: [
          {
            topic_name: "Area & Perimeter",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "A rectangular garden is 14 m long and 8 m wide. What is its area in square meters?",
            options: [],
            correct_answer: "112",
            explanation: "Area of rectangle = length × width = 14 × 8 = 112 sq m.",
            marks: 4,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Mathematics",
      topic_name: "Class 4 Factors & Geometry",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Factors",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Which number is a multiple of BOTH 4 and 6?",
          options: ["10", "16", "18", "24"],
          correct_answer: "24",
          explanation: "24 ÷ 4 = 6 and 24 ÷ 6 = 4.",
          marks: 1,
        },
        {
          topic_name: "Angles",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "An angle measuring exactly 90° is called a:",
          options: ["Acute angle", "Right angle", "Obtuse angle", "Straight angle"],
          correct_answer: "Right angle",
          explanation: "90° is a right angle (corner of a square).",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Mathematics",
      title: "Class 4 Mastery Notes — Factors, Perimeter, Area & Geography",
      summary: "Covers multi-digit multiplication, factors & multiples, perimeter/area of rectangles & squares, and world continents.",
      short_notes: "- Factors divide a number with zero remainder.\n- Perimeter = sum of all outer sides.\n- Area = space inside a 2D shape.",
      long_notes: "### Class 4 Reference\n- **Equivalent Fractions**: Multiply or divide numerator and denominator by the same non-zero number (e.g., 1/2 = 2/4 = 3/6).",
      formula_sheet: "- `Perimeter of Square = 4 × side`\n- `Perimeter of Rectangle = 2 × (L + W)`\n- `Area of Rectangle = L × W`",
      key_definitions: "- **Factor**: A number that divides another number completely.\n- **Perimeter**: Total boundary length of a closed figure.",
      important_concepts: "1. Finding common factors\n2. Equivalent fractions\n3. Measuring perimeter vs area",
      important_questions: [
        "Find all factors of 24.",
        "Calculate both the area and perimeter of a 12 cm × 5 cm rectangle.",
      ],
    },
  },
  {
    classLevel: "Class 5",
    band: "Primary",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Decimals, Percentages & Volume",
        difficulty: "easy",
        duration_minutes: 30,
        questions: [
          {
            topic_name: "Decimals",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Add 4.25 + 3.50. Enter the decimal value.",
            options: [],
            correct_answer: "7.75",
            explanation: "Align decimal points: 4.25 + 3.50 = 7.75.",
            marks: 3,
          },
          {
            topic_name: "Angles",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "What is the sum of all three interior angles of any triangle?",
            options: ["90°", "180°", "270°", "360°"],
            correct_answer: "180°",
            explanation: "Angles inside any triangle always add up to 180°.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Biology",
        topic_name: "Skeletal System, Nutrition & Adaptations",
        difficulty: "medium",
        duration_minutes: 30,
        questions: [
          {
            topic_name: "Nutrition",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Which nutrient is primarily responsible for body-building and muscle repair?",
            options: ["Carbohydrates", "Proteins", "Fats", "Roughage"],
            correct_answer: "Proteins",
            explanation: "Proteins build and repair body tissues and muscles.",
            marks: 3,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Percentages, Speed-Distance-Time & LCM/HCF",
        difficulty: "hard",
        duration_minutes: 40,
        questions: [
          {
            topic_name: "Percentages",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "A student scored 36 out of 40 in a test. What is the percentage score?",
            options: [],
            correct_answer: "90",
            explanation: "(36 / 40) × 100 = 0.9 × 100 = 90%.",
            marks: 4,
          },
          {
            topic_name: "HCF & LCM",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "Find the Least Common Multiple (LCM) of 12 and 18.",
            options: [],
            correct_answer: "36",
            explanation: "Multiples of 12: 12, 24, 36. Multiples of 18: 18, 36. LCM = 36.",
            marks: 4,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Mathematics",
      topic_name: "Class 5 Decimals & Percentages",
      difficulty: "hard",
      questions: [
        {
          topic_name: "Decimals & Fractions",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Convert 0.75 into a fraction in simplest form:",
          options: ["3/4", "7/5", "1/4", "2/3"],
          correct_answer: "3/4",
          explanation: "0.75 = 75/100 = 3/4.",
          marks: 1,
        },
        {
          topic_name: "Speed",
          question_type: "mcq",
          difficulty: "hard",
          prompt: "A car travels 120 km in 2 hours. What is its speed?",
          options: ["40 km/h", "60 km/h", "80 km/h", "240 km/h"],
          correct_answer: "60 km/h",
          explanation: "Speed = Distance / Time = 120 / 2 = 60 km/h.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Mathematics",
      title: "Class 5 Bridge Pack — Decimals, Percentages, HCF/LCM & Nutrition",
      summary: "Essential Class 5 concepts bridging primary arithmetic to middle school: decimals, percentages, HCF/LCM, triangle angles, and balanced diet.",
      short_notes: "- Percentage means 'per hundred' (out of 100).\n- HCF = Highest Common Factor; LCM = Lowest Common Multiple.\n- Balanced diet: Carbs, Proteins, Fats, Vitamins, Minerals, Water, Fiber.",
      long_notes: "### Class 5 Exam Guide\n- To convert a fraction to %, multiply by 100.\n- Sum of angles in a triangle = 180°.",
      formula_sheet: "- `Percentage = (Part / Whole) × 100`\n- `Speed = Distance / Time`\n- `Volume of Cuboid = L × W × H`",
      key_definitions: "- **HCF**: Largest factor shared by two or more numbers.\n- **Decimal**: A fraction whose denominator is a power of 10.",
      important_concepts: "1. Converting between fractions, decimals, and percentages\n2. Prime factorization for HCF & LCM\n3. Triangle angle properties",
      important_questions: [
        "Find the HCF and LCM of 18 and 24 using prime factorization.",
        "What are the 5 main nutrient groups in a balanced diet?",
      ],
    },
  },
  {
    classLevel: "Class 6",
    band: "Middle School",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Integers, Ratios & Basic Algebra",
        difficulty: "easy",
        duration_minutes: 35,
        questions: [
          {
            topic_name: "Integers",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Evaluate (-8) + 13.",
            options: [],
            correct_answer: "5",
            explanation: "-8 + 13 = 13 - 8 = 5.",
            marks: 2,
          },
          {
            topic_name: "Ratios",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "Simplify the ratio 18 : 24 to its lowest terms.",
            options: ["2 : 3", "3 : 4", "4 : 3", "9 : 12"],
            correct_answer: "3 : 4",
            explanation: "Divide both terms by their HCF (6): 18÷6 = 3, 24÷6 = 4.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Physics",
        topic_name: "Motion, Light & Simple Circuits (Class 6 Science)",
        difficulty: "medium",
        duration_minutes: 35,
        questions: [
          {
            topic_name: "Light & Shadows",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Objects that do NOT allow any light to pass through them are called:",
            options: ["Transparent", "Translucent", "Opaque", "Luminous"],
            correct_answer: "Opaque",
            explanation: "Opaque materials block all light and cast dark shadows.",
            marks: 2,
          },
          {
            topic_name: "Electricity",
            question_type: "short_answer",
            difficulty: "medium",
            prompt: "Why are electrical wires covered with plastic or rubber?",
            options: [],
            correct_answer: "Plastic and rubber are insulators that do not conduct electricity, protecting users from electric shocks.",
            explanation: "Conductors (copper) carry current inside; insulators (plastic) prevent shock outside.",
            marks: 4,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Linear Equations & Unitary Method",
        difficulty: "hard",
        duration_minutes: 40,
        questions: [
          {
            topic_name: "Unitary Method",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "If 7 notebooks cost ₹210, what is the cost (in ₹) of 12 such notebooks?",
            options: [],
            correct_answer: "360",
            explanation: "Cost of 1 notebook = 210 / 7 = ₹30. Cost of 12 = 30 × 12 = ₹360.",
            marks: 4,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "History",
      topic_name: "Class 6 Ancient Civilizations",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Ancient Civilizations",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "The Indus Valley Civilization flourished primarily along which river system?",
          options: ["Nile", "Indus", "Amazon", "Danube"],
          correct_answer: "Indus",
          explanation: "Harappa and Mohenjo-daro developed along the Indus River basin.",
          marks: 1,
        },
        {
          topic_name: "Early Cities",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "What was the Great Bath in Mohenjo-daro most likely used for?",
          options: ["Shipbuilding", "Ritual bathing", "Grain storage", "Brick kiln"],
          correct_answer: "Ritual bathing",
          explanation: "Archaeologists interpret the waterproof tank as a site for ceremonial/ritual bathing.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Mathematics",
      title: "Class 6 Study Pack — Integers, Ratio, Light & Ancient History",
      summary: "Transitions students into algebra, negative integers, ratio & proportion, properties of light/circuits, and Indus Valley Civilization.",
      short_notes: "- Adding a negative moves left on the number line.\n- Ratio compares two quantities of the same unit.\n- Conductors allow current; insulators block it.",
      long_notes: "### Class 6 Deep Dive\n- **Proportion**: Two ratios a:b and c:d are in proportion if a×d = b×c.",
      formula_sheet: "- `a : b :: c : d => a × d = b × c`\n- `(-a) + (-b) = -(a + b)`",
      key_definitions: "- **Integer**: Whole numbers including negatives, zero, and positives.\n- **Insulator**: Material resisting flow of electric current.",
      important_concepts: "1. Number line operations with integers\n2. Unitary method problem solving\n3. Open vs closed electric circuits",
      important_questions: [
        "Distinguish between transparent, translucent, and opaque objects with examples.",
        "Solve for x: x + 9 = 24.",
      ],
    },
  },
  {
    classLevel: "Class 7",
    band: "Middle School",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Exponents, Triangles & Simple Equations",
        difficulty: "easy",
        duration_minutes: 35,
        questions: [
          {
            topic_name: "Simple Equations",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Solve for x: 3x - 5 = 16.",
            options: [],
            correct_answer: "7",
            explanation: "3x = 16 + 5 = 21 => x = 21 / 3 = 7.",
            marks: 3,
          },
          {
            topic_name: "Exponents",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "What is the value of 2³ × 2²?",
            options: ["2⁵", "2⁶", "4⁵", "4⁶"],
            correct_answer: "2⁵",
            explanation: "Using law of exponents a^m × a^n = a^(m+n): 2^(3+2) = 2⁵ = 32.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Chemistry",
        topic_name: "Acids, Bases, Salts & Physical/Chemical Changes",
        difficulty: "medium",
        duration_minutes: 35,
        questions: [
          {
            topic_name: "Acids & Bases",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Blue litmus paper turns red when dipped in:",
            options: ["Soap solution", "Baking soda solution", "Lemon juice", "Distilled water"],
            correct_answer: "Lemon juice",
            explanation: "Lemon juice contains citric acid, and acids turn blue litmus red.",
            marks: 2,
          },
          {
            topic_name: "Chemical Changes",
            question_type: "short_answer",
            difficulty: "medium",
            prompt: "Explain why rusting of iron is a chemical change and list two ways to prevent it.",
            options: [],
            correct_answer: "Rusting forms a new substance (iron oxide) irreversibly; prevent by painting, oiling, or galvanizing with zinc.",
            explanation: "A chemical change produces a new substance with different properties.",
            marks: 4,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Profit & Loss, Congruence & Triangle Exterior Angle",
        difficulty: "hard",
        duration_minutes: 45,
        questions: [
          {
            topic_name: "Profit & Loss",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "A bicycle bought for ₹4000 is sold for ₹4600. Find the profit percentage.",
            options: [],
            correct_answer: "15",
            explanation: "Profit = 4600 - 4000 = ₹600. Profit% = (600 / 4000) × 100 = 15%.",
            marks: 4,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Biology",
      topic_name: "Class 7 Nutrition & Respiration",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Plant Nutrition",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Tiny pores on the underside of leaves that exchange gases are called:",
          options: ["Villi", "Stomata", "Nephrons", "Alveoli"],
          correct_answer: "Stomata",
          explanation: "Stomata regulate CO₂ intake and water vapour transpiration.",
          marks: 1,
        },
        {
          topic_name: "Heat Transfer",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "Heat from the Sun reaches Earth primarily through:",
          options: ["Conduction", "Convection", "Radiation", "Evaporation"],
          correct_answer: "Radiation",
          explanation: "Radiation does not require a medium and travels through space.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Chemistry",
      title: "Class 7 Science & Math Pack — Acids/Bases, Heat & Exponents",
      summary: "Covers laws of exponents, linear equations, profit & loss, acids/bases/neutralization, and modes of heat transfer.",
      short_notes: "- Acids taste sour & turn blue litmus red; Bases feel soapy & turn red litmus blue.\n- Acid + Base -> Salt + Water (Neutralization).\n- Heat moves via Conduction (solids), Convection (fluids), Radiation (vacuum).",
      long_notes: "### Class 7 Key Notes\n- **Laws of Exponents**: `a^m × a^n = a^(m+n)`, `a^m / a^n = a^(m-n)`, `a^0 = 1`.",
      formula_sheet: "- `Profit % = (Profit / CP) × 100`\n- `Simple Interest = (P × R × T) / 100`\n- `Exterior Angle of Triangle = Sum of 2 interior opposite angles`",
      key_definitions: "- **Neutralization**: Reaction between acid and base forming salt and water.\n- **Galvanization**: Coating iron with zinc to prevent rusting.",
      important_concepts: "1. Balancing simple linear equations\n2. Congruence criteria (SSS, SAS, ASA, RHS)\n3. Physical vs chemical changes",
      important_questions: [
        "State all four laws of exponents with numerical examples.",
        "Differentiate between conduction, convection, and radiation.",
      ],
    },
  },
  {
    classLevel: "Class 8",
    band: "Middle School",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Algebraic Identities, Squares & Mensuration",
        difficulty: "easy",
        duration_minutes: 35,
        questions: [
          {
            topic_name: "Algebraic Identities",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "Expand (a + b)²:",
            options: ["a² + b²", "a² + 2ab + b²", "a² - 2ab + b²", "2a + 2b"],
            correct_answer: "a² + 2ab + b²",
            explanation: "(a + b)(a + b) = a² + ab + ba + b² = a² + 2ab + b².",
            marks: 2,
          },
          {
            topic_name: "Square Roots",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "What is √196?",
            options: [],
            correct_answer: "14",
            explanation: "14 × 14 = 196, so √196 = 14.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Physics",
        topic_name: "Force, Pressure, Friction & Sound",
        difficulty: "medium",
        duration_minutes: 40,
        questions: [
          {
            topic_name: "Force & Pressure",
            question_type: "numerical",
            difficulty: "medium",
            prompt: "A force of 150 N acts perpendicularly on an area of 3 m². Calculate the pressure in Pascals (Pa).",
            options: [],
            correct_answer: "50",
            explanation: "Pressure = Force / Area = 150 / 3 = 50 Pa.",
            marks: 3,
          },
          {
            topic_name: "Friction",
            question_type: "short_answer",
            difficulty: "medium",
            prompt: "Why do sports shoes have grooved soles while machine bearings use ball bearings?",
            options: [],
            correct_answer: "Grooves increase friction for better grip; ball bearings replace sliding friction with smaller rolling friction to reduce wear.",
            explanation: "Friction can be deliberately increased (grip) or decreased (efficiency).",
            marks: 4,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Compound Interest, Factorization & Cylinders",
        difficulty: "hard",
        duration_minutes: 45,
        questions: [
          {
            topic_name: "Compound Interest",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "Find the compound amount on ₹1000 at 10% per annum compounded annually for 2 years.",
            options: [],
            correct_answer: "1210",
            explanation: "A = P(1 + R/100)^n = 1000 × (1.1)² = 1000 × 1.21 = ₹1210.",
            marks: 5,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Biology",
      topic_name: "Class 8 Cell Structure & Microorganisms",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Cell Biology",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Which organelle is present in plant cells but absent in animal cells?",
          options: ["Nucleus", "Mitochondria", "Cell wall", "Cytoplasm"],
          correct_answer: "Cell wall",
          explanation: "Plant cells have a rigid cellulose cell wall and chloroplasts.",
          marks: 1,
        },
        {
          topic_name: "Microorganisms",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "Which bacterium helps convert milk into curd?",
          options: ["Rhizobium", "Lactobacillus", "Plasmodium", "Penicillium"],
          correct_answer: "Lactobacillus",
          explanation: "Lactobacillus multiplies in milk and converts lactose into lactic acid.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Physics",
      title: "Class 8 Foundation Pack — Algebraic Identities, Pressure & Cells",
      summary: "Strong Class 8 prep covering algebraic factorization, compound interest, force/pressure, microorganisms, and cell structure.",
      short_notes: "- Pressure = Force / Area (SI unit: Pascal).\n- Rolling friction < Sliding friction < Static friction.\n- Plant cells have cell walls and plastids.",
      long_notes: "### Class 8 Core Formulas & Concepts\n- `(a+b)(a-b) = a² - b²`\n- `Cylinder Volume = πr²h`, `TSA = 2πr(r + h)`",
      formula_sheet: "- `P = F / A`\n- `CI = P(1 + R/100)^n - P`\n- `(a - b)² = a² - 2ab + b²`",
      key_definitions: "- **Pressure**: Thrust (perpendicular force) per unit area.\n- **Pasteurization**: Heating milk to ~70°C for 15–30s then chilling rapidly to kill microbes.",
      important_concepts: "1. Factorization using algebraic identities\n2. Compound vs simple interest\n3. Prokaryotic vs eukaryotic cells",
      important_questions: [
        "Factorize x² - 9x + 20.",
        "Explain why broad straps are used on school bags using the pressure formula.",
      ],
    },
  },
  {
    classLevel: "Class 9",
    band: "Secondary",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Polynomials, Number Systems & Coordinate Geometry",
        difficulty: "easy",
        duration_minutes: 40,
        questions: [
          {
            topic_name: "Polynomials",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Find the remainder when p(x) = x³ - 3x² + 4 is divided by (x - 2).",
            options: [],
            correct_answer: "0",
            explanation: "By Remainder Theorem, remainder = p(2) = 8 - 12 + 4 = 0.",
            marks: 3,
          },
          {
            topic_name: "Number Systems",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "Which of the following is an irrational number?",
            options: ["√16", "22/7", "√3", "0.25"],
            correct_answer: "√3",
            explanation: "√3 has a non-terminating, non-repeating decimal expansion.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Physics",
        topic_name: "Equations of Motion, Newton's Laws & Gravitation",
        difficulty: "medium",
        duration_minutes: 45,
        questions: [
          {
            topic_name: "Kinematics",
            question_type: "numerical",
            difficulty: "medium",
            prompt: "A car starts from rest and accelerates uniformly at 4 m/s² for 5 s. Find the distance covered in meters.",
            options: [],
            correct_answer: "50",
            explanation: "s = ut + ½at² = 0 + 0.5 × 4 × 25 = 50 m.",
            marks: 4,
          },
          {
            topic_name: "Newton's Laws",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "Which law of motion defines inertia?",
            options: ["First Law", "Second Law", "Third Law", "Law of Gravitation"],
            correct_answer: "First Law",
            explanation: "Newton's First Law states an object remains at rest or uniform motion unless acted on by an unbalanced force.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Heron's Formula, Surface Areas & Circles",
        difficulty: "hard",
        duration_minutes: 50,
        questions: [
          {
            topic_name: "Heron's Formula",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "Find the area (in cm²) of a triangle with sides 5 cm, 12 cm, and 13 cm.",
            options: [],
            correct_answer: "30",
            explanation: "s = (5+12+13)/2 = 15. Area = √[15(15-5)(15-12)(15-13)] = √(15×10×3×2) = √900 = 30 cm².",
            marks: 5,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Chemistry",
      topic_name: "Class 9 Atoms, Molecules & Mole Concept",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Atomic Structure",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Isotopes of an element have the same:",
          options: ["Mass number", "Atomic number", "Number of neutrons", "Density"],
          correct_answer: "Atomic number",
          explanation: "Isotopes share the same number of protons (atomic number Z) but differ in neutrons.",
          marks: 1,
        },
        {
          topic_name: "Mole Concept",
          question_type: "mcq",
          difficulty: "hard",
          prompt: "What is the molar mass of CO₂ (C=12, O=16)?",
          options: ["28 g/mol", "32 g/mol", "44 g/mol", "48 g/mol"],
          correct_answer: "44 g/mol",
          explanation: "12 + 2(16) = 44 g/mol.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Physics",
      title: "Class 9 Board Prep — Motion, Newton's Laws, Polynomials & Atoms",
      summary: "Complete Class 9 NCERT-aligned study notes covering kinematics, Newton's three laws, gravitation, polynomials, Heron's formula, and atomic structure.",
      short_notes: "- Equations of motion: v = u + at, s = ut + ½at², v² - u² = 2as.\n- Momentum p = m·v; Force F = m·a.\n- Remainder Theorem: dividing p(x) by (x-a) gives p(a).",
      long_notes: "### Class 9 Physics & Math Revision\n- **Universal Gravitation**: F = G·M·m / r².\n- **Work & Energy**: KE = ½mv², PE = mgh.",
      formula_sheet: "- `v = u + at`, `s = ut + ½at²`, `v² = u² + 2as`\n- `F = m × a`\n- `Area (Heron) = √(s(s-a)(s-b)(s-c))`",
      key_definitions: "- **Inertia**: Natural tendency of an object to resist change in its state of motion.\n- **Isotopes**: Atoms of the same element with equal atomic number but different mass numbers.",
      important_concepts: "1. Distance-time & velocity-time graphs\n2. Conservation of momentum\n3. Factor Theorem & rationalizing denominators",
      important_questions: [
        "Derive the second equation of motion s = ut + ½at² graphically.",
        "State and prove the law of conservation of linear momentum.",
      ],
    },
  },
  {
    classLevel: "Class 10",
    band: "Secondary Board",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Quadratic Equations, AP & Trigonometry",
        difficulty: "easy",
        duration_minutes: 45,
        questions: [
          {
            topic_name: "Trigonometry",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "What is the value of sin²(30°) + cos²(30°)?",
            options: ["0", "0.5", "1", "2"],
            correct_answer: "1",
            explanation: "By the fundamental identity sin²θ + cos²θ = 1 for any angle θ.",
            marks: 2,
          },
          {
            topic_name: "Arithmetic Progressions",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Find the 10th term of the Arithmetic Progression: 2, 7, 12, 17, ...",
            options: [],
            correct_answer: "47",
            explanation: "a = 2, d = 5. a_10 = a + (10 - 1)d = 2 + 9×5 = 47.",
            marks: 3,
          },
        ],
      },
      {
        subject_name: "Physics",
        topic_name: "Electricity, Ohm's Law & Optics (Class 10 Science)",
        difficulty: "medium",
        duration_minutes: 45,
        questions: [
          {
            topic_name: "Current Electricity",
            question_type: "numerical",
            difficulty: "medium",
            prompt: "Two resistors of 4 Ω and 6 Ω are connected in series across a 20 V battery. Find the current in Amperes.",
            options: [],
            correct_answer: "2",
            explanation: "R_total = 4 + 6 = 10 Ω. By Ohm's law, I = V / R = 20 / 10 = 2 A.",
            marks: 4,
          },
          {
            topic_name: "Optics",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "A concave mirror forms a virtual, erect, and magnified image when the object is placed:",
            options: ["At infinity", "Beyond C", "At C", "Between Pole P and Focus F"],
            correct_answer: "Between Pole P and Focus F",
            explanation: "Placing an object inside the focal length of a concave mirror produces an enlarged virtual erect image.",
            marks: 2,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Quadratic Discriminant, Heights & Distances",
        difficulty: "hard",
        duration_minutes: 60,
        questions: [
          {
            topic_name: "Quadratic Equations",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "If kx(x - 2) + 6 = 0 has two equal real roots, find the positive value of k.",
            options: [],
            correct_answer: "6",
            explanation: "kx² - 2kx + 6 = 0. For equal roots, D = b² - 4ac = 0 => 4k² - 24k = 0 => 4k(k - 6) = 0 => k = 6.",
            marks: 5,
          },
          {
            topic_name: "Chemical Reactions (Science)",
            question_type: "short_answer",
            difficulty: "hard",
            prompt: "Define a redox reaction and identify the oxidized and reduced species in: CuO + H₂ → Cu + H₂O.",
            options: [],
            correct_answer: "A redox reaction involves simultaneous oxidation and reduction; H₂ is oxidized to H₂O, and CuO is reduced to Cu.",
            explanation: "Loss of oxygen is reduction (CuO -> Cu); gain of oxygen is oxidation (H₂ -> H₂O).",
            marks: 4,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Mathematics",
      topic_name: "Class 10 Board Exam Rapid Drill",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Coordinate Geometry",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Distance between points (0, 0) and (3, 4) is:",
          options: ["5", "7", "12", "25"],
          correct_answer: "5",
          explanation: "√((3-0)² + (4-0)²) = √(9 + 16) = 5.",
          marks: 1,
        },
        {
          topic_name: "Life Processes",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "Which part of the human digestive tract absorbs most digested nutrients?",
          options: ["Stomach", "Small intestine", "Large intestine", "Esophagus"],
          correct_answer: "Small intestine",
          explanation: "Villi in the small intestine provide massive surface area for nutrient absorption.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Mathematics",
      title: "Class 10 Board Master Sheet — Trigonometry, AP, Electricity & Optics",
      summary: "High-yield Class 10 Board examination notes covering quadratic roots, arithmetic progressions, trigonometry, Ohm's law, mirror/lens formulas, and chemical reactions.",
      short_notes: "- Discriminant D = b² - 4ac (>0 two real roots, =0 equal roots, <0 no real roots).\n- Series R = R₁ + R₂; Parallel 1/R = 1/R₁ + 1/R₂.\n- Mirror formula: 1/f = 1/v + 1/u.",
      long_notes: "### Class 10 Board Exam Toolkit\n- **Trigonometric Ratios**: sin = Opp/Hyp, cos = Adj/Hyp, tan = Opp/Adj.\n- **Carbon Compounds**: Saturated (alkanes, single bonds) vs Unsaturated (alkenes/alkynes).",
      formula_sheet: "- `a_n = a + (n-1)d`, `S_n = (n/2)[2a + (n-1)d]`\n- `V = I·R`, `P = V·I = I²R`\n- `1/f = 1/v - 1/u (Lens)`",
      key_definitions: "- **Ohm's Law**: Current through a conductor is directly proportional to potential difference at constant temperature.\n- **Homologous Series**: Organic compounds with same functional group differing by a -CH₂- unit.",
      important_concepts: "1. Heights & distances using tan θ\n2. Ray diagrams for concave/convex lenses\n3. Aerobic vs anaerobic respiration",
      important_questions: [
        "Derive the equivalent resistance formula for three resistors connected in parallel.",
        "Prove that (sin A + cosec A)² + (cos A + sec A)² = 7 + tan²A + cot²A.",
      ],
    },
  },
  {
    classLevel: "Class 11",
    band: "Senior Secondary",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Sets, Complex Numbers & Straight Lines",
        difficulty: "easy",
        duration_minutes: 45,
        questions: [
          {
            topic_name: "Complex Numbers",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "What is the value of i⁴ + i² (where i = √-1)?",
            options: ["2", "0", "-2", "i"],
            correct_answer: "0",
            explanation: "i⁴ = (i²)² = (-1)² = 1, and i² = -1. Therefore 1 + (-1) = 0.",
            marks: 2,
          },
          {
            topic_name: "Limits",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "Evaluate lim(x→2) (x² - 4) / (x - 2).",
            options: [],
            correct_answer: "4",
            explanation: "Factor numerator: (x-2)(x+2)/(x-2) = x + 2. At x = 2, limit = 4.",
            marks: 3,
          },
        ],
      },
      {
        subject_name: "Physics",
        topic_name: "Vectors, Projectile Motion & Rotational Dynamics",
        difficulty: "medium",
        duration_minutes: 50,
        questions: [
          {
            topic_name: "Work, Energy & Power",
            question_type: "numerical",
            difficulty: "medium",
            prompt: "A 4 kg block moves at 5 m/s. Calculate its kinetic energy in Joules.",
            options: [],
            correct_answer: "50",
            explanation: "KE = ½mv² = 0.5 × 4 × 25 = 50 J.",
            marks: 3,
          },
          {
            topic_name: "Thermodynamics",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "According to the First Law of Thermodynamics, ΔQ = ΔU + ΔW. For an adiabatic process:",
            options: ["ΔU = 0", "ΔQ = 0", "ΔW = 0", "ΔT = 0"],
            correct_answer: "ΔQ = 0",
            explanation: "In an adiabatic process, no heat enters or leaves the system (ΔQ = 0).",
            marks: 3,
          },
        ],
      },
      {
        subject_name: "Chemistry",
        topic_name: "Chemical Equilibrium, Thermodynamics & Hybridization",
        difficulty: "hard",
        duration_minutes: 60,
        questions: [
          {
            topic_name: "Chemical Equilibrium",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "Calculate the pH of a 0.001 M HCl strong acid solution at 25°C.",
            options: [],
            correct_answer: "3",
            explanation: "[H⁺] = 10⁻³ M. pH = -log₁₀(10⁻³) = 3.",
            marks: 4,
          },
          {
            topic_name: "Permutations & Combinations",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "How many 3-letter arrangements (without repetition) can be formed from the letters of the word 'SMART'?",
            options: [],
            correct_answer: "60",
            explanation: "5P3 = 5 × 4 × 3 = 60.",
            marks: 4,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Computer Science",
      topic_name: "Class 11 Python & Number Systems",
      difficulty: "medium",
      questions: [
        {
          topic_name: "Python Fundamentals",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "What is the output of `print(type([1, 2, 3]))` in Python?",
          options: ["<class 'tuple'>", "<class 'list'>", "<class 'dict'>", "<class 'set'>"],
          correct_answer: "<class 'list'>",
          explanation: "Square brackets [] define a mutable Python list.",
          marks: 1,
        },
        {
          topic_name: "Binary Representation",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Convert decimal 13 to binary:",
          options: ["1011", "1101", "1110", "1001"],
          correct_answer: "1101",
          explanation: "8 + 4 + 0 + 1 = 13 -> 1101.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Physics",
      title: "Class 11 Science & Math — Kinematics, Thermodynamics, Equilibrium & Calculus Intro",
      summary: "Senior secondary Class 11 core notes covering vectors, rotational inertia, 1st law of thermodynamics, pH & equilibrium, limits, and Python lists.",
      short_notes: "- Dot product A·B = |A||B|cosθ; Cross product |A×B| = |A||B|sinθ.\n- ΔG = ΔH - TΔS (< 0 for spontaneous process).\n- pH + pOH = 14 at 298 K.",
      long_notes: "### Class 11 Deep Notes\n- **Conic Sections**: Circle `(x-h)²+(y-k)²=r²`, Parabola `y²=4ax`, Ellipse `x²/a²+y²/b²=1`.",
      formula_sheet: "- `τ = r × F = I·α`\n- `Kp = Kc(RT)^Δn`\n- `nCr = n! / (r!(n-r)!)`",
      key_definitions: "- **Gibbs Free Energy (G)**: Thermodynamic potential predicting spontaneity at constant T and P.\n- **Angular Momentum (L)**: L = r × p = I·ω.",
      important_concepts: "1. Projectile range, max height & time of flight\n2. Le Chatelier's Principle\n3. First-principle derivatives",
      important_questions: [
        "State Le Chatelier's principle and predict the effect of pressure on N₂ + 3H₂ ⇌ 2NH₃.",
        "Derive the moment of inertia of a uniform rod about its center.",
      ],
    },
  },
  {
    classLevel: "Class 12",
    band: "Senior Secondary Board & Entrance",
    papers: [
      {
        subject_name: "Mathematics",
        topic_name: "Matrices, Derivatives & Integrals",
        difficulty: "easy",
        duration_minutes: 45,
        questions: [
          {
            topic_name: "Calculus & Derivatives",
            question_type: "mcq",
            difficulty: "easy",
            prompt: "What is d/dx [tan⁻¹(x)]?",
            options: ["1 / (1 - x²)", "1 / (1 + x²)", "sec²(x)", "-1 / (1 + x²)"],
            correct_answer: "1 / (1 + x²)",
            explanation: "Standard derivative of inverse tangent is 1 / (1 + x²).",
            marks: 2,
          },
          {
            topic_name: "Matrices & Determinants",
            question_type: "numerical",
            difficulty: "easy",
            prompt: "If A is a 3×3 matrix with |A| = 5, find the determinant |2A|.",
            options: [],
            correct_answer: "40",
            explanation: "|kA| = kⁿ|A| = 2³ × 5 = 8 × 5 = 40.",
            marks: 3,
          },
        ],
      },
      {
        subject_name: "Physics",
        topic_name: "Electrostatics, Gauss's Law & Modern Physics",
        difficulty: "medium",
        duration_minutes: 50,
        questions: [
          {
            topic_name: "Electrostatics",
            question_type: "mcq",
            difficulty: "medium",
            prompt: "The SI unit of electric flux is:",
            options: ["N·m²/C", "N/C", "J/C", "V/m"],
            correct_answer: "N·m²/C",
            explanation: "Φ_E = E · A, so unit = (N/C) × m² = N·m²/C (or V·m).",
            marks: 2,
          },
          {
            topic_name: "Photoelectric Effect",
            question_type: "short_answer",
            difficulty: "medium",
            prompt: "Write Einstein's photoelectric equation and state what threshold frequency means.",
            options: [],
            correct_answer: "K_max = hν - φ₀ (where φ₀ = hν₀); threshold frequency ν₀ is the minimum frequency needed to eject photoelectrons from a metal surface.",
            explanation: "Below ν₀, photon energy hν is less than the work function φ₀, so no emission occurs regardless of intensity.",
            marks: 4,
          },
        ],
      },
      {
        subject_name: "Mathematics",
        topic_name: "Definite Integrals, Differential Equations & Bayes' Theorem",
        difficulty: "hard",
        duration_minutes: 60,
        questions: [
          {
            topic_name: "Integration",
            question_type: "numerical",
            difficulty: "hard",
            prompt: "Evaluate ∫₀^(π/2) [sin(x) / (sin(x) + cos(x))] dx. Enter decimal value.",
            options: [],
            correct_answer: "0.785",
            explanation: "Using King's property ∫₀ᵃ f(x)dx = ∫₀ᵃ f(a-x)dx, 2I = ∫₀^(π/2) 1 dx = π/2 => I = π/4 ≈ 0.7854.",
            marks: 5,
          },
          {
            topic_name: "Chemistry: Electrochemistry",
            question_type: "msq",
            difficulty: "hard",
            prompt: "Which statements are TRUE regarding the Nernst Equation E = E° - (0.0591/n) log Q at 298 K?",
            options: [
              "At equilibrium, E_cell = 0 and Q = K_c",
              "Increasing product concentration lowers E_cell",
              "ΔG° = -nFE°_cell",
              "E_cell is an extensive property depending on electrode mass",
            ],
            correct_answer: [
              "At equilibrium, E_cell = 0 and Q = K_c",
              "Increasing product concentration lowers E_cell",
              "ΔG° = -nFE°_cell",
            ],
            explanation: "Cell potential E_cell is an intensive property; at equilibrium E_cell = 0 and ΔG° = -nFE°.",
            marks: 5,
          },
        ],
      },
    ],
    quiz: {
      subject_name: "Computer Science",
      topic_name: "Class 12 Stacks, SQL & Networking",
      difficulty: "hard",
      questions: [
        {
          topic_name: "Data Structures",
          question_type: "mcq",
          difficulty: "easy",
          prompt: "A Stack follows which access principle?",
          options: ["FIFO", "LIFO", "Random Access", "Priority Only"],
          correct_answer: "LIFO",
          explanation: "Last-In, First-Out: push and pop happen at the top.",
          marks: 1,
        },
        {
          topic_name: "SQL",
          question_type: "mcq",
          difficulty: "medium",
          prompt: "Which SQL clause is used to filter grouped aggregate results?",
          options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
          correct_answer: "HAVING",
          explanation: "WHERE filters rows before grouping; HAVING filters groups after GROUP BY.",
          marks: 1,
        },
      ],
    },
    material: {
      subject_name: "Mathematics",
      title: "Class 12 Board & Entrance Compendium — Calculus, Electrostatics, Electrochemistry & SQL",
      summary: "Comprehensive Class 12 revision guide covering definite integration properties, differential equations, Gauss's Law, Nernst equation, and Python/SQL.",
      short_notes: "- King's Property: ∫₀ᵃ f(x)dx = ∫₀ᵃ f(a-x)dx.\n- Gauss's Law: Φ = q_enclosed / ε₀.\n- SQL HAVING filters aggregate groups.",
      long_notes: "### Class 12 Final Prep\n- **Bayes' Theorem**: P(E_i | A) = P(E_i)P(A|E_i) / Σ P(E_j)P(A|E_j).\n- **AC Circuits**: Impedance Z = √(R² + (X_L - X_C)²).",
      formula_sheet: "- `E_cell = E° - (0.0591/n) log Q`\n- `∫ u dv = uv - ∫ v du`\n- `1/f = (n - 1)(1/R₁ - 1/R₂)`",
      key_definitions: "- **Work Function (φ₀)**: Minimum photon energy required to liberate an electron from a metal surface.\n- **Primary Key**: Minimal non-null unique identifier column(s) in a relational table.",
      important_concepts: "1. Continuity & differentiability\n2. Electromagnetic induction & Lenz's law\n3. Coordination compounds & Aldol condensation",
      important_questions: [
        "Evaluate ∫₀^(π/2) sin²x dx using definite integral properties.",
        "State Gauss's theorem and derive the electric field due to an infinitely long charged wire.",
      ],
    },
  },
];

export function ensureSchoolSeeded(db: DatabaseSync): void {
  const existing = db
    .prepare("SELECT COUNT(*) as cnt FROM sample_papers WHERE class_level LIKE 'Class %'")
    .get() as { cnt: number };

  const now = new Date().toISOString();
  const subjectsRows = db.prepare("SELECT id, name FROM subjects").all() as Array<{ id: string; name: string }>;
  const subjectIdByName = new Map(subjectsRows.map((s) => [s.name, s.id]));

  if (!existing || existing.cnt < 12) {

  const insertPaper = db.prepare(
    "INSERT INTO sample_papers (id, user_id, subject_id, subject_name, class_level, topic_name, title, paper_type, difficulty, duration_minutes, total_marks, formats, is_system, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)"
  );
  const insertQuestion = db.prepare(
    "INSERT INTO questions (id, user_id, subject_id, topic_id, sample_paper_id, quiz_id, subject_name, topic_name, question_type, difficulty, prompt, options, correct_answer, explanation, marks, created_at) VALUES (?, NULL, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  const insertQuiz = db.prepare(
    "INSERT INTO quizzes (id, user_id, subject_id, subject_name, class_level, topic_name, title, quiz_mode, difficulty, time_limit_seconds, total_questions, is_system, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)"
  );
  const insertMat = db.prepare(
    `INSERT INTO study_materials (id, user_id, subject_id, subject_name, class_level, is_system, title, file_name, file_type, file_size, storage_path, extracted_text, chunks, summary, short_notes, long_notes, formula_sheet, key_definitions, important_concepts, important_questions, created_at)
     VALUES (?, NULL, ?, ?, ?, 1, ?, ?, 'md', ?, 'builtin://school-curriculum', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const spec of CURRICULUM_CLASSES_1_TO_12) {
    // 1. Seed Easy, Medium, and Hard Sample Papers for each Class 1-12
    for (const p of spec.papers) {
      const pid = crypto.randomUUID();
      const sid = subjectIdByName.get(p.subject_name) ?? null;
      const totalMarks = p.questions.reduce((acc, q) => acc + q.marks, 0);
      const formats = Array.from(new Set(p.questions.map((q) => q.question_type)));
      const diffLabel = p.difficulty.charAt(0).toUpperCase() + p.difficulty.slice(1);
      const title = `${spec.classLevel} ${p.subject_name} (${diffLabel}) — ${p.topic_name}`;

      insertPaper.run(
        pid,
        sid,
        p.subject_name,
        spec.classLevel,
        p.topic_name,
        title,
        "school",
        p.difficulty,
        p.duration_minutes,
        totalMarks,
        JSON.stringify(formats),
        now
      );

      for (const q of p.questions) {
        insertQuestion.run(
          crypto.randomUUID(),
          sid,
          pid,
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

    // 2. Seed Quiz for each Class 1-12
    const qzId = crypto.randomUUID();
    const qSid = subjectIdByName.get(spec.quiz.subject_name) ?? null;
    insertQuiz.run(
      qzId,
      qSid,
      spec.quiz.subject_name,
      spec.classLevel,
      spec.quiz.topic_name,
      `${spec.classLevel}: ${spec.quiz.topic_name}`,
      "subject",
      spec.quiz.difficulty,
      300,
      spec.quiz.questions.length,
      now
    );

    for (const q of spec.quiz.questions) {
      insertQuestion.run(
        crypto.randomUUID(),
        qSid,
        null,
        qzId,
        spec.quiz.subject_name,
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

    // 3. Seed System Study Material for each Class 1-12 (only if not yet seeded)
    const matExists = db
      .prepare("SELECT COUNT(*) as cnt FROM study_materials WHERE is_system = 1 AND class_level = ?")
      .get(spec.classLevel) as { cnt: number };

    if (!matExists || matExists.cnt === 0) {
      const m = spec.material;
      const mSid = subjectIdByName.get(m.subject_name) ?? null;
      const fullText = `${m.title}\n\n${m.summary}\n\n${m.short_notes}\n\n${m.long_notes}\n\n${m.formula_sheet}\n\n${m.key_definitions}`;
      const chunks = [
        { index: 0, text: `${m.title} (${spec.classLevel})\n${m.summary}\n${m.short_notes}` },
        { index: 1, text: `${m.long_notes}\n\nFormulas & Rules:\n${m.formula_sheet}\n\nDefinitions:\n${m.key_definitions}` },
      ];
      insertMat.run(
        crypto.randomUUID(),
        mSid,
        m.subject_name,
        spec.classLevel,
        m.title,
        `${spec.classLevel.toLowerCase().replace(/\s+/g, "-")}-study-guide.md`,
        fullText.length,
        fullText,
        JSON.stringify(chunks),
        m.summary,
        m.short_notes,
        m.long_notes,
        m.formula_sheet,
        m.key_definitions,
        m.important_concepts,
        JSON.stringify(m.important_questions),
        now
      );
    }
  }
  }

  // 4. Seed Official CBSE 2025-26 Curriculum & NCERT/DIKSHA Reference Guides (RAG-searchable)
  const officialSeedExists = db
    .prepare("SELECT COUNT(*) as cnt FROM study_materials WHERE is_system = 1 AND title LIKE 'Official CBSE & NCERT%'")
    .get() as { cnt: number };

  if (!officialSeedExists || officialSeedExists.cnt === 0) {
    const insertRefMat = db.prepare(
      `INSERT INTO study_materials (id, user_id, subject_id, subject_name, class_level, is_system, title, file_name, file_type, file_size, storage_path, extracted_text, chunks, summary, short_notes, long_notes, formula_sheet, key_definitions, important_concepts, important_questions, created_at)
       VALUES (?, NULL, NULL, ?, ?, 1, ?, ?, 'md', ?, 'builtin://official-cbse-ncert', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const guides = [
      {
        subject_name: "General Studies",
        class_level: "Class 10",
        title: "Official CBSE & NCERT Class 10 Board Exam Blueprint (2025–26)",
        file_name: "cbse-class-10-official-blueprint-2025-26.md",
        summary:
          "Official CBSE Class 10 2025–26 Sample Question Paper (SQP), Marking Scheme (MS), and Secondary Curriculum guide across Mathematics (Standard & Basic), Science, Social Science, English, and Computer Applications.",
        short_notes:
          "- CBSE SQPs & Marking Schemes (2025–26): https://cbseacademic.nic.in/SQP_CLASSX_2025-26.html\n- CBSE Secondary Curriculum: https://cbseacademic.nic.in/curriculum_2026.html\n- NCERT Exemplar (Classes 6–12 HOTS): https://ncert.nic.in/exemplar-problems.php\n- DIKSHA NCERT K–12 Textbooks: https://diksha.gov.in/",
        long_notes:
          "### CBSE Class X 2025–26 Official Exam Preparation Guide\n1. **Mathematics Standard & Basic**: Focus on Real Numbers, Polynomials, Quadratic Equations, Arithmetic Progressions, Triangles, Coordinate Geometry, Trigonometry, Surface Areas & Volumes, Statistics, and Probability.\n2. **Science**: Chemical Reactions, Acids/Bases/Salts, Metals & Non-Metals, Carbon Compounds, Life Processes, Control & Coordination, Heredity, Light (Reflection/Refraction), Electricity, Magnetic Effects.\n3. **Marking Scheme Strategy**: CBSE awards step-marking for formulas, substitutions, ray diagrams, and balanced chemical equations.",
        formula_sheet:
          "- `Quadratic Roots: x = (-b ± √(b² - 4ac)) / 2a`\n- `AP n-th term: a_n = a + (n-1)d`\n- `Ohm's Law: V = I·R`, `Mirror: 1/f = 1/v + 1/u`",
        key_definitions:
          "- **Marking Scheme (MS)**: Official CBSE step-by-step rubric showing how marks are distributed per answer step.\n- **NCERT Exemplar**: Official NCERT HOTS problem book bridging board questions and competitive exams.",
        important_concepts:
          "1. Step-wise CBSE board answer presentation\n2. Competency-based & case-study MCQs\n3. NCERT Exemplar HOTS problem solving",
        important_questions: [
          "Explain the difference between CBSE Class 10 Mathematics Standard and Basic papers.",
          "How do NCERT Exemplar problems help prepare for CBSE competency-based questions?",
        ],
      },
      {
        subject_name: "General Studies",
        class_level: "Class 12",
        title: "Official CBSE & NCERT Class 12 Board + Exemplar Guide (2025–26)",
        file_name: "cbse-class-12-official-blueprint-2025-26.md",
        summary:
          "Official CBSE Class 12 2025–26 SQP, Previous-Year Compartment/Main Question Papers, Senior Secondary Curriculum, NCERT Exemplar, SWAYAM & PM e-VIDYA reference guide.",
        short_notes:
          "- Class XII SQPs & MS (2025–26): https://cbseacademic.nic.in/SQP_CLASSXII_2025-26.html\n- Previous Years' Papers: https://www.cbse.gov.in/cbsenew/question-paper.html\n- Senior Secondary Curriculum: https://cbseacademic.nic.in/curriculum_2026.html\n- SWAYAM & PM e-VIDYA: https://swayam.gov.in/ | https://pmevidya.education.gov.in/",
        long_notes:
          "### CBSE Class XII 2025–26 Official Preparation Guide\n1. **Physics & Chemistry**: Master Electrostatics, Current Electricity, Optics, Dual Nature, Electrochemistry, Chemical Kinetics, d/f-block, and Organic Name Reactions.\n2. **Mathematics & Computer Science**: Focus on Matrices/Determinants, Continuity & Differentiability, Integrals, Differential Equations, Vectors/3D, Probability, Python File Handling, Stacks, and SQL.\n3. **Open Portals**: Use DIKSHA, NROER, SWAYAM, and PM e-VIDYA for free video lectures and digital NCERT textbooks across Classes 1–12.",
        formula_sheet:
          "- `Gauss's Law: ∮ E·dA = q / ε₀`\n- `Nernst Equation: E = E° - (0.0591/n) log Q`\n- `Bayes' Theorem: P(A|B) = P(B|A)P(A) / P(B)`",
        key_definitions:
          "- **DIKSHA**: Ministry of Education's digital textbook & QR-lesson infrastructure for Classes 1–12.\n- **SWAYAM / PM e-VIDYA**: National MOOCs and Swayam Prabha TV channels covering Classes 1–12.",
        important_concepts:
          "1. Case-based & assertion-reason questions\n2. Previous-year board paper timed practice\n3. Official CBSE Marking Scheme alignment",
        important_questions: [
          "Summarize the CBSE Class 12 Computer Science syllabus sections (Python, SQL, Networks).",
          "How can DIKSHA, NROER, SWAYAM, and PM e-VIDYA supplement NCERT textbooks?",
        ],
      },
    ];

    for (const g of guides) {
      const fullText = `${g.title}\n\n${g.summary}\n\n${g.short_notes}\n\n${g.long_notes}\n\n${g.formula_sheet}\n\n${g.key_definitions}`;
      const chunks = [
        { index: 0, text: `${g.title}\n${g.summary}\n${g.short_notes}` },
        { index: 1, text: `${g.long_notes}\n\n${g.formula_sheet}\n\n${g.key_definitions}` },
      ];
      insertRefMat.run(
        crypto.randomUUID(),
        g.subject_name,
        g.class_level,
        g.title,
        g.file_name,
        fullText.length,
        fullText,
        JSON.stringify(chunks),
        g.summary,
        g.short_notes,
        g.long_notes,
        g.formula_sheet,
        g.key_definitions,
        g.important_concepts,
        JSON.stringify(g.important_questions),
        now
      );
    }
  }
}
