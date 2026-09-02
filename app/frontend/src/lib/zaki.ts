/**
 * Zaki Learn — shared domain layer.
 *
 * Everything the app knows about subjects, the curriculum taxonomy, AI calls and
 * per-student mastery lives here so that pages stay thin.
 *
 * Core product rule honoured throughout this file: a student is only ever
 * measured against their own history. No cross-student or population-level
 * comparison, no predictive flags.
 */
import { createClient } from '@metagptx/web-sdk';

export const client = createClient();

/** Single text model used across the app. */
export const TEXT_MODEL = 'gpt-5.5';

export const MATERIAL_BUCKET = 'zaki-materials';

/** Brand assets. */
export const ASSETS = {
  mascot:
    'https://mgx-backend-cdn.metadl.com/generate/images/1562707/2026-08-28/vltuqeqcakma/zaki-mascot-owl.png',
  masteryBadge:
    'https://mgx-backend-cdn.metadl.com/generate/images/1562707/2026-08-28/vltuqticaklq/badge-mastery-star.png',
  heroClassroom:
    'https://mgx-backend-cdn.metadl.com/generate/images/1562707/2026-08-28/vlttytycakkq/hero-classroom-kids-learning.png',
  arabicModule:
    'https://mgx-backend-cdn.metadl.com/generate/images/1562707/2026-08-28/vlttzaqcakka/arabic-module-letters.png',
};

/* ------------------------------------------------------------------ subjects */

export type SubjectKey = 'english' | 'math' | 'science' | 'arabic';

export interface SubjectMeta {
  key: SubjectKey;
  label: string;
  emoji: string;
  /** Tailwind text colour token. */
  text: string;
  /** Tailwind background colour token. */
  bg: string;
  /** Soft tinted surface. */
  soft: string;
  border: string;
  rtl: boolean;
}

export const SUBJECTS: Record<SubjectKey, SubjectMeta> = {
  english: {
    key: 'english',
    label: 'English',
    emoji: '📚',
    text: 'text-subject-english',
    bg: 'bg-subject-english',
    soft: 'bg-subject-english/10',
    border: 'border-subject-english/35',
    rtl: false,
  },
  math: {
    key: 'math',
    label: 'Math',
    emoji: '➗',
    text: 'text-subject-math',
    bg: 'bg-subject-math',
    soft: 'bg-subject-math/10',
    border: 'border-subject-math/35',
    rtl: false,
  },
  science: {
    key: 'science',
    label: 'Science',
    emoji: '🔬',
    text: 'text-subject-science',
    bg: 'bg-subject-science',
    soft: 'bg-subject-science/10',
    border: 'border-subject-science/35',
    rtl: false,
  },
  arabic: {
    key: 'arabic',
    label: 'Arabic',
    emoji: '🕌',
    text: 'text-subject-arabic',
    bg: 'bg-subject-arabic',
    soft: 'bg-subject-arabic/10',
    border: 'border-subject-arabic/35',
    rtl: true,
  },
};

export const SUBJECT_ORDER: SubjectKey[] = ['english', 'math', 'science', 'arabic'];

export function subjectOf(key?: string | null): SubjectMeta {
  return SUBJECTS[(key as SubjectKey) ?? 'english'] ?? SUBJECTS.english;
}

/* --------------------------------------------------------------- curriculum */

export interface TopicOption {
  id: string;
  label: string;
}

export interface TopicCategory {
  id: string;
  subject: SubjectKey;
  label: string;
  /** Extra words the teacher might type when searching for this category. */
  aliases: string[];
  topics: TopicOption[];
}

export const CURRICULUM: TopicCategory[] = [
  {
    id: 'en-grammar',
    subject: 'english',
    label: 'Grammar',
    aliases: ['parts of speech', 'sentence', 'verb', 'noun'],
    topics: [
      { id: 'en-grammar-subject-verb', label: 'Subject–verb agreement' },
      { id: 'en-grammar-tenses', label: 'Verb tenses' },
      { id: 'en-grammar-pronouns', label: 'Pronouns and antecedents' },
      { id: 'en-grammar-adjectives', label: 'Adjectives and adverbs' },
      { id: 'en-grammar-prepositions', label: 'Prepositions' },
    ],
  },
  {
    id: 'en-writing',
    subject: 'english',
    label: 'Writing',
    aliases: ['essay', 'paragraph', 'compose', 'punctuation'],
    topics: [
      { id: 'en-writing-topic-sentence', label: 'Topic sentences' },
      { id: 'en-writing-paragraph', label: 'Paragraph structure' },
      { id: 'en-writing-transitions', label: 'Transition words' },
      { id: 'en-writing-punctuation', label: 'Commas and end punctuation' },
      { id: 'en-writing-revision', label: 'Revising and editing' },
    ],
  },
  {
    id: 'en-reading',
    subject: 'english',
    label: 'Reading comprehension',
    aliases: ['comprehension', 'passage', 'summarize', 'inference'],
    topics: [
      { id: 'en-reading-main-idea', label: 'Main idea' },
      { id: 'en-reading-summarizing', label: 'Summarizing in your own words' },
      { id: 'en-reading-inference', label: 'Drawing inferences' },
      { id: 'en-reading-connecting', label: 'Connecting ideas across a passage' },
      { id: 'en-reading-recall', label: 'Recalling details from memory' },
    ],
  },
  {
    id: 'en-vocab',
    subject: 'english',
    label: 'Vocabulary and spelling',
    aliases: ['spelling', 'words', 'prefix', 'suffix'],
    topics: [
      { id: 'en-vocab-context', label: 'Word meaning from context' },
      { id: 'en-vocab-affixes', label: 'Prefixes and suffixes' },
      { id: 'en-vocab-synonyms', label: 'Synonyms and antonyms' },
      { id: 'en-vocab-homophones', label: 'Homophones' },
    ],
  },
  {
    id: 'ma-number',
    subject: 'math',
    label: 'Number sense',
    aliases: ['place value', 'rounding', 'compare'],
    topics: [
      { id: 'ma-number-place-value', label: 'Place value' },
      { id: 'ma-number-rounding', label: 'Rounding' },
      { id: 'ma-number-comparing', label: 'Comparing and ordering numbers' },
    ],
  },
  {
    id: 'ma-operations',
    subject: 'math',
    label: 'Operations',
    aliases: ['add', 'subtract', 'multiply', 'divide', 'times tables'],
    topics: [
      { id: 'ma-ops-multi-digit-add', label: 'Multi-digit addition and subtraction' },
      { id: 'ma-ops-multiplication', label: 'Multiplication facts and strategies' },
      { id: 'ma-ops-division', label: 'Division with remainders' },
      { id: 'ma-ops-order', label: 'Order of operations' },
    ],
  },
  {
    id: 'ma-fractions',
    subject: 'math',
    label: 'Fractions and decimals',
    aliases: ['fraction', 'decimal', 'percent'],
    topics: [
      { id: 'ma-frac-equivalent', label: 'Equivalent fractions' },
      { id: 'ma-frac-add', label: 'Adding fractions with unlike denominators' },
      { id: 'ma-frac-decimals', label: 'Fraction and decimal conversion' },
    ],
  },
  {
    id: 'ma-geometry',
    subject: 'math',
    label: 'Geometry and measurement',
    aliases: ['shape', 'area', 'perimeter', 'angle'],
    topics: [
      { id: 'ma-geo-perimeter-area', label: 'Perimeter and area' },
      { id: 'ma-geo-angles', label: 'Angles and lines' },
      { id: 'ma-geo-units', label: 'Measurement units' },
    ],
  },
  {
    id: 'ma-word',
    subject: 'math',
    label: 'Word problems',
    aliases: ['story problem', 'reasoning'],
    topics: [
      { id: 'ma-word-one-step', label: 'One-step word problems' },
      { id: 'ma-word-multi-step', label: 'Multi-step word problems' },
      { id: 'ma-word-extra-info', label: 'Problems with extra information' },
    ],
  },
  {
    id: 'sc-life',
    subject: 'science',
    label: 'Life science',
    aliases: ['plants', 'animals', 'body', 'habitat'],
    topics: [
      { id: 'sc-life-plants', label: 'Plant parts and photosynthesis' },
      { id: 'sc-life-food-chains', label: 'Food chains and habitats' },
      { id: 'sc-life-body', label: 'Human body systems' },
    ],
  },
  {
    id: 'sc-earth',
    subject: 'science',
    label: 'Earth and space',
    aliases: ['weather', 'planets', 'rocks', 'water cycle'],
    topics: [
      { id: 'sc-earth-water-cycle', label: 'The water cycle' },
      { id: 'sc-earth-weather', label: 'Weather and climate' },
      { id: 'sc-earth-solar-system', label: 'The solar system' },
    ],
  },
  {
    id: 'sc-physical',
    subject: 'science',
    label: 'Physical science',
    aliases: ['matter', 'force', 'energy', 'magnet'],
    topics: [
      { id: 'sc-phys-matter', label: 'States of matter' },
      { id: 'sc-phys-forces', label: 'Forces and motion' },
      { id: 'sc-phys-energy', label: 'Energy and heat' },
    ],
  },
  {
    id: 'sc-method',
    subject: 'science',
    label: 'Scientific method',
    aliases: ['experiment', 'hypothesis', 'observation'],
    topics: [
      { id: 'sc-method-hypothesis', label: 'Forming a hypothesis' },
      { id: 'sc-method-variables', label: 'Variables in an experiment' },
      { id: 'sc-method-conclusions', label: 'Drawing conclusions from data' },
    ],
  },
  {
    id: 'ar-letters',
    subject: 'arabic',
    label: 'Arabic letters and sounds',
    aliases: ['alphabet', 'huruf', 'harakat', 'letters'],
    topics: [
      { id: 'ar-letters-forms', label: 'Letter forms (initial, medial, final)' },
      { id: 'ar-letters-harakat', label: 'Short vowels (harakat)' },
      { id: 'ar-letters-sun-moon', label: 'Sun and moon letters' },
    ],
  },
  {
    id: 'ar-vocab',
    subject: 'arabic',
    label: 'Arabic vocabulary',
    aliases: ['words', 'mufradat', 'family', 'colours'],
    topics: [
      { id: 'ar-vocab-family', label: 'Family and home words' },
      { id: 'ar-vocab-school', label: 'School and classroom words' },
      { id: 'ar-vocab-numbers', label: 'Numbers and colours' },
    ],
  },
  {
    id: 'ar-grammar',
    subject: 'arabic',
    label: 'Arabic grammar',
    aliases: ['nahw', 'sentence', 'idafa', 'gender'],
    topics: [
      { id: 'ar-grammar-definite', label: 'The definite article (al-)' },
      { id: 'ar-grammar-gender', label: 'Masculine and feminine nouns' },
      { id: 'ar-grammar-nominal', label: 'Nominal sentences' },
      { id: 'ar-grammar-idafa', label: 'Possessive construction (idafa)' },
    ],
  },
  {
    id: 'ar-reading',
    subject: 'arabic',
    label: 'Arabic reading and writing',
    aliases: ['qiraa', 'kitaba', 'passage', 'handwriting'],
    topics: [
      { id: 'ar-reading-short-text', label: 'Reading a short vowelled text' },
      { id: 'ar-reading-comprehension', label: 'Answering questions about a text' },
      { id: 'ar-writing-sentences', label: 'Writing simple sentences' },
    ],
  },
];

export function categoriesForSubject(subject: SubjectKey): TopicCategory[] {
  return CURRICULUM.filter((c) => c.subject === subject);
}

export function findTopic(topicId: string): { category: TopicCategory; topic: TopicOption } | null {
  for (const category of CURRICULUM) {
    const topic = category.topics.find((t) => t.id === topicId);
    if (topic) return { category, topic };
  }
  return null;
}

export function topicLabel(topicId: string): string {
  return findTopic(topicId)?.topic.label ?? topicId;
}

/** POS-style search: match category name, alias, or any sub-topic label. */
export function searchCategories(subject: SubjectKey, query: string): TopicCategory[] {
  const pool = categoriesForSubject(subject);
  const q = query.trim().toLowerCase();
  if (!q) return pool;
  return pool.filter((category) => {
    if (category.label.toLowerCase().includes(q)) return true;
    if (category.aliases.some((a) => a.includes(q))) return true;
    return category.topics.some((t) => t.label.toLowerCase().includes(q));
  });
}

/* -------------------------------------------------------------------- types */

export interface StudentRow {
  id: number;
  name: string;
  avatar?: string;
  grade?: string;
  subjects?: string;
  login_username?: string;
  guiding_attempts?: number;
  focus_overrides?: string;
  show_improving?: string;
  parent_link_status?: string;
  parent_contact?: string;
  created_by_role?: string;
  starting_point?: string;
  created_at?: string;
  /** Which named class this student sits in. Missing means the teacher's first class. */
  class_id?: number;
  /** True when this student uses their own Homework Mix instead of the class default. */
  hw_mix_override?: boolean;
  hw_today_pct?: number;
  hw_improving_pct?: number;
  hw_past_pct?: number;
  hw_mastery_pct?: number;
  /** 1..5 difficulty override. 0 or missing means follow the class default. */
  hw_difficulty?: number;
}

/** One named class owned by a teacher. A teacher may own several. */
export interface ClassSettingsRow {
  id: number;
  class_name: string;
  default_focus?: string;
  guiding_attempts?: number;
  show_improving_to_students?: boolean;
  hw_today_pct?: number;
  hw_improving_pct?: number;
  hw_past_pct?: number;
  hw_mastery_pct?: number;
  hw_difficulty?: number;
  created_at?: string;
}

export interface ExamQuestion {
  id: string;
  topic_id: string;
  concept: string;
  /**
   * Supporting material the child reads before answering: a reading passage, a
   * short text, a data listing, or the setup facts of a word problem. Kept apart
   * from `prompt` so the UI can render it as its own distinct block.
   */
  passage?: string;
  /** The question itself, with no supporting material mixed in. */
  prompt: string;
  choices?: string[];
  answer: string;
  explanation: string;
}

export interface ExamRow {
  id: number;
  student_id: number;
  subject: SubjectKey;
  title: string;
  status: 'draft' | 'sent' | 'completed';
  source?: string;
  focus_topics?: string;
  ai_version?: string;
  current_version?: string;
  edited_by_teacher?: boolean;
  delivery?: string;
  score?: number;
  total?: number;
  version_note?: string;
  created_at?: string;
}

export interface AttemptRow {
  id: number;
  exam_id?: number;
  student_id: number;
  subject?: string;
  topic?: string;
  concept?: string;
  question_index?: number;
  question?: string;
  student_answer?: string;
  correct_answer?: string;
  is_correct?: boolean;
  feedback?: string;
  guiding_rounds?: number;
  resolved_after_tutoring?: boolean;
  created_at?: string;
}

export interface MasteryRow {
  id: number;
  student_id: number;
  subject?: string;
  topic?: string;
  status?: 'improving' | 'mastered';
  correct_count?: number;
  attempt_count?: number;
  best_streak?: number;
  mastered_via_self_practice?: boolean;
  counts_toward_official?: boolean;
  last_concept_missed?: string;
}

export interface ActivityRow {
  id: number;
  student_id: number;
  subject?: string;
  topic?: string;
  kind?: string;
  detail?: string;
  day_label?: string;
  time_of_day?: string;
  clock?: string;
  minutes?: number;
  regenerations?: number;
  created_at?: string;
}

export interface LessonRow {
  id: number;
  student_id: number;
  subject: SubjectKey;
  topic: string;
  is_today?: boolean;
  source?: string;
  material_html?: string;
  material_image_bucket?: string;
  material_image_key?: string;
  applies_to_mastery?: boolean;
  explanation?: string;
  explanation_style?: string;
  regen_count?: number;
  practice_set?: string;
  created_at?: string;
}

export interface CelebrationRow {
  id: number;
  student_id: number;
  subject?: string;
  topic?: string;
  kind?: string;
  message?: string;
  from_role?: string;
  ai_drafted?: boolean;
  seen_by_student?: boolean;
  public_shoutout?: boolean;
  hide_score?: boolean;
  created_at?: string;
}

export interface IncentiveRow {
  id: number;
  student_id: number;
  owner_role?: string;
  kind?: string;
  goal?: string;
  incentive?: string;
  effort_based?: boolean;
  active?: boolean;
}

/**
 * One time a teacher personally handled a repeated-mistake flag.
 * Kept forever so a concept that comes back can be shown as recurring rather
 * than starting again from zero.
 */
export interface MistakeResolutionRow {
  id: number;
  student_id: number;
  concept?: string;
  subject?: string;
  /** Total misses on this concept at the moment the teacher marked it handled. */
  misses_at_resolution?: number;
  /** 1 the first time it was raised, 2 when the same idea came back, and so on. */
  occurrence?: number;
  note?: string;
  created_at?: string;
}

/* ---------------------------------------------------------------- utilities */

export function parseList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

/** Words that typically open a question or a direct instruction to the child. */
const QUESTION_OPENER =
  /^(what|which|who|whom|whose|when|where|why|how|name|list|write|explain|describe|choose|pick|select|identify|circle|underline|solve|calculate|work out|find|complete|fill|state|give|rewrite|read the|based on|according to|using the|in your own words|true or false|does|do|did|is|are|was|were|can|could|should|would|will)\b/i;

/**
 * Split supporting material away from the question itself.
 *
 * Newly generated questions arrive with the two already separated. Older stored
 * exams packed the passage into `prompt`, so a conservative fallback recovers
 * the split: only when the text has several blocks, is long enough to really be
 * carrying material, and the final block reads like the actual question.
 */
export function splitQuestionParts(
  prompt: string,
  passage = '',
): { passage: string; prompt: string } {
  const cleanPassage = passage.trim();
  const cleanPrompt = prompt.trim();

  if (cleanPassage) {
    // Some models echo the passage back at the top of the prompt; drop the echo.
    if (cleanPrompt.startsWith(cleanPassage)) {
      const rest = cleanPrompt.slice(cleanPassage.length).trim();
      if (rest) return { passage: cleanPassage, prompt: rest };
    }
    return { passage: cleanPassage, prompt: cleanPrompt };
  }

  const blocks = cleanPrompt
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
  if (blocks.length < 2 || cleanPrompt.length < 160) {
    return { passage: '', prompt: cleanPrompt };
  }

  const last = blocks[blocks.length - 1];
  if (last.length > 240) return { passage: '', prompt: cleanPrompt };
  if (!/\?\s*$/.test(last) && !QUESTION_OPENER.test(last)) {
    return { passage: '', prompt: cleanPrompt };
  }

  return { passage: blocks.slice(0, -1).join('\n\n'), prompt: last };
}

export function parseQuestions(raw?: string | null): ExamQuestion[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((q) => q && typeof q === 'object')
      .map((q, index) => {
        const parts = splitQuestionParts(String(q.prompt ?? ''), String(q.passage ?? ''));
        return {
          id: String(q.id ?? `q${index + 1}`),
          topic_id: String(q.topic_id ?? ''),
          concept: String(q.concept ?? 'general'),
          passage: parts.passage || undefined,
          prompt: parts.prompt,
          choices: Array.isArray(q.choices) && q.choices.length ? q.choices.map(String) : undefined,
          answer: String(q.answer ?? ''),
          explanation: String(q.explanation ?? ''),
        };
      });
  } catch {
    return [];
  }
}

export function studentSubjects(student?: StudentRow | null): SubjectKey[] {
  const keys = (student?.subjects ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean) as SubjectKey[];
  const valid = keys.filter((k) => SUBJECT_ORDER.includes(k));
  return valid.length ? valid : ['english'];
}

/** How many guiding questions this student sees before the answer is revealed. */
export function guidingAttemptsFor(
  student?: StudentRow | null,
  settings?: ClassSettingsRow | null,
): number {
  if (student?.guiding_attempts && student.guiding_attempts > 0) return student.guiding_attempts;
  if (settings?.guiding_attempts && settings.guiding_attempts > 0) return settings.guiding_attempts;
  return 2;
}

export function hasIndividualExceptions(student?: StudentRow | null): boolean {
  if (!student) return false;
  if (parseList(student.focus_overrides).length > 0) return true;
  if (student.guiding_attempts && student.guiding_attempts > 0) return true;
  if (student.show_improving && student.show_improving !== 'inherit') return true;
  return false;
}

export function showImprovingTo(
  student?: StudentRow | null,
  settings?: ClassSettingsRow | null,
): boolean {
  if (student?.show_improving === 'show') return true;
  if (student?.show_improving === 'hide') return false;
  return settings?.show_improving_to_students !== false;
}

/** Effective exam focus = class defaults + this student's exceptions. */
export function effectiveFocus(
  student?: StudentRow | null,
  settings?: ClassSettingsRow | null,
): { classDefaults: string[]; exceptions: string[]; all: string[] } {
  const classDefaults = parseList(settings?.default_focus);
  const exceptions = parseList(student?.focus_overrides);
  const all = Array.from(new Set([...classDefaults, ...exceptions]));
  return { classDefaults, exceptions, all };
}

/* ------------------------------------------------------------ homework mix */

/**
 * The four places homework questions can come from. The teacher decides how
 * much comes from each; AI picks the concepts and questions inside them.
 */
export type HomeworkSource = 'today' | 'improving' | 'past' | 'mastery';

export interface HomeworkMix {
  today: number;
  improving: number;
  past: number;
  mastery: number;
}

export const HOMEWORK_SOURCE_ORDER: HomeworkSource[] = [
  'today',
  'improving',
  'past',
  'mastery',
];

export const HOMEWORK_SOURCES: Record<
  HomeworkSource,
  { label: string; blurb: string; field: keyof HomeworkMix; accent: string }
> = {
  today: {
    label: "Today's Lesson",
    blurb: 'The material being taught right now.',
    field: 'today',
    accent: 'text-primary',
  },
  improving: {
    label: 'Still Improving',
    blurb: 'Ideas that have not settled yet.',
    field: 'improving',
    accent: 'text-improving',
  },
  past: {
    label: 'Past Lessons',
    blurb: 'Earlier material, revisited so it sticks.',
    field: 'past',
    accent: 'text-foreground',
  },
  mastery: {
    label: 'Mastery',
    blurb: 'Mastered work, checked or stretched.',
    field: 'mastery',
    accent: 'text-mastered',
  },
};

/** The starting point offered to a brand new class. */
export const DEFAULT_HOMEWORK_MIX: HomeworkMix = {
  today: 40,
  improving: 30,
  past: 20,
  mastery: 10,
};

export const HOMEWORK_MIX_TARGET = 100;

export const MIX_INCOMPLETE_MESSAGE =
  'Adjust the Homework Mix to exactly 100% to continue.';

export function mixTotal(mix: HomeworkMix): number {
  return HOMEWORK_SOURCE_ORDER.reduce((sum, key) => sum + (mix[key] || 0), 0);
}

/** A mix may only be saved when it lands on exactly 100%. Nothing is auto-fixed. */
export function isMixComplete(mix: HomeworkMix): boolean {
  return mixTotal(mix) === HOMEWORK_MIX_TARGET;
}

/**
 * Change one category and leave the other three untouched.
 *
 * There is deliberately no normalisation here: if the teacher raises Mastery by
 * 10, the total becomes 110 and the UI says so. Silently taking 10 away from
 * another category would overwrite a decision the teacher made on purpose.
 */
export function setMixValue(mix: HomeworkMix, key: HomeworkSource, value: number): HomeworkMix {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return { ...mix, [key]: clamped };
}

function readMix(
  source: Partial<Record<'hw_today_pct' | 'hw_improving_pct' | 'hw_past_pct' | 'hw_mastery_pct', number | undefined>>,
  fallback: HomeworkMix,
): HomeworkMix {
  const raw = [
    source.hw_today_pct,
    source.hw_improving_pct,
    source.hw_past_pct,
    source.hw_mastery_pct,
  ];
  // A class saved before the Homework Mix existed has nothing stored at all.
  if (raw.every((value) => value === undefined || value === null)) return { ...fallback };
  return {
    today: source.hw_today_pct ?? 0,
    improving: source.hw_improving_pct ?? 0,
    past: source.hw_past_pct ?? 0,
    mastery: source.hw_mastery_pct ?? 0,
  };
}

/** Convert a mix back into the stored column names. */
export function mixToFields(mix: HomeworkMix): {
  hw_today_pct: number;
  hw_improving_pct: number;
  hw_past_pct: number;
  hw_mastery_pct: number;
} {
  return {
    hw_today_pct: mix.today,
    hw_improving_pct: mix.improving,
    hw_past_pct: mix.past,
    hw_mastery_pct: mix.mastery,
  };
}

export function classHomeworkMix(settings?: ClassSettingsRow | null): HomeworkMix {
  if (!settings) return { ...DEFAULT_HOMEWORK_MIX };
  return readMix(settings, DEFAULT_HOMEWORK_MIX);
}

/**
 * The mix a student actually gets. Students inherit their class unless the
 * teacher has explicitly given them their own.
 */
export function studentHomeworkMix(
  student?: StudentRow | null,
  settings?: ClassSettingsRow | null,
): { mix: HomeworkMix; inherited: boolean } {
  const classMix = classHomeworkMix(settings);
  if (!student?.hw_mix_override) return { mix: classMix, inherited: true };
  return { mix: readMix(student, classMix), inherited: false };
}

/* Difficulty is deliberately separate from the mix: the mix says what the
 * homework is about, difficulty says how hard it is. */

export const DIFFICULTY_MIN = 1;
export const DIFFICULTY_MAX = 5;
export const DEFAULT_DIFFICULTY = 3;

export const DIFFICULTY_LABELS: Record<number, string> = {
  1: 'Easy',
  2: 'Fairly easy',
  3: 'Medium',
  4: 'Fairly hard',
  5: 'Hard',
};

export function difficultyLabel(value: number): string {
  return DIFFICULTY_LABELS[value] ?? DIFFICULTY_LABELS[DEFAULT_DIFFICULTY];
}

/** Difficulty is relative to the student: Medium for one child is not Medium for another. */
export function difficultyFor(
  student?: StudentRow | null,
  settings?: ClassSettingsRow | null,
): { value: number; inherited: boolean } {
  if (student?.hw_difficulty && student.hw_difficulty > 0) {
    return { value: student.hw_difficulty, inherited: false };
  }
  if (settings?.hw_difficulty && settings.hw_difficulty > 0) {
    return { value: settings.hw_difficulty, inherited: true };
  }
  return { value: DEFAULT_DIFFICULTY, inherited: true };
}

/**
 * Students belonging to one named class. Anyone created before classes existed
 * has no `class_id` and stays with the teacher's first class.
 */
export function studentsInClass(
  students: StudentRow[],
  classId: number,
  fallbackClassId?: number,
): StudentRow[] {
  return students.filter((student) => {
    const assigned =
      student.class_id && student.class_id > 0 ? student.class_id : fallbackClassId ?? 0;
    return assigned === classId;
  });
}

export function dayLabel(date = new Date()): string {
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function clockLabel(date = new Date()): string {
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function timeOfDay(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

/**
 * Wrapped HTTP errors bury the real reason a few levels down, so a teacher used
 * to see "Request failed with status code 500" for something as ordinary as an
 * empty AI balance. Dig for the server's own words first.
 */
function deepDetail(value: unknown, depth = 0): string {
  if (depth > 4 || !value) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value !== 'object') return '';
  const node = value as Record<string, unknown>;
  for (const key of ['detail', 'error_message', 'msg']) {
    const found = deepDetail(node[key], depth + 1);
    if (found) return found;
  }
  const nestedMessage = node.error;
  if (nestedMessage && typeof nestedMessage === 'object') {
    const found = deepDetail((nestedMessage as Record<string, unknown>).message, depth + 1);
    if (found) return found;
  }
  for (const key of ['data', 'response', 'body', 'cause', 'error']) {
    const found = deepDetail(node[key], depth + 1);
    if (found) return found;
  }
  return '';
}

/**
 * Who is reading the message. A teacher gets homework wording and a recovery
 * action on their own draft; an adult self-learner must never be told to
 * "rebuild versions" for a class they are not part of.
 */
export type ErrorAudience = 'teacher' | 'learner' | 'admin';

/** Turn known infrastructure failures into something the reader can act on. */
function friendlyReason(raw: string, audience: ErrorAudience): string {
  const text = raw.toLowerCase();
  const pick = (teacher: string, learner: string, admin: string) =>
    audience === 'learner' ? learner : audience === 'admin' ? admin : teacher;

  // The school's own key is checked before the platform balance, because an
  // Anthropic credit failure also says "balance" and must not be reported as
  // the platform wallet running out.
  if (text.includes('both ai providers failed')) {
    return pick(
      'Neither the platform AI nor the school\'s own Anthropic key could write the questions. Check both in settings, then use "Rebuild all versions". Your draft and your own questions are safe.',
      'No new questions can be written right now because both AI providers are unavailable. Once one is working again you can carry on. Your goal and your progress are saved.',
      `Both providers failed platform-wide. ${raw} Saved data is unaffected.`,
    );
  }
  if (text.includes('anthropic')) {
    if (text.includes('rejected') || text.includes('invalid')) {
      return pick(
        'The school\'s own Anthropic key was rejected, so Zaki could not draft questions. Ask an administrator to check the key. Your own questions still work.',
        'The AI key set up for this platform was rejected, so no new questions can be written right now. Your goal and your progress are saved.',
        'The saved Anthropic key was rejected. Replace it in settings, or switch the provider mode back to the platform AI.',
      );
    }
    if (text.includes('credit balance') || text.includes('run out')) {
      return pick(
        'The school\'s own Anthropic key has run out of credit, so Zaki could not draft questions. Ask an administrator to top it up, then use "Rebuild all versions". Your draft is safe.',
        'The AI key set up for this platform has run out of credit, so no new questions can be written right now. Your goal and your progress are saved.',
        'The saved Anthropic key has run out of credit. Top the key up at Anthropic, or switch the provider mode back to the platform AI.',
      );
    }
    if (text.includes('does not recognise the model') || text.includes('not_found')) {
      return pick(
        'The school\'s own AI key cannot use the model it was pointed at, so Zaki could not draft questions. Ask an administrator to check the model setting.',
        'The AI set up for this platform is misconfigured, so no new questions can be written right now. Your goal and your progress are saved.',
        'Anthropic rejected the configured model. Set ANTHROPIC_MODEL to a model the saved key is allowed to call.',
      );
    }
    return pick(
      'The school\'s own AI key returned an error, so Zaki could not draft questions. Wait a moment and retry, or ask an administrator to check the key.',
      'The AI could not answer just now. Try again in a moment. Your goal and your progress are saved.',
      `The saved Anthropic key returned an error. ${raw}`,
    );
  }
  if (text.includes('balance') && (text.includes('insufficient') || text.includes('top up'))) {
    return pick(
      'Zaki could not write the questions because the AI balance has run out. Top up in settings, then use "Rebuild all versions". Your draft and your own questions are safe.',
      'The AI balance on this platform has run out, so no new questions can be written right now. Once it is topped up in settings you can carry on. Your goal and your progress are saved.',
      'The AI balance has run out, so every AI-backed feature is failing platform-wide until it is topped up in settings. Saved data is unaffected.',
    );
  }
  if (text.includes('not configured')) {
    return pick(
      'The AI service is not configured yet, so Zaki cannot draft questions right now. Your own questions still work.',
      'The AI service is not set up yet, so no new questions can be written right now. Your goal and your progress are saved.',
      'The AI service is not configured yet, so AI-backed features are unavailable platform-wide. Saved data is unaffected.',
    );
  }
  if (text.includes('rate limit') || text.includes('too many requests')) {
    return pick(
      'The AI service is busy right now. Wait a moment, then retry the students that need it.',
      'The AI service is busy right now. Wait a moment, then try again.',
      'The AI service is rate limiting requests right now. Wait a moment, then retry.',
    );
  }
  if (text.includes('timeout') || text.includes('timed out')) {
    return pick(
      'That request took too long and stopped. Retry the students that need it.',
      'That took too long and stopped. Try again when you are ready.',
      'That request timed out. Retry it.',
    );
  }
  return raw;
}

export function errorText(error: unknown, audience: ErrorAudience = 'teacher'): string {
  const detail = deepDetail(error);
  if (detail) return friendlyReason(detail, audience);
  const message = (error as { message?: string })?.message;
  return message ? friendlyReason(message, audience) : 'Something went wrong';
}

/* ------------------------------------------------------------------ AI layer */

function extractJsonBlock(text: string): string {
  let body = text.trim();
  if (body.startsWith('```')) {
    const fenced = body.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenced) body = fenced[1].trim();
  }
  const firstArray = body.indexOf('[');
  const firstObject = body.indexOf('{');
  const start =
    firstArray >= 0 && (firstObject < 0 || firstArray < firstObject) ? firstArray : firstObject;
  const lastArray = body.lastIndexOf(']');
  const lastObject = body.lastIndexOf('}');
  const end = Math.max(lastArray, lastObject);
  if (start >= 0 && end > start) return body.slice(start, end + 1);
  return body;
}

/** Which provider answered the last request, for the executive panel only. */
export interface ProviderStatus {
  mode: 'platform' | 'own' | 'fallback';
  active: 'platform' | 'own' | 'platform_then_own';
  platform_configured: boolean;
  own_key_configured: boolean;
  own_provider: string | null;
  own_model: string | null;
}

/** Read the current AI routing. Never returns a key, only the routing shape. */
export async function providerStatus(): Promise<ProviderStatus> {
  const response = await client.apiCall.invoke({
    url: '/api/v1/ai/provider',
    method: 'GET',
    data: {},
  });
  return response.data as ProviderStatus;
}

/**
 * The one text-generation seam for the whole app.
 *
 * The browser never holds an AI key and never picks a provider. It posts the
 * messages to our own endpoint, and the backend decides whether the platform
 * balance or the school's own Anthropic key answers.
 */
export async function generateText(
  system: string,
  user: string,
  options: { temperature?: number; maxTokens?: number } = {},
): Promise<string> {
  const response = await client.apiCall.invoke({
    url: '/api/v1/ai/gentxt',
    method: 'POST',
    data: {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      model: TEXT_MODEL,
      ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
      ...(options.maxTokens !== undefined ? { max_tokens: options.maxTokens } : {}),
    },
    options: { timeout: 600_000 },
  });
  return String(response?.data?.content ?? '').trim();
}

async function rawText(system: string, user: string): Promise<string> {
  return generateText(system, user);
}

/**
 * Ask the model for JSON, then validate. One repair round before giving up so a
 * requirement-critical flow never fails on a stray backtick.
 */
async function genJson<T>(
  system: string,
  user: string,
  validate: (value: unknown) => T,
): Promise<T> {
  const first = await rawText(`${system}\nReturn ONLY valid JSON. No prose, no code fences.`, user);
  try {
    return validate(JSON.parse(extractJsonBlock(first)));
  } catch {
    const repaired = await rawText(
      'You repair malformed JSON. Return ONLY the corrected JSON value, nothing else.',
      extractJsonBlock(first),
    );
    return validate(JSON.parse(extractJsonBlock(repaired)));
  }
}

function validateQuestions(value: unknown, fallbackTopics: string[]): ExamQuestion[] {
  const list = Array.isArray(value)
    ? value
    : Array.isArray((value as { questions?: unknown[] })?.questions)
      ? (value as { questions: unknown[] }).questions
      : null;
  if (!list || !list.length) throw new Error('No questions returned');
  const questions = list.map((item, index) => {
    const q = (item ?? {}) as Record<string, unknown>;
    const prompt = String(q.prompt ?? q.question ?? '').trim();
    const answer = String(q.answer ?? '').trim();
    if (!prompt || !answer) throw new Error('Question missing prompt or answer');
    const rawChoices = Array.isArray(q.choices) ? q.choices.map(String).filter(Boolean) : [];
    const topicId = String(q.topic_id ?? '').trim();
    const parts = splitQuestionParts(
      prompt,
      String(q.passage ?? q.context ?? q.material ?? q.stimulus ?? ''),
    );
    return {
      id: `q${index + 1}`,
      topic_id: findTopic(topicId) ? topicId : (fallbackTopics[0] ?? ''),
      concept: String(q.concept ?? 'general skill').trim() || 'general skill',
      passage: parts.passage || undefined,
      prompt: parts.prompt,
      choices: rawChoices.length >= 2 ? rawChoices : undefined,
      answer,
      explanation: String(q.explanation ?? '').trim(),
    } satisfies ExamQuestion;
  });
  return questions;
}

export interface ExamDraftInput {
  student: StudentRow;
  subject: SubjectKey;
  focusTopics: string[];
  questionCount: number;
  /** Concept labels this student has personally missed before. */
  weakConcepts: string[];
  /** Teacher note used only when the student has no history yet. */
  startingPoint?: string;
  hasHistory: boolean;
  /** Optional teacher material the exam should be built from. */
  materialText?: string;
  lowStakes?: boolean;
  /** Extra steer so two reviewable draft options differ meaningfully. */
  angleHint?: string;
}

/** AI drafts an exam. The teacher always reviews it before it goes out. */
export async function generateExamDraft(input: ExamDraftInput): Promise<ExamQuestion[]> {
  const topicLines = input.focusTopics
    .map((id) => {
      const found = findTopic(id);
      return found ? `- ${found.topic.label} (topic_id: ${id})` : null;
    })
    .filter(Boolean)
    .join('\n');

  const historyLine = input.hasHistory
    ? `This student has personally struggled with these exact concepts before, so weight the exam toward them: ${
        input.weakConcepts.length ? input.weakConcepts.join('; ') : 'no specific concept yet'
      }.`
    : `This student has no exam history yet. The teacher says to start here: "${
        input.startingPoint || 'grade-level basics'
      }". Build a gentle baseline exam and do not assume weaknesses.`;

  const system = [
    'You write exams for a K-8 tutoring app.',
    'You compare a student only against their own past work. Never mention other students, class averages, percentiles or benchmarks.',
    input.subject === 'arabic'
      ? 'This is a text-based Arabic language exam. Write Arabic content in Arabic script with harakat where helpful, and put instructions in English.'
      : 'Write clear, age-appropriate English.',
    'Each question object must have: topic_id, concept, passage, prompt, choices (array of 4 strings for multiple choice, or omit for a short written answer), answer, explanation.',
    'KEEP THE MATERIAL AND THE QUESTION IN SEPARATE FIELDS. "passage" holds any supporting material the child must read first: a reading passage, a short text or dialogue, data written as lines, or the setup facts of a word problem. "prompt" holds ONLY the question, normally a single sentence ending in a question mark or one direct instruction. Never repeat passage text inside prompt. If the question needs no supporting material, set passage to an empty string.',
    'When several questions share one reading passage, repeat that same passage text on each of those questions so every question stands alone.',
    '"concept" is a short reusable label for the underlying skill being tested, for example "plural subject with singular verb". Reuse the same label for the same underlying mistake.',
    'Mix multiple choice and short written answers. At least one question must be a short written answer.',
  ].join(' ');

  const user = [
    `Student: ${input.student.name}, grade ${input.student.grade || 'unspecified'}.`,
    `Subject: ${SUBJECTS[input.subject].label}.`,
    input.lowStakes
      ? 'This is a short low-stakes daily practice exam for test-taking familiarity. Keep the tone light.'
      : 'This is a regular exam.',
    `Write exactly ${input.questionCount} questions.`,
    `Focus topics:\n${topicLines || '- teacher left this open, choose grade-level basics'}`,
    historyLine,
    input.angleHint ? `Shape this particular draft like this: ${input.angleHint}` : '',
    input.materialText
      ? `Build the questions from this material the teacher provided. Stay inside it:\n"""\n${input.materialText.slice(0, 4000)}\n"""`
      : '',
    'Return a JSON array of question objects.',
  ]
    .filter(Boolean)
    .join('\n\n');

  return genJson(system, user, (value) => validateQuestions(value, input.focusTopics));
}

/* ------------------------------------------------------- smart practice mode */

/**
 * Smart Practice sits beside free practice rather than replacing it. Here the
 * student picks nothing: Zaki lays out the order, always opening on material
 * this child already handles well and only easing toward the weaker areas once
 * confidence is up. It never drops the child straight onto their weakest spot.
 */
export type SmartTier = 'warm_up' | 'stretch' | 'growth';

export const SMART_TIERS: Record<SmartTier, { label: string; blurb: string }> = {
  warm_up: { label: 'Warm-up', blurb: 'You already handle this well' },
  stretch: { label: 'Stretch', blurb: 'You are getting steadier here' },
  growth: { label: 'Growth', blurb: 'Still building this one' },
};

export const SMART_TIER_ORDER: SmartTier[] = ['warm_up', 'stretch', 'growth'];

export interface SmartPracticeStep {
  topic_id: string;
  tier: SmartTier;
  reason: string;
}

export interface SmartPracticePlan {
  opening: string;
  steps: SmartPracticeStep[];
  /** True when the order came from the local ladder instead of the model. */
  fallback: boolean;
}

/** How steady this student is on one topic, judged only against their own tries. */
export function selfConfidence(record: MasteryRow): number {
  const attempts = record.attempt_count ?? 0;
  if (!attempts) return record.status === 'mastered' ? 0.9 : 0.5;
  const rate = (record.correct_count ?? 0) / attempts;
  return record.status === 'mastered' ? Math.max(rate, 0.9) : rate;
}

interface LadderCandidate {
  topic_id: string;
  label: string;
  confidence: number;
  status: string;
  attempts: number;
  weakConcept: string;
}

/**
 * Candidate topics for the ladder, strongest first. Untouched grade-level topics
 * sit in the middle so a student with almost no history still gets a real ramp
 * instead of opening on the one thing they keep missing.
 */
function ladderCandidates(subject: SubjectKey, mastery: MasteryRow[]): LadderCandidate[] {
  const seen = new Set<string>();
  const list: LadderCandidate[] = [];

  for (const record of mastery) {
    const topicId = record.topic ?? '';
    const found = findTopic(topicId);
    if (!found || found.category.subject !== subject || seen.has(topicId)) continue;
    seen.add(topicId);
    list.push({
      topic_id: topicId,
      label: found.topic.label,
      confidence: selfConfidence(record),
      status: record.status === 'mastered' ? 'mastered' : 'still improving',
      attempts: record.attempt_count ?? 0,
      weakConcept: record.last_concept_missed ?? '',
    });
  }

  for (const category of categoriesForSubject(subject)) {
    if (list.length >= 5) break;
    for (const topic of category.topics) {
      if (list.length >= 5) break;
      if (seen.has(topic.id)) continue;
      seen.add(topic.id);
      list.push({
        topic_id: topic.id,
        label: topic.label,
        confidence: 0.55,
        status: 'not tried yet',
        attempts: 0,
        weakConcept: '',
      });
    }
  }

  return list.sort((a, b) => b.confidence - a.confidence);
}

const LADDER_REASONS = [
  'You have been steady here, so this is a comfortable place to start.',
  'You are close on this one, so it makes a fair next step.',
  'This is the one you are still building, and now you are warmed up for it.',
];

function localLadder(candidates: LadderCandidate[]): SmartPracticeStep[] {
  const picks: LadderCandidate[] = [];
  const add = (candidate?: LadderCandidate) => {
    if (candidate && !picks.some((p) => p.topic_id === candidate.topic_id)) picks.push(candidate);
  };
  add(candidates[0]);
  add(candidates[Math.floor(candidates.length / 2)]);
  add(candidates[candidates.length - 1]);
  return picks.map((candidate, i) => ({
    topic_id: candidate.topic_id,
    tier: SMART_TIER_ORDER[Math.min(i, SMART_TIER_ORDER.length - 1)],
    reason: LADDER_REASONS[Math.min(i, LADDER_REASONS.length - 1)],
  }));
}

/**
 * Guarantee the confidence ramp whatever the model returned: steadiest topic
 * first, weakest last, tiers relabelled to match the final order.
 */
function enforceRamp(
  steps: SmartPracticeStep[],
  byId: Map<string, LadderCandidate>,
): SmartPracticeStep[] {
  const sorted = [...steps].sort(
    (a, b) => (byId.get(b.topic_id)?.confidence ?? 0) - (byId.get(a.topic_id)?.confidence ?? 0),
  );
  return sorted.map((step, i) => ({
    ...step,
    tier: SMART_TIER_ORDER[Math.min(i, SMART_TIER_ORDER.length - 1)],
  }));
}

/** Ask the model to sequence the session, then hard-enforce the ramp. */
export async function planSmartPractice(params: {
  student: StudentRow;
  subject: SubjectKey;
  mastery: MasteryRow[];
}): Promise<SmartPracticePlan> {
  const candidates = ladderCandidates(params.subject, params.mastery);
  if (!candidates.length) {
    return { opening: '', steps: [], fallback: true };
  }

  const byId = new Map(candidates.map((c) => [c.topic_id, c]));
  const localSteps = enforceRamp(localLadder(candidates), byId);
  const localOpening = `We will open on ${topicLabel(
    localSteps[0].topic_id,
  )}, which you already handle well, and work toward the trickier step from there.`;

  const system = [
    'You plan the order of one short practice session for one child.',
    "Hard rule: never open on the child's weakest area. Start on material they already handle well so confidence builds, then move gradually toward the weaker area, which comes last.",
    "You only ever see this one child's own history. Never mention other children, class averages, percentiles or benchmarks.",
    'Return JSON: {"opening": string, "steps": [{"topic_id": string, "tier": "warm_up"|"stretch"|"growth", "reason": string}]}',
    'Choose exactly 3 topics, and every topic_id must be copied from the candidate list.',
    '"opening" is one warm sentence to the child, under 30 words, telling them they are starting from something they already know.',
    '"reason" is one sentence to the child, under 20 words, about why that topic sits at that point in the order. No emoji.',
  ].join(' ');

  const user = [
    `Child: ${params.student.name}, grade ${params.student.grade || 'unspecified'}.`,
    `Subject: ${SUBJECTS[params.subject].label}.`,
    "Candidate topics with this child's own record, steadiest first:",
    candidates
      .map(
        (c) =>
          `- ${c.label} (topic_id: ${c.topic_id}) — ${c.status}, ${c.attempts} own attempts, steadiness ${Math.round(
            c.confidence * 100,
          )}%${c.weakConcept ? `, last slipped on: ${c.weakConcept}` : ''}`,
      )
      .join('\n'),
  ].join('\n');

  try {
    const plan = await genJson(system, user, (value) => {
      const v = (value ?? {}) as { opening?: unknown; steps?: unknown[] };
      const raw = Array.isArray(v.steps) ? v.steps : [];
      const steps: SmartPracticeStep[] = [];
      for (const item of raw) {
        const s = (item ?? {}) as Record<string, unknown>;
        const topicId = String(s.topic_id ?? '').trim();
        if (!byId.has(topicId) || steps.some((step) => step.topic_id === topicId)) continue;
        const tier = String(s.tier ?? '') as SmartTier;
        steps.push({
          topic_id: topicId,
          tier: SMART_TIER_ORDER.includes(tier) ? tier : 'stretch',
          reason: String(s.reason ?? '').trim(),
        });
      }
      if (steps.length < 2) throw new Error('Ladder too short');
      return {
        opening: String(v.opening ?? '').trim() || localOpening,
        steps: steps.slice(0, 3),
      };
    });

    const ramped = enforceRamp(plan.steps, byId);
    return {
      opening: plan.opening,
      steps: ramped.map((step, i) => ({
        ...step,
        reason: step.reason || LADDER_REASONS[Math.min(i, LADDER_REASONS.length - 1)],
      })),
      fallback: false,
    };
  } catch {
    return { opening: localOpening, steps: localSteps, fallback: true };
  }
}

/** Build the questions for a smart-practice ladder, kept in ladder order. */
export async function generateSmartPracticeSet(params: {
  student: StudentRow;
  subject: SubjectKey;
  steps: SmartPracticeStep[];
  mastery: MasteryRow[];
  questionsPerStep?: number;
}): Promise<ExamQuestion[]> {
  const perStep = params.questionsPerStep ?? 2;
  const topicIds = params.steps.map((s) => s.topic_id);
  const masteryByTopic = new Map(params.mastery.map((m) => [m.topic ?? '', m]));

  const ladderLines = params.steps
    .map((step, i) => {
      const weak = masteryByTopic.get(step.topic_id)?.last_concept_missed;
      return [
        `${i + 1}. ${topicLabel(step.topic_id)} (topic_id: ${step.topic_id}) — ${
          SMART_TIERS[step.tier].label
        }`,
        `   ${SMART_TIERS[step.tier].blurb}.`,
        weak ? `   This child has slipped on: ${weak}.` : '',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const system = [
    'You write a short confidence-building practice set for one child in a K-8 tutoring app.',
    'The steps are given to you in order. Keep that order exactly and let the questions get gradually more demanding as the list goes on.',
    'The first step must feel genuinely easy for this child so they open with a win. Only the last step presses on the area they are still building.',
    'You compare this child only against their own past work. Never mention other children, class averages, percentiles or benchmarks.',
    params.subject === 'arabic'
      ? 'This is text-based Arabic. Write Arabic content in Arabic script with harakat where helpful, and keep instructions in English.'
      : 'Write clear, age-appropriate English.',
    'Each question object must have: topic_id, concept, passage, prompt, choices (array of 4 strings for multiple choice, or omit for a short written answer), answer, explanation.',
    'KEEP THE MATERIAL AND THE QUESTION IN SEPARATE FIELDS. "passage" holds any supporting material the child reads first: a reading passage, a short text, data written as lines, or the setup facts of a word problem. "prompt" holds ONLY the question itself, normally one sentence. Never repeat passage text inside prompt. If no supporting material is needed, set passage to an empty string.',
    '"concept" is a short reusable label for the underlying skill, for example "plural subject with singular verb". Reuse the same label for the same underlying mistake.',
    'Include at least one short written answer overall.',
  ]
    .filter(Boolean)
    .join(' ');

  const user = [
    `Child: ${params.student.name}, grade ${params.student.grade || 'unspecified'}.`,
    `Subject: ${SUBJECTS[params.subject].label}.`,
    `Write exactly ${perStep} questions for each step below, in this order, for ${
      perStep * params.steps.length
    } questions in total.`,
    `Ladder:\n${ladderLines}`,
    'Return a JSON array of question objects in ladder order.',
  ].join('\n\n');

  const questions = await genJson(system, user, (value) => validateQuestions(value, topicIds));

  // Safety net: hold the ladder order even if the model shuffled its output.
  const rank = new Map(topicIds.map((id, i) => [id, i]));
  return questions
    .map((question, i) => ({ question, i }))
    .sort((a, b) => {
      const ra = rank.get(a.question.topic_id) ?? 99;
      const rb = rank.get(b.question.topic_id) ?? 99;
      return ra === rb ? a.i - b.i : ra - rb;
    })
    .map(({ question }, i) => ({ ...question, id: `q${i + 1}` }));
}

export interface GradeVerdict {
  correct: boolean;
  feedback: string;
  concept: string;
}

/**
 * Strip everything that is not the idea itself: case, punctuation, diacritics,
 * padding and repeated whitespace. A child is never wrong for a missing full
 * stop or a lower-case first letter.
 */
export function normaliseAnswer(text: string): string {
  return (text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when a typed answer carries the expected idea, whatever the wording. */
export function answerMatchesExpected(expected: string, given: string): boolean {
  const a = normaliseAnswer(expected);
  const b = normaliseAnswer(given);
  if (!a || !b) return false;
  if (a === b) return true;
  const core = (value: string) =>
    value.replace(/^(the|a|an|it is|it s|its|is|are|because|answer)\s+/, '').trim();
  return core(a) === core(b);
}

/** Grade one written answer. Used only for non-multiple-choice questions. */
export async function gradeWrittenAnswer(
  question: ExamQuestion,
  studentAnswer: string,
  subject: SubjectKey,
): Promise<GradeVerdict> {
  // Same idea, different surface form: accept it without asking the model.
  if (answerMatchesExpected(question.answer, studentAnswer)) {
    return { correct: true, feedback: 'That is the idea, exactly.', concept: question.concept };
  }

  const system =
    'You grade one short answer from a K-8 student on ONE named concept. ' +
    'Judge ONLY whether the student showed that concept. ' +
    'Completely ignore spelling, capitalisation, punctuation, accents, missing articles, extra words, word order and phrasing. ' +
    "A shorter answer, a synonym, or the same idea in the child's own words is fully correct. " +
    'Mark it wrong only when the underlying idea itself is wrong or missing. ' +
    'Never mark it wrong for neatness, style, grammar outside the tested concept, or for not matching the expected wording. ' +
    'Return JSON: {"correct": boolean, "feedback": string, "concept": string}. ' +
    '"feedback" is one encouraging sentence addressed to the student and is about the idea, never about punctuation or spelling. ' +
    '"concept" is a short label for the underlying skill; if the answer is wrong, label the specific misunderstanding.';
  const user = [
    `Subject: ${SUBJECTS[subject].label}`,
    `Concept being tested — grade on this and nothing else: ${question.concept}`,
    question.passage
      ? `Supporting material the student was given:\n"""\n${question.passage}\n"""`
      : '',
    `Question: ${question.prompt}`,
    `Expected answer (one acceptable wording, not the only one): ${question.answer}`,
    `Student answer: ${studentAnswer || '(left blank)'}`,
  ]
    .filter(Boolean)
    .join('\n');

  return genJson(system, user, (value) => {
    const v = (value ?? {}) as Record<string, unknown>;
    if (typeof v.correct !== 'boolean') throw new Error('Missing verdict');
    return {
      correct: v.correct,
      feedback: String(v.feedback ?? '').trim() || 'Thanks for your answer.',
      concept: String(v.concept ?? question.concept).trim() || question.concept,
    };
  });
}

export interface SocraticStepInput {
  question: ExamQuestion;
  studentAnswer: string;
  subject: SubjectKey;
  /** 1 = first guiding question, 2 = different angle, and so on. */
  round: number;
  /** Reveal the explanation on this round. */
  revealRound: number;
  previousExchanges: { hint: string; reply: string }[];
}

/**
 * One step of the Socratic flow. Streams so the student sees the tutor thinking.
 * Output is markdown with a Rule / Examples / Your turn shape when revealing.
 */
export async function socraticStep(
  input: SocraticStepInput,
  onChunk: (text: string) => void,
): Promise<string> {
  const reveal = input.round >= input.revealRound;
  const angle =
    input.round === 1
      ? 'Ask ONE short guiding question that points at the idea the student missed. Do not give the answer.'
      : 'The earlier guiding question did not land. Ask ONE new guiding question from a clearly DIFFERENT angle, for example a smaller concrete example or a comparison. Do not give the answer.';

  const system = [
    'You are Zaki, a patient tutor for one child.',
    'Never compare this child to other children or to any average.',
    'Use plain markdown. Use **bold** for emphasis. Do not use emoji. Keep a calm, warm, non-babyish tone.',
    'When the child has typed a reply, judge it only on the idea being taught. Ignore spelling, capitalisation, punctuation and wording; if the idea is right, say so plainly and build on it.',
    'Never mention how many times this child has missed anything, and never say a teacher has been alerted.',
    reveal
      ? 'The student has now used all their guiding attempts, so explain directly. Structure your answer with exactly these three markdown headings: "### Rule", "### Examples", "### Your turn". Rule is one or two sentences. Examples has two short bullet examples. Your turn is one small question the student can answer right now.'
      : `${angle} Keep it under 40 words. Output only the question, no headings.`,
    input.subject === 'arabic'
      ? 'Arabic words should be written in Arabic script; explanations stay in English.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const history = input.previousExchanges
    .map((ex, i) => `Hint ${i + 1}: ${ex.hint}\nStudent replied: ${ex.reply || '(no reply)'}`)
    .join('\n');

  const user = [
    input.question.passage
      ? `Material the question is based on:\n"""\n${input.question.passage}\n"""`
      : '',
    `Question the student got wrong: ${input.question.prompt}`,
    `Correct answer: ${input.question.answer}`,
    `Student's answer: ${input.studentAnswer || '(left blank)'}`,
    `Skill: ${input.question.concept}`,
    history ? `What we have already tried:\n${history}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  // Routed through our own endpoint so the provider stays a server decision.
  // That endpoint answers in one piece, so the caller receives one update.
  const full = await generateText(system, user);
  onChunk(full);
  return full.trim();
}

/** One turn of guidance, in the same answering format the child started in. */
export interface GuidingStep {
  /** 'choice' means the child answers by picking; 'written' means typing. */
  format: 'choice' | 'written';
  /** Markdown: the guiding question, or the full explanation once revealed. */
  text: string;
  /** Options to pick from when `format` is 'choice'. */
  choices?: string[];
  /** The right option for a choice-format guiding question. */
  answer?: string;
  /** One short line shown when the child picks correctly. */
  affirm?: string;
  reveal: boolean;
}

/**
 * Next step of guidance. A question the child answered by picking keeps being
 * guided by picking, so multiple choice never turns into a typing task
 * halfway through the tutoring loop.
 */
export async function nextGuidingStep(
  input: SocraticStepInput,
  onChunk: (text: string) => void,
): Promise<GuidingStep> {
  const reveal = input.round >= input.revealRound;

  if (!reveal && input.question.choices && input.question.choices.length > 0) {
    const step = await guidingChoiceStep(input);
    onChunk(step.text);
    return step;
  }

  const text = await socraticStep(input, onChunk);
  return { format: 'written', text, reveal };
}

/** Build a guiding question that is itself multiple choice. */
async function guidingChoiceStep(input: SocraticStepInput): Promise<GuidingStep> {
  const system = [
    'You are Zaki, a patient tutor for one child.',
    'The child is working on a multiple-choice question and picked the wrong option.',
    'Write ONE short guiding question that moves them one step toward the idea they missed.',
    'That guiding question MUST itself be multiple choice, so the child answers by picking an option and never by typing.',
    input.round === 1
      ? 'Aim straight at the idea that was missed.'
      : 'The earlier guiding question did not land, so come from a clearly different angle: a smaller concrete case or a comparison.',
    'Do not reveal the answer to the original question.',
    'Return JSON: {"question": string, "choices": string[], "answer": string, "affirm": string}.',
    '"question" is under 30 words, plain text, no markdown headings, no emoji.',
    '"choices" has exactly 3 short plausible options. "answer" must be one of them, copied exactly.',
    '"affirm" is one short encouraging sentence for when the child picks correctly.',
    'Never mention counts of past mistakes and never mention teachers being notified.',
    input.subject === 'arabic'
      ? 'Arabic words stay in Arabic script; the surrounding wording stays in English.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const history = input.previousExchanges
    .map((ex, i) => `Guiding question ${i + 1}: ${ex.hint}\nChild picked: ${ex.reply || '(no reply)'}`)
    .join('\n');

  const user = [
    input.question.passage
      ? `Material the question is based on:\n"""\n${input.question.passage}\n"""`
      : '',
    `Original question: ${input.question.prompt}`,
    input.question.choices ? `Original options: ${input.question.choices.join(' | ')}` : '',
    `Correct answer: ${input.question.answer}`,
    `What the child picked: ${input.studentAnswer || '(nothing)'}`,
    `Skill: ${input.question.concept}`,
    history ? `What we have already tried:\n${history}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const parsed = await genJson(system, user, (value) => {
    const v = (value ?? {}) as Record<string, unknown>;
    const question = String(v.question ?? '').trim();
    const answer = String(v.answer ?? '').trim();
    const choices = Array.isArray(v.choices)
      ? v.choices.map((choice) => String(choice).trim()).filter(Boolean)
      : [];
    if (!question || !answer || choices.length < 2) {
      throw new Error('Incomplete guiding question');
    }
    if (!choices.some((choice) => answerMatchesExpected(choice, answer))) choices.push(answer);
    return { question, choices, answer, affirm: String(v.affirm ?? '').trim() };
  });

  return {
    format: 'choice',
    text: parsed.question,
    choices: parsed.choices,
    answer: parsed.answer,
    affirm: parsed.affirm || 'Yes, that is the piece that unlocks it.',
    reveal: false,
  };
}

export const EXPLANATION_STYLES = [
  { id: 'story', label: 'Story', hint: 'Explain it as a tiny story with characters.' },
  { id: 'steps', label: 'Step by step', hint: 'Explain it as a numbered set of small steps.' },
  {
    id: 'picture',
    label: 'Word picture',
    hint: 'Explain it by painting a vivid visual comparison the student can imagine.',
  },
  {
    id: 'everyday',
    label: 'Everyday example',
    hint: 'Explain it using something from a normal day at home.',
  },
  {
    id: 'question',
    label: 'Question first',
    hint: 'Open with a curious question, then answer it plainly.',
  },
] as const;

/** Companion explanation for today's lesson, in a chosen style. */
export async function generateLessonExplanation(params: {
  subject: SubjectKey;
  topic: string;
  grade?: string;
  styleId: string;
  materialText?: string;
}): Promise<string> {
  const style = EXPLANATION_STYLES.find((s) => s.id === params.styleId) ?? EXPLANATION_STYLES[0];
  const system = [
    'You are Zaki, a companion tutor explaining one classroom topic to one child.',
    'Use plain markdown with these three headings only: "### Rule", "### Examples", "### Your turn".',
    'No emoji. Warm but not babyish. Never compare the child to anyone else.',
    style.hint,
    params.subject === 'arabic'
      ? 'Arabic words in Arabic script; explanation text in English.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const user = [
    `Subject: ${SUBJECTS[params.subject].label}`,
    `Topic: ${params.topic}`,
    `Grade: ${params.grade || 'elementary'}`,
    params.materialText
      ? `Stay inside the teacher's own material:\n"""\n${params.materialText.slice(0, 4000)}\n"""`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  return rawText(system, user);
}

/** Suggest ways the teacher's own material could be improved. Options only. */
export async function suggestMaterialImprovements(materialText: string): Promise<string[]> {
  const system =
    'You help a teacher improve their own lesson material. Return JSON: {"suggestions": [string, string, string]}. ' +
    'Each suggestion is one concrete, specific improvement to the material itself, under 25 words. ' +
    'These are options the teacher may accept or ignore.';
  return genJson(system, materialText.slice(0, 4000), (value) => {
    const list = (value as { suggestions?: unknown[] })?.suggestions;
    if (!Array.isArray(list) || !list.length) throw new Error('No suggestions');
    return list.map(String).slice(0, 5);
  });
}

/** Three celebration message options a parent or teacher can pick from. */
export async function draftCelebrationMessages(params: {
  studentName: string;
  topic: string;
  fromRole: 'parent' | 'teacher';
  extraContext?: string;
}): Promise<string[]> {
  const system =
    'You draft short celebration messages that appear on a child\'s screen the moment they master a topic. ' +
    'Return JSON: {"messages": [string, string, string]}. Each message is 1-2 sentences, warm, specific to the topic, ' +
    'praises effort over talent, and is signed by nobody. No emoji.';
  const user = [
    `Child: ${params.studentName}`,
    `Just mastered: ${params.topic}`,
    `Message is from: ${params.fromRole}`,
    params.extraContext ? `Also blend in naturally: ${params.extraContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return genJson(system, user, (value) => {
    const list = (value as { messages?: unknown[] })?.messages;
    if (!Array.isArray(list) || !list.length) throw new Error('No messages');
    return list.map(String).slice(0, 3);
  });
}

/** Plain-language daily summary for the parent view. */
export async function generateParentSummary(params: {
  studentName: string;
  activities: ActivityRow[];
  mastered: string[];
  improving: string[];
  /** Steer used to produce distinct drafts for the parent to choose between. */
  toneHint?: string;
}): Promise<string> {
  const system =
    'You write a short plain-language note to a parent about their own child. ' +
    'Two short paragraphs maximum. No jargon, no percentages, no comparison to other children. ' +
    'End with one specific thing the parent can do at home in five minutes. Plain markdown, no headings, no emoji.';
  const user = [
    `Child: ${params.studentName}`,
    `What happened recently: ${
      params.activities
        .slice(0, 8)
        .map((a) => `${a.day_label ?? ''} ${a.kind ?? ''} ${a.topic ?? ''} ${a.detail ?? ''}`.trim())
        .join(' | ') || 'no activity recorded yet'
    }`,
    `Topics now mastered: ${params.mastered.join(', ') || 'none yet'}`,
    `Topics still improving: ${params.improving.join(', ') || 'none recorded'}`,
    params.toneHint ? `Tone for this particular draft: ${params.toneHint}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return rawText(system, user);
}

/* --------------------------------------------------- mastery and activity IO */

export const REPEAT_ALERT_THRESHOLD = 3;

export async function logActivity(entry: {
  student_id: number;
  subject?: string;
  topic?: string;
  kind: string;
  detail?: string;
  minutes?: number;
  regenerations?: number;
}): Promise<void> {
  const now = new Date();
  await client.entities.activity_logs.create({
    data: {
      ...entry,
      day_label: dayLabel(now),
      time_of_day: timeOfDay(now),
      clock: clockLabel(now),
    },
  });
}

export interface MasteryUpdateResult {
  record: MasteryRow;
  justMastered: boolean;
}

/**
 * Fold one answer into a student's own mastery record for that topic.
 * "Mastered" means: this student got it right at least three times in a row
 * and is right most of the time now — measured purely against their own past.
 */
export async function applyAttemptResult(params: {
  student_id: number;
  subject: SubjectKey;
  topicId: string;
  isCorrect: boolean;
  concept?: string;
  viaSelfPractice: boolean;
  countsTowardOfficial: boolean;
}): Promise<MasteryUpdateResult> {
  const existing = await client.entities.mastery_records.query({
    query: { student_id: params.student_id, topic: params.topicId },
    limit: 1,
  });
  const current = (existing?.data?.items?.[0] ?? null) as MasteryRow | null;

  const attemptCount = (current?.attempt_count ?? 0) + 1;
  const correctCount = (current?.correct_count ?? 0) + (params.isCorrect ? 1 : 0);
  const streak = params.isCorrect ? (current?.best_streak ?? 0) + 1 : 0;
  const wasMastered = current?.status === 'mastered';
  const rate = correctCount / attemptCount;
  const mastered = wasMastered || (streak >= 3 && rate >= 0.75);

  const payload = {
    student_id: params.student_id,
    subject: params.subject,
    topic: params.topicId,
    status: mastered ? 'mastered' : 'improving',
    correct_count: correctCount,
    attempt_count: attemptCount,
    best_streak: Math.max(streak, current?.best_streak ?? 0),
    mastered_via_self_practice: mastered
      ? (current?.mastered_via_self_practice ?? false) || (!wasMastered && params.viaSelfPractice)
      : false,
    counts_toward_official: params.countsTowardOfficial || (current?.counts_toward_official ?? false),
    last_concept_missed: params.isCorrect
      ? (current?.last_concept_missed ?? '')
      : (params.concept ?? ''),
  };

  const saved = current
    ? await client.entities.mastery_records.update({ id: String(current.id), data: payload })
    : await client.entities.mastery_records.create({ data: payload });

  return {
    record: (saved?.data ?? { ...payload, id: current?.id ?? 0 }) as MasteryRow,
    justMastered: mastered && !wasMastered,
  };
}

/**
 * Reactive, per-student repeated-mistake check: has this child missed the same
 * underlying concept across several separately phrased questions?
 */
export async function countRepeatedConcept(
  studentId: number,
  concept: string,
): Promise<number> {
  if (!concept) return 0;
  const response = await client.entities.exam_attempts.query({
    query: { student_id: studentId, concept, is_correct: false },
    limit: 50,
  });
  const items = (response?.data?.items ?? []) as AttemptRow[];
  const distinctPhrasings = new Set(items.map((a) => (a.question ?? '').trim().toLowerCase()));
  return Math.max(items.length, distinctPhrasings.size);
}

/** One concept that keeps slipping, plus what the teacher has already done about it. */
export interface ConceptFlag {
  concept: string;
  subject?: string;
  /** Every miss on this concept, across the whole record. */
  totalMisses: number;
  /** Misses since the last time a teacher marked it handled. */
  missesSinceHandled: number;
  /** How many times a teacher has already handled this same concept. */
  handledCount: number;
  /** 1 the first time it is raised, 2 when it comes back, and so on. */
  occurrence: number;
  lastHandledAt?: string;
  lastNote?: string;
  /** Needs the teacher now: enough fresh misses since it was last handled. */
  active: boolean;
}

/** Load the quiet record of repeated-mistake flags a teacher has handled. */
export async function loadMistakeResolutions(
  studentId?: number,
): Promise<MistakeResolutionRow[]> {
  const response = await client.entities.mistake_resolutions.query({
    query: studentId ? { student_id: studentId } : {},
    sort: '-created_at',
    limit: 200,
  });
  return (response?.data?.items ?? []) as MistakeResolutionRow[];
}

/**
 * Fold wrong attempts together with the teacher's own resolution history.
 * Marking a concept handled clears it from the alert, but the history stays,
 * so if the same idea comes back it is shown as recurring instead of new.
 */
export function buildConceptFlags(
  attempts: AttemptRow[],
  resolutions: MistakeResolutionRow[],
): ConceptFlag[] {
  const misses = new Map<string, { total: number; subject?: string }>();
  attempts
    .filter((a) => a.is_correct === false && a.concept)
    .forEach((a) => {
      const key = a.concept as string;
      const entry = misses.get(key) ?? { total: 0, subject: a.subject };
      entry.total += 1;
      entry.subject = entry.subject ?? a.subject;
      misses.set(key, entry);
    });

  const handled = new Map<string, MistakeResolutionRow[]>();
  resolutions
    .filter((r) => r.concept)
    .forEach((r) => {
      const key = r.concept as string;
      handled.set(key, [...(handled.get(key) ?? []), r]);
    });

  const concepts = new Set<string>([...misses.keys(), ...handled.keys()]);
  return Array.from(concepts)
    .map((concept) => {
      const entry = misses.get(concept) ?? { total: 0, subject: undefined };
      const rows = [...(handled.get(concept) ?? [])].sort(
        (a, b) => (a.misses_at_resolution ?? 0) - (b.misses_at_resolution ?? 0),
      );
      const last = rows[rows.length - 1];
      const baseline = last?.misses_at_resolution ?? 0;
      const missesSinceHandled = Math.max(entry.total - baseline, 0);
      return {
        concept,
        subject: entry.subject ?? last?.subject,
        totalMisses: entry.total,
        missesSinceHandled,
        handledCount: rows.length,
        occurrence: rows.length + 1,
        lastHandledAt: last?.created_at,
        lastNote: last?.note,
        active: missesSinceHandled >= REPEAT_ALERT_THRESHOLD,
      };
    })
    .sort((a, b) => b.missesSinceHandled - a.missesSinceHandled);
}

/** Mark one flagged concept as handled in person, keeping the history intact. */
export async function resolveConceptFlag(
  studentId: number,
  flag: ConceptFlag,
  note: string,
): Promise<void> {
  await client.entities.mistake_resolutions.create({
    data: {
      student_id: studentId,
      concept: flag.concept,
      subject: flag.subject ?? '',
      misses_at_resolution: flag.totalMisses,
      occurrence: flag.occurrence,
      note: note.trim(),
    },
  });
}

/* ------------------------------------------ human review of AI-written work */

/**
 * Standing product rule for the whole app: nothing Zaki writes is applied on
 * its own. Every AI-authored thing that could reach a child arrives as a small
 * set of labelled options for a teacher or parent to read and pick from.
 *
 * Any new AI feature should return `AiDraftOption` values and be rendered
 * through the shared review panel rather than written straight into a record.
 */
export interface AiDraftOption<T> {
  id: string;
  label: string;
  note: string;
  value: T;
}

export const AI_REVIEW_RULE =
  'Zaki never publishes its own writing. Everything it drafts arrives as options — you choose one, edit it, or ignore them all.';

const EXAM_DRAFT_ANGLES = [
  {
    id: 'targeted',
    label: 'Straight at the weak spots',
    note: "Weighted toward the concepts this student has personally missed before.",
    hint: 'Lean into the concepts this student has already missed. Keep the wording plain and direct.',
  },
  {
    id: 'balanced',
    label: 'Gentler mix',
    note: 'Opens on something winnable, mixes formats, and leaves the hardest idea for last.',
    hint: 'Open with a question this student should get right, mix multiple choice with short written answers, and save the hardest concept for the final question.',
  },
] as const;

/** Two reviewable exam drafts. The teacher picks one, edits it, then sends it. */
export async function generateExamDraftOptions(
  input: ExamDraftInput,
  count = 2,
): Promise<AiDraftOption<ExamQuestion[]>[]> {
  const angles = EXAM_DRAFT_ANGLES.slice(0, Math.max(1, Math.min(count, EXAM_DRAFT_ANGLES.length)));
  const drafts = await Promise.all(
    angles.map((angle) =>
      generateExamDraft({ ...input, angleHint: angle.hint }).then(
        (questions) => ({ angle, questions }),
        () => null,
      ),
    ),
  );

  const options = drafts
    .filter((entry) => !!entry && entry.questions.length > 0)
    .map((entry) => {
      const { angle, questions } = entry as { angle: (typeof EXAM_DRAFT_ANGLES)[number]; questions: ExamQuestion[] };
      return {
        id: angle.id,
        label: angle.label,
        note: `${angle.note} ${questions.length} questions.`,
        value: questions,
      };
    });

  if (!options.length) throw new Error('Zaki could not draft any options this time. Try again.');
  return options;
}

/** Several companion explanations, each in a different style, to choose from. */
export async function generateLessonExplanationOptions(params: {
  subject: SubjectKey;
  topic: string;
  grade?: string;
  materialText?: string;
  styleIds?: string[];
}): Promise<AiDraftOption<string>[]> {
  const chosen = params.styleIds?.length
    ? EXPLANATION_STYLES.filter((style) => params.styleIds?.includes(style.id))
    : [EXPLANATION_STYLES[1], EXPLANATION_STYLES[0], EXPLANATION_STYLES[3]];

  const results = await Promise.all(
    chosen.slice(0, 3).map((style) =>
      generateLessonExplanation({
        subject: params.subject,
        topic: params.topic,
        grade: params.grade,
        materialText: params.materialText,
        styleId: style.id,
      }).then(
        (text) => ({ style, text }),
        () => null,
      ),
    ),
  );

  const options = results
    .filter((entry) => !!entry && entry.text.trim().length > 0)
    .map((entry) => {
      const { style, text } = entry as { style: (typeof EXPLANATION_STYLES)[number]; text: string };
      return { id: style.id, label: style.label, note: style.hint, value: text.trim() };
    });

  if (!options.length) throw new Error('Zaki could not draft an explanation this time. Try again.');
  return options;
}

/** Celebration drafts, wrapped as options so none of them sends itself. */
export async function draftCelebrationOptions(params: {
  studentName: string;
  topic: string;
  fromRole: 'parent' | 'teacher';
  extraContext?: string;
}): Promise<AiDraftOption<string>[]> {
  const messages = await draftCelebrationMessages(params);
  return messages.map((message, index) => ({
    id: `celebration-${index + 1}`,
    label: `Draft ${index + 1}`,
    note: 'Nothing is sent to the child until you choose it.',
    value: message,
  }));
}

const PARENT_SUMMARY_TONES = [
  { id: 'warm', label: 'Warm and short', hint: 'Keep it warm and encouraging, very short.' },
  {
    id: 'practical',
    label: 'Practical and specific',
    hint: 'Be concrete and matter-of-fact about what happened and what to do next.',
  },
] as const;

/** Two versions of the parent note. The parent decides which one they keep. */
export async function generateParentSummaryOptions(params: {
  studentName: string;
  activities: ActivityRow[];
  mastered: string[];
  improving: string[];
}): Promise<AiDraftOption<string>[]> {
  const results = await Promise.all(
    PARENT_SUMMARY_TONES.map((tone) =>
      generateParentSummary({ ...params, toneHint: tone.hint }).then(
        (text) => ({ tone, text }),
        () => null,
      ),
    ),
  );

  const options = results
    .filter((entry) => !!entry && entry.text.trim().length > 0)
    .map((entry) => {
      const { tone, text } = entry as { tone: (typeof PARENT_SUMMARY_TONES)[number]; text: string };
      return { id: tone.id, label: tone.label, note: tone.hint, value: text.trim() };
    });

  if (!options.length) throw new Error('Zaki could not write the note this time. Try again.');
  return options;
}

/* ------------------------------------------- weekly activity and the streak */

/**
 * The single definition of real practice activity. The student-facing weekly
 * streak and any later admin-level active-user report both read this list, so
 * "active" can never drift between the two. Opening the app, or asking for a
 * different explanation of a lesson, is deliberately not here.
 */
export const REAL_ACTIVITY_KINDS = [
  'exam',
  'self_practice',
  'smart_practice',
  'lesson_practice',
  'in_class',
  'daily',
] as const;

export type RealActivityKind = (typeof REAL_ACTIVITY_KINDS)[number];

/** A week counts once there is one real day; two separate days is a strong week. */
export const WEEKLY_ACTIVE_MIN_DAYS = 1;
export const WEEKLY_ACTIVE_STRONG_DAYS = 2;

export function isRealPracticeActivity(row: ActivityRow): boolean {
  return (REAL_ACTIVITY_KINDS as readonly string[]).includes(row.kind ?? '');
}

function localDayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Monday-based start of the week, at local midnight. */
export function weekStartOf(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

export function weekKeyOf(date: Date): string {
  return localDayKey(weekStartOf(date));
}

function weekRangeLabel(start: Date): string {
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const format = (value: Date) =>
    value.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${format(start)} – ${format(end)}`;
}

export interface WeeklyActivity {
  weekKey: string;
  label: string;
  /** Distinct days inside that week with real practice activity. */
  activeDays: number;
  activityCount: number;
  minutes: number;
  /** Met means the week counts toward the streak. */
  met: boolean;
  /** Two or more separate days of real work. */
  strong: boolean;
  isCurrent: boolean;
}

interface WeekBucket {
  days: Set<string>;
  count: number;
  minutes: number;
}

function bucketWeeks(rows: ActivityRow[]): Map<string, WeekBucket> {
  const buckets = new Map<string, WeekBucket>();
  rows.filter(isRealPracticeActivity).forEach((row) => {
    if (!row.created_at) return;
    const when = new Date(row.created_at);
    if (Number.isNaN(when.getTime())) return;
    const key = weekKeyOf(when);
    const bucket = buckets.get(key) ?? { days: new Set<string>(), count: 0, minutes: 0 };
    bucket.days.add(localDayKey(when));
    bucket.count += 1;
    bucket.minutes += row.minutes ?? 0;
    buckets.set(key, bucket);
  });
  return buckets;
}

/**
 * Fold an activity log into consecutive weeks, oldest first. Reused by the
 * student streak card and by any active-user reporting built on top of it.
 */
export function summariseWeeklyActivity(
  rows: ActivityRow[],
  weeksBack = 8,
  reference = new Date(),
): WeeklyActivity[] {
  const buckets = bucketWeeks(rows);
  const currentKey = weekKeyOf(reference);
  const weeks: WeeklyActivity[] = [];

  for (let offset = weeksBack - 1; offset >= 0; offset -= 1) {
    const start = weekStartOf(reference);
    start.setDate(start.getDate() - offset * 7);
    const key = localDayKey(start);
    const bucket = buckets.get(key);
    const activeDays = bucket?.days.size ?? 0;
    weeks.push({
      weekKey: key,
      label: weekRangeLabel(start),
      activeDays,
      activityCount: bucket?.count ?? 0,
      minutes: bucket?.minutes ?? 0,
      met: activeDays >= WEEKLY_ACTIVE_MIN_DAYS,
      strong: activeDays >= WEEKLY_ACTIVE_STRONG_DAYS,
      isCurrent: key === currentKey,
    });
  }

  return weeks;
}

export interface WeeklyStreak {
  weeks: WeeklyActivity[];
  currentWeek: WeeklyActivity | null;
  /** Consecutive met weeks. An empty week still in progress does not break it. */
  current: number;
  best: number;
}

export function buildWeeklyStreak(
  rows: ActivityRow[],
  weeksBack = 8,
  reference = new Date(),
): WeeklyStreak {
  const weeks = summariseWeeklyActivity(rows, weeksBack, reference);
  const newestFirst = [...weeks].reverse();

  // The week in progress only counts once it is met; an empty one is not a break.
  let index = newestFirst.length && !newestFirst[0].met ? 1 : 0;
  let current = 0;
  while (index < newestFirst.length && newestFirst[index].met) {
    current += 1;
    index += 1;
  }

  let best = 0;
  let run = 0;
  weeks.forEach((week) => {
    run = week.met ? run + 1 : 0;
    best = Math.max(best, run);
  });

  return {
    weeks,
    currentWeek: weeks.length ? weeks[weeks.length - 1] : null,
    current,
    best: Math.max(best, current),
  };
}

/**
 * Same "active this week" rule, applied across students. This is the hook for
 * admin-level active-user reporting: pass every student's activity rows in.
 */
export function activeStudentIdsInWeek(
  rows: ActivityRow[],
  reference = new Date(),
): number[] {
  const targetWeek = weekKeyOf(reference);
  const perStudent = new Map<number, Set<string>>();

  rows.filter(isRealPracticeActivity).forEach((row) => {
    if (!row.created_at || !row.student_id) return;
    const when = new Date(row.created_at);
    if (Number.isNaN(when.getTime()) || weekKeyOf(when) !== targetWeek) return;
    const days = perStudent.get(row.student_id) ?? new Set<string>();
    days.add(localDayKey(when));
    perStudent.set(row.student_id, days);
  });

  return Array.from(perStudent.entries())
    .filter(([, days]) => days.size >= WEEKLY_ACTIVE_MIN_DAYS)
    .map(([studentId]) => studentId);
}

export interface WeeklyActiveReportRow {
  weekKey: string;
  label: string;
  activeStudents: number;
  strongStudents: number;
  activityCount: number;
}

/** Week-by-week active-student counts, ready for an admin report. */
export function weeklyActiveReport(
  rows: ActivityRow[],
  weeksBack = 8,
  reference = new Date(),
): WeeklyActiveReportRow[] {
  const perWeek = new Map<string, Map<number, Set<string>>>();
  const counts = new Map<string, number>();

  rows.filter(isRealPracticeActivity).forEach((row) => {
    if (!row.created_at || !row.student_id) return;
    const when = new Date(row.created_at);
    if (Number.isNaN(when.getTime())) return;
    const key = weekKeyOf(when);
    const students = perWeek.get(key) ?? new Map<number, Set<string>>();
    const days = students.get(row.student_id) ?? new Set<string>();
    days.add(localDayKey(when));
    students.set(row.student_id, days);
    perWeek.set(key, students);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  const report: WeeklyActiveReportRow[] = [];
  for (let offset = weeksBack - 1; offset >= 0; offset -= 1) {
    const start = weekStartOf(reference);
    start.setDate(start.getDate() - offset * 7);
    const key = localDayKey(start);
    const students = Array.from((perWeek.get(key) ?? new Map<number, Set<string>>()).values());
    report.push({
      weekKey: key,
      label: weekRangeLabel(start),
      activeStudents: students.filter((days) => days.size >= WEEKLY_ACTIVE_MIN_DAYS).length,
      strongStudents: students.filter((days) => days.size >= WEEKLY_ACTIVE_STRONG_DAYS).length,
      activityCount: counts.get(key) ?? 0,
    });
  }
  return report;
}

/* --------------------------------------- lesson material, images included */

/**
 * Marks an <img> whose bytes live in object storage. The lesson document only
 * ever carries this key, never base64 data and never an expiring URL, so a
 * lesson with images cannot push the document past the 1 MB limit.
 */
export const MATERIAL_IMAGE_ATTR = 'data-zaki-image';

function fileExtensionFor(mimeType: string): string {
  const guess = (mimeType.split('/')[1] ?? 'png').split(';')[0].replace(/[^a-z0-9]/g, '');
  if (!guess) return 'png';
  return guess === 'jpeg' ? 'jpg' : guess;
}

/** A viewable URL for one stored material image. */
export async function materialImageUrl(objectKey: string): Promise<string> {
  if (!objectKey) return '';
  const response = await client.storage.getDownloadUrl({
    bucket_name: MATERIAL_BUCKET,
    object_key: objectKey,
  });
  return String(response?.data?.download_url ?? '');
}

/** Upload one image to storage and hand back its key plus a preview URL. */
export async function uploadMaterialImage(
  file: Blob,
  filename = 'image.png',
): Promise<{ objectKey: string; url: string }> {
  const safeName = filename.replace(/[^\w.-]+/g, '-').slice(-60) || 'image.png';
  const objectKey = `materials/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}-${safeName}`;
  const uploaded = await client.storage.upload({
    bucket_name: MATERIAL_BUCKET,
    object_key: objectKey,
    file: file as File,
  });
  const savedKey = uploaded?.object_key ?? objectKey;
  return { objectKey: savedKey, url: await materialImageUrl(savedKey) };
}

function htmlHolder(html: string): HTMLDivElement {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  return holder;
}

/**
 * Pasted material can arrive with inline base64 images. Each one is uploaded to
 * object storage and replaced by its stored key before anything is saved.
 */
export async function externaliseMaterialImages(html: string): Promise<string> {
  if (!html || !/<img/i.test(html)) return html;
  const holder = htmlHolder(html);
  const images = Array.from(holder.querySelectorAll<HTMLImageElement>('img'));

  for (const image of images) {
    if (image.getAttribute(MATERIAL_IMAGE_ATTR)) {
      image.removeAttribute('src');
      continue;
    }
    const src = image.getAttribute('src') ?? '';
    if (!src.startsWith('data:')) continue;
    try {
      const blob = await (await fetch(src)).blob();
      const { objectKey } = await uploadMaterialImage(
        blob,
        `pasted-image.${fileExtensionFor(blob.type)}`,
      );
      image.setAttribute(MATERIAL_IMAGE_ATTR, objectKey);
      image.removeAttribute('src');
    } catch {
      // Never let raw image bytes reach the document.
      image.remove();
    }
  }

  return holder.innerHTML;
}

/** Final guard before saving: no image bytes and no expiring URL is stored. */
export function stripMaterialImageSrc(html: string): string {
  if (!html || !/<img/i.test(html)) return html;
  const holder = htmlHolder(html);
  holder.querySelectorAll<HTMLImageElement>('img').forEach((image) => {
    if (image.getAttribute(MATERIAL_IMAGE_ATTR)) image.removeAttribute('src');
    else if ((image.getAttribute('src') ?? '').startsWith('data:')) image.remove();
  });
  return holder.innerHTML;
}

/** Turn stored keys back into viewable images for display. */
export async function resolveMaterialImages(html: string): Promise<string> {
  if (!html || !html.includes(MATERIAL_IMAGE_ATTR)) return html;
  const holder = htmlHolder(html);
  const images = Array.from(
    holder.querySelectorAll<HTMLImageElement>(`img[${MATERIAL_IMAGE_ATTR}]`),
  );
  await Promise.all(
    images.map(async (image) => {
      const key = image.getAttribute(MATERIAL_IMAGE_ATTR) ?? '';
      const url = await materialImageUrl(key).catch(() => '');
      if (url) image.setAttribute('src', url);
      else image.remove();
    }),
  );
  return holder.innerHTML;
}

/** Every stored image key referenced by one piece of material. */
export function materialImageKeys(html: string): string[] {
  if (!html || !html.includes(MATERIAL_IMAGE_ATTR)) return [];
  return Array.from(
    htmlHolder(html).querySelectorAll<HTMLImageElement>(`img[${MATERIAL_IMAGE_ATTR}]`),
  )
    .map((image) => image.getAttribute(MATERIAL_IMAGE_ATTR) ?? '')
    .filter(Boolean);
}

/** Plain text of the material, used when prompting the model. */
export function materialPlainText(html: string): string {
  return html
    .replace(/<img[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}