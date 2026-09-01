/**
 * Homework domain layer.
 *
 * Three creation modes sit on one data shape: a teacher-controlled common core
 * plus, when asked for, AI-personalised questions built from each child's own
 * record. The teacher decides the educational intention (mix, difficulty,
 * length, wording); Zaki only does the workload.
 *
 * Two rules shape everything below:
 *  - AI never publishes. Generation always lands in a draft the teacher edits.
 *  - Once assigned, the exact questions a student received are frozen. Later
 *    changes to the class mix, an override, difficulty or mastery must never
 *    rewrite history.
 */
import {
  AttemptRow,
  ClassSettingsRow,
  ExamQuestion,
  HOMEWORK_SOURCES,
  HOMEWORK_SOURCE_ORDER,
  HomeworkMix,
  HomeworkSource,
  LessonRow,
  MasteryRow,
  SUBJECTS,
  StudentRow,
  SubjectKey,
  TEXT_MODEL,
  answerMatchesExpected,
  client,
  difficultyFor,
  difficultyLabel,
  findTopic,
  gradeWrittenAnswer,
  logActivity,
  splitQuestionParts,
  studentHomeworkMix,
  topicLabel,
} from './zaki';

/* ------------------------------------------------------------------- types */

export type HomeworkMode = 'teacher' | 'ai' | 'hybrid';

/** Where a question came from. `teacher` means the common core, not a mix slice. */
export type HomeworkQuestionSource = HomeworkSource | 'teacher';

/** How a question can be marked. */
export type HomeworkGrading = 'auto' | 'ai' | 'teacher';

export type HomeworkDelivery = 'app' | 'print' | 'both';

export type VersionStatus =
  | 'draft'
  | 'assigned'
  | 'in_progress'
  | 'submitted'
  | 'needs_review'
  | 'graded';

/**
 * One question plus the metadata that explains why it exists. The metadata is
 * kept on the question itself so a frozen snapshot still says, months later,
 * that this item was a Mastery check on adverbs at Medium.
 */
export interface HomeworkQuestion extends ExamQuestion {
  source: HomeworkQuestionSource;
  grading: HomeworkGrading;
  difficulty: number;
  origin: 'teacher' | 'ai';
  /** Set only on a question written for one particular child. */
  student_id?: number;
  /** Lesson this item leans on, when there is one. */
  lesson_ref?: string;
  /** The gap or mastered topic this item checks, when there is one. */
  gap_ref?: string;
}

export interface HomeworkAssignmentRow {
  id: number;
  class_id?: number;
  title: string;
  subject: SubjectKey;
  topic?: string;
  instructions?: string;
  mode?: HomeworkMode;
  status?: 'draft' | 'assigned';
  common_questions?: string;
  question_count?: number;
  target_minutes?: number;
  personalized_count?: number;
  hw_today_pct?: number;
  hw_improving_pct?: number;
  hw_past_pct?: number;
  hw_mastery_pct?: number;
  hw_difficulty?: number;
  student_ids?: string;
  assigned_date?: string;
  due_date?: string;
  attempts_allowed?: number;
  delivery?: HomeworkDelivery;
  ai_grading_approval?: boolean;
  created_at?: string;
}

export interface HomeworkVersionRow {
  id: number;
  homework_id: number;
  student_id: number;
  questions?: string;
  status?: VersionStatus;
  answers?: string;
  score?: number;
  total?: number;
  attempt_no?: number;
  session_count?: number;
  active_minutes?: number;
  revision_count?: number;
  teacher_feedback?: string;
  entered_on_paper?: boolean;
  submitted_at?: string;
  gen_error?: string;
  created_at?: string;
}

/** One student's response to one question, carried through grading. */
export interface HomeworkAnswer {
  question_id: string;
  answer: string;
  grading: HomeworkGrading;
  /** Null while nobody has judged it yet. */
  correct?: boolean | null;
  feedback?: string;
  /** True while an AI verdict is still waiting on the teacher. */
  awaiting_approval?: boolean;
  /** True once a human settled it. */
  teacher_marked?: boolean;
}

export const HOMEWORK_MODES: Record<HomeworkMode, { label: string; blurb: string }> = {
  teacher: {
    label: 'Teacher Created',
    blurb: 'You write the questions. Everyone gets the same homework.',
  },
  ai: {
    label: 'AI Personalized',
    blurb: "Built from each child's own record using your Homework Mix.",
  },
  hybrid: {
    label: 'Hybrid',
    blurb: 'Your common questions, plus personalised ones added per child.',
  },
};

export const GRADING_LABELS: Record<HomeworkGrading, string> = {
  auto: 'Marked automatically',
  ai: 'AI evaluated',
  teacher: 'You review it',
};

export const DELIVERY_LABELS: Record<HomeworkDelivery, string> = {
  app: 'Send through ZakiLearn',
  print: 'Print',
  both: 'Both',
};

export const VERSION_STATUS_LABELS: Record<VersionStatus, string> = {
  draft: 'Draft',
  assigned: 'Not started',
  in_progress: 'In progress',
  submitted: 'Submitted',
  needs_review: 'Needs review',
  graded: 'Graded',
};

export function sourceLabel(source: HomeworkQuestionSource): string {
  if (source === 'teacher') return 'TEACHER';
  return HOMEWORK_SOURCES[source].label.toUpperCase();
}

/** The lightweight label the teacher reads, e.g. "MASTERY · Adverbs · Medium". */
export function questionMetaLabel(question: HomeworkQuestion): string {
  return [
    sourceLabel(question.source),
    question.concept || topicLabel(question.topic_id),
    difficultyLabel(question.difficulty),
  ]
    .filter(Boolean)
    .join(' · ');
}

/* -------------------------------------------------------------- serialising */

export function parseHomeworkQuestions(raw?: string | null): HomeworkQuestion[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item, index) => normaliseQuestion(item, index));
  } catch {
    return [];
  }
}

function normaliseQuestion(item: unknown, index: number): HomeworkQuestion {
  const q = (item ?? {}) as Record<string, unknown>;
  const choices = Array.isArray(q.choices) ? q.choices.map(String).filter(Boolean) : [];
  const rawSource = String(q.source ?? 'teacher');
  const source = (
    rawSource === 'teacher' || HOMEWORK_SOURCE_ORDER.includes(rawSource as HomeworkSource)
      ? rawSource
      : 'teacher'
  ) as HomeworkQuestionSource;
  const rawGrading = String(q.grading ?? '');
  const grading: HomeworkGrading =
    rawGrading === 'auto' || rawGrading === 'ai' || rawGrading === 'teacher'
      ? rawGrading
      : choices.length >= 2
        ? 'auto'
        : 'ai';
  return {
    id: String(q.id ?? `q${index + 1}`),
    topic_id: String(q.topic_id ?? ''),
    concept: String(q.concept ?? '').trim() || 'general skill',
    passage: q.passage ? String(q.passage) : undefined,
    prompt: String(q.prompt ?? ''),
    choices: choices.length >= 2 ? choices : undefined,
    answer: String(q.answer ?? ''),
    explanation: String(q.explanation ?? ''),
    source,
    grading,
    difficulty: Number(q.difficulty) > 0 ? Number(q.difficulty) : 3,
    origin: q.origin === 'ai' ? 'ai' : 'teacher',
    student_id: Number(q.student_id) > 0 ? Number(q.student_id) : undefined,
    lesson_ref: q.lesson_ref ? String(q.lesson_ref) : undefined,
    gap_ref: q.gap_ref ? String(q.gap_ref) : undefined,
  };
}

export function serialiseQuestions(questions: HomeworkQuestion[]): string {
  return JSON.stringify(questions);
}

export function parseAnswers(raw?: string | null): HomeworkAnswer[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => {
      const a = (item ?? {}) as Record<string, unknown>;
      const grading = String(a.grading ?? 'auto');
      return {
        question_id: String(a.question_id ?? ''),
        answer: String(a.answer ?? ''),
        grading: (grading === 'ai' || grading === 'teacher' ? grading : 'auto') as HomeworkGrading,
        correct: typeof a.correct === 'boolean' ? a.correct : null,
        feedback: a.feedback ? String(a.feedback) : undefined,
        awaiting_approval: a.awaiting_approval === true,
        teacher_marked: a.teacher_marked === true,
      } satisfies HomeworkAnswer;
    });
  } catch {
    return [];
  }
}

export function parseStudentIds(raw?: string | null): number[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number).filter((n) => n > 0) : [];
  } catch {
    return [];
  }
}

/** Renumber ids so the stored order and the printed order always agree. */
export function renumber(questions: HomeworkQuestion[]): HomeworkQuestion[] {
  return questions.map((question, index) => ({ ...question, id: `q${index + 1}` }));
}

/* -------------------------------------------------------------- mix helpers */

export function assignmentTargetMix(row?: HomeworkAssignmentRow | null): HomeworkMix {
  return {
    today: row?.hw_today_pct ?? 0,
    improving: row?.hw_improving_pct ?? 0,
    past: row?.hw_past_pct ?? 0,
    mastery: row?.hw_mastery_pct ?? 0,
  };
}

/**
 * Turn a percentage mix into whole-question counts using largest remainder, so
 * a 40/30/20/10 mix over 10 questions really is 4/3/2/1 rather than a rounding
 * accident.
 */
export function sourceCounts(mix: HomeworkMix, total: number): Record<HomeworkSource, number> {
  const counts = { today: 0, improving: 0, past: 0, mastery: 0 } as Record<HomeworkSource, number>;
  if (total <= 0) return counts;
  const sum = HOMEWORK_SOURCE_ORDER.reduce((acc, key) => acc + (mix[key] || 0), 0);
  if (sum <= 0) {
    counts.today = total;
    return counts;
  }
  const exact = HOMEWORK_SOURCE_ORDER.map((key) => ({
    key,
    value: ((mix[key] || 0) / sum) * total,
  }));
  let used = 0;
  exact.forEach((entry) => {
    counts[entry.key] = Math.floor(entry.value);
    used += counts[entry.key];
  });
  const byRemainder = [...exact].sort(
    (a, b) => b.value - Math.floor(b.value) - (a.value - Math.floor(a.value)),
  );
  let cursor = 0;
  while (used < total) {
    counts[byRemainder[cursor % byRemainder.length].key] += 1;
    used += 1;
    cursor += 1;
  }
  return counts;
}

/**
 * The mix a draft actually has right now, which may differ from the target once
 * the teacher has edited it by hand. Common teacher questions are excluded:
 * they are the core, not a slice of the mix.
 */
export function mixFromQuestions(questions: HomeworkQuestion[]): HomeworkMix {
  const personalised = questions.filter((question) => question.source !== 'teacher');
  const mix: HomeworkMix = { today: 0, improving: 0, past: 0, mastery: 0 };
  if (!personalised.length) return mix;
  HOMEWORK_SOURCE_ORDER.forEach((key) => {
    const count = personalised.filter((question) => question.source === key).length;
    mix[key] = Math.round((count / personalised.length) * 100);
  });
  return mix;
}

export function mixesMatch(a: HomeworkMix, b: HomeworkMix): boolean {
  return HOMEWORK_SOURCE_ORDER.every((key) => (a[key] || 0) === (b[key] || 0));
}

/* --------------------------------------------------------- learning signals */

export interface LearningSignals {
  todayTopics: string[];
  pastTopics: string[];
  improvingTopics: string[];
  masteredTopics: string[];
  weakConcepts: string[];
}

/**
 * What Zaki is allowed to know about one child for one subject. Everything is
 * drawn from records this app already keeps, never from another student.
 */
export function learningSignals(
  student: StudentRow,
  subject: SubjectKey,
  data: { mastery: MasteryRow[]; lessons: LessonRow[]; attempts: AttemptRow[] },
): LearningSignals {
  const mastery = data.mastery.filter(
    (row) => row.student_id === student.id && (!row.subject || row.subject === subject),
  );
  const lessons = data.lessons.filter(
    (row) => row.subject === subject && (row.student_id === 0 || row.student_id === student.id),
  );
  const attempts = data.attempts.filter(
    (row) => row.student_id === student.id && (!row.subject || row.subject === subject),
  );

  const todayTopics = Array.from(
    new Set(lessons.filter((row) => row.is_today).map((row) => row.topic)),
  ).filter(Boolean);
  const pastTopics = Array.from(
    new Set(lessons.filter((row) => !row.is_today).map((row) => row.topic)),
  ).filter((topic) => topic && !todayTopics.includes(topic));

  const improvingTopics = mastery
    .filter((row) => row.status !== 'mastered')
    .map((row) => row.topic || '')
    .filter(Boolean);
  const masteredTopics = mastery
    .filter((row) => row.status === 'mastered')
    .map((row) => row.topic || '')
    .filter(Boolean);

  const weakConcepts = Array.from(
    new Set([
      ...mastery.map((row) => row.last_concept_missed || '').filter(Boolean),
      ...attempts.filter((row) => row.is_correct === false).map((row) => row.concept || ''),
    ]),
  )
    .filter(Boolean)
    .slice(0, 12);

  return { todayTopics, pastTopics, improvingTopics, masteredTopics, weakConcepts };
}

/** Which topic ids a given source is allowed to draw from. */
function topicsForSource(source: HomeworkSource, signals: LearningSignals): string[] {
  const pick =
    source === 'today'
      ? signals.todayTopics
      : source === 'past'
        ? signals.pastTopics
        : source === 'improving'
          ? signals.improvingTopics
          : signals.masteredTopics;
  if (pick.length) return pick;
  // Nothing recorded for that source yet: fall back to whatever this child has
  // actually touched rather than inventing a topic out of nowhere.
  return [
    ...signals.todayTopics,
    ...signals.improvingTopics,
    ...signals.pastTopics,
    ...signals.masteredTopics,
  ].slice(0, 4);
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
  const end = Math.max(body.lastIndexOf(']'), body.lastIndexOf('}'));
  if (start >= 0 && end > start) return body.slice(start, end + 1);
  return body;
}

/**
 * One narrow seam to the model. Provider and model name live here only, so a
 * different provider later is a change in this function rather than across the
 * homework feature.
 */
async function askModel(system: string, user: string): Promise<string> {
  const response = await client.ai.gentxt({
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    model: TEXT_MODEL,
    stream: false,
  });
  return String(response?.data?.content ?? '').trim();
}

async function askJson<T>(
  system: string,
  user: string,
  validate: (value: unknown) => T,
): Promise<T> {
  const first = await askModel(`${system}\nReturn ONLY valid JSON. No prose, no code fences.`, user);
  try {
    return validate(JSON.parse(extractJsonBlock(first)));
  } catch {
    const repaired = await askModel(
      'You repair malformed JSON. Return ONLY the corrected JSON value, nothing else.',
      extractJsonBlock(first),
    );
    return validate(JSON.parse(extractJsonBlock(repaired)));
  }
}

function questionSystemPrompt(subject: SubjectKey): string {
  return [
    'You write homework questions for a K-8 tutoring app.',
    'You compare a student only against their own past work. Never mention other students, class averages, percentiles or benchmarks.',
    subject === 'arabic'
      ? 'This is text-based Arabic. Write Arabic content in Arabic script and keep any instruction wording in English.'
      : 'Write clear, age-appropriate English.',
    'Each question object must have: source, topic_id, concept, passage, prompt, choices, answer, explanation, grading, difficulty.',
    '"source" must be exactly one of: today, improving, past, mastery — and must match the slot you were asked to fill.',
    'KEEP MATERIAL AND QUESTION SEPARATE. "passage" holds supporting material the child reads first (a short text, a dialogue, data lines, or the setup facts of a word problem). "prompt" holds ONLY the question itself. Never repeat passage text inside prompt. Use an empty string for passage when none is needed.',
    '"concept" is a short reusable label for the underlying skill, for example "adverbs of frequency".',
    '"grading" must be "auto" for deterministic answers (multiple choice, true/false, numeric), "ai" for short written answers that can be judged against an expected answer, or "teacher" for essays and open work that a human must read.',
    '"choices" is an array of 4 strings for multiple choice, or an empty array otherwise.',
    '"difficulty" is an integer 1..5 and is relative to this student\'s own current level, not to the class.',
  ].join(' ');
}

function validateGenerated(
  value: unknown,
  fallback: { source: HomeworkQuestionSource; topics: string[]; difficulty: number; studentId?: number },
): HomeworkQuestion[] {
  const list = Array.isArray(value)
    ? value
    : Array.isArray((value as { questions?: unknown[] })?.questions)
      ? (value as { questions: unknown[] }).questions
      : null;
  if (!list || !list.length) throw new Error('No questions returned');

  return list.map((item, index) => {
    const q = (item ?? {}) as Record<string, unknown>;
    const rawPrompt = String(q.prompt ?? q.question ?? '').trim();
    const answer = String(q.answer ?? '').trim();
    if (!rawPrompt) throw new Error('Question missing a prompt');
    const parts = splitQuestionParts(rawPrompt, String(q.passage ?? q.context ?? ''));
    const choices = Array.isArray(q.choices) ? q.choices.map(String).filter(Boolean) : [];
    const rawSource = String(q.source ?? fallback.source);
    const source = (
      HOMEWORK_SOURCE_ORDER.includes(rawSource as HomeworkSource) ? rawSource : fallback.source
    ) as HomeworkQuestionSource;
    const topicId = String(q.topic_id ?? '').trim();
    const rawGrading = String(q.grading ?? '');
    const grading: HomeworkGrading =
      rawGrading === 'auto' || rawGrading === 'ai' || rawGrading === 'teacher'
        ? rawGrading
        : choices.length >= 2
          ? 'auto'
          : 'ai';
    if (grading !== 'teacher' && !answer) throw new Error('Question missing an expected answer');
    const difficulty = Number(q.difficulty);
    return {
      id: `ai${index + 1}`,
      topic_id: findTopic(topicId) ? topicId : (fallback.topics[0] ?? ''),
      concept: String(q.concept ?? '').trim() || 'general skill',
      passage: parts.passage || undefined,
      prompt: parts.prompt,
      choices: choices.length >= 2 ? choices : undefined,
      answer,
      explanation: String(q.explanation ?? '').trim(),
      source,
      grading,
      difficulty: difficulty >= 1 && difficulty <= 5 ? Math.round(difficulty) : fallback.difficulty,
      origin: 'ai',
      student_id: fallback.studentId,
      lesson_ref: source === 'today' || source === 'past' ? topicId || undefined : undefined,
      gap_ref: source === 'improving' || source === 'mastery' ? topicId || undefined : undefined,
    } satisfies HomeworkQuestion;
  });
}

function topicLines(topics: string[]): string {
  const lines = topics
    .map((id) => {
      const found = findTopic(id);
      return found ? `- ${found.topic.label} (topic_id: ${id})` : null;
    })
    .filter(Boolean);
  return lines.length ? lines.join('\n') : '- nothing recorded yet, choose grade-level basics';
}

export interface PersonaliseInput {
  student: StudentRow;
  subject: SubjectKey;
  mix: HomeworkMix;
  difficulty: number;
  count: number;
  signals: LearningSignals;
  instructions?: string;
  /** Prompts already in the draft, so a top-up does not repeat them. */
  avoid?: string[];
}

/**
 * Personalised questions for one child. The teacher's mix decides how many come
 * from each source; Zaki only chooses the concepts and the wording inside them.
 */
export async function generatePersonalisedQuestions(
  input: PersonaliseInput,
): Promise<HomeworkQuestion[]> {
  if (input.count <= 0) return [];
  const counts = sourceCounts(input.mix, input.count);
  const slots = HOMEWORK_SOURCE_ORDER.filter((key) => counts[key] > 0);
  if (!slots.length) return [];

  const slotLines = slots
    .map((key) => {
      const topics = topicsForSource(key, input.signals);
      return [
        `${counts[key]} question(s) with source "${key}" (${HOMEWORK_SOURCES[key].label}) — ${HOMEWORK_SOURCES[key].blurb}`,
        `  choose topic_id from:\n${topicLines(topics)
          .split('\n')
          .map((line) => `  ${line}`)
          .join('\n')}`,
      ].join('\n');
    })
    .join('\n\n');

  const user = [
    `Student: ${input.student.name}, grade ${input.student.grade || 'unspecified'}.`,
    `Subject: ${SUBJECTS[input.subject].label}.`,
    `Write exactly ${input.count} question(s), filling these slots precisely:`,
    slotLines,
    `Aim at difficulty ${input.difficulty} of 5 (${difficultyLabel(input.difficulty)}) for THIS student's own level.`,
    input.signals.weakConcepts.length
      ? `Concepts this student has personally slipped on before: ${input.signals.weakConcepts.join('; ')}.`
      : `This student has little history yet. Teacher note: "${input.student.starting_point || 'grade-level basics'}".`,
    input.signals.masteredTopics.length
      ? `Already mastered, so mastery questions should verify or stretch rather than re-teach: ${input.signals.masteredTopics
          .map((id) => topicLabel(id))
          .join('; ')}.`
      : '',
    input.instructions ? `Teacher instructions for this homework: ${input.instructions}` : '',
    input.avoid?.length
      ? `Do not repeat these questions that are already in the draft:\n${input.avoid
          .slice(0, 12)
          .map((prompt) => `- ${prompt}`)
          .join('\n')}`
      : '',
    'Return a JSON array of question objects.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const questions = await askJson(questionSystemPrompt(input.subject), user, (value) =>
    validateGenerated(value, {
      source: slots[0],
      topics: topicsForSource(slots[0], input.signals),
      difficulty: input.difficulty,
      studentId: input.student.id,
    }),
  );
  return questions.slice(0, input.count);
}

/** Extra questions in the teacher's own common core, built from what is there. */
export async function generateCommonQuestions(params: {
  subject: SubjectKey;
  topics: string[];
  count: number;
  difficulty: number;
  instructions?: string;
  existing: HomeworkQuestion[];
}): Promise<HomeworkQuestion[]> {
  if (params.count <= 0) return [];
  const user = [
    `Subject: ${SUBJECTS[params.subject].label}.`,
    `Write exactly ${params.count} new question(s) for the whole class.`,
    `Use source "today" for every question and pick topic_id from:\n${topicLines(params.topics)}`,
    `Aim at difficulty ${params.difficulty} of 5 (${difficultyLabel(params.difficulty)}).`,
    params.instructions ? `Teacher instructions: ${params.instructions}` : '',
    params.existing.length
      ? `Match the style and level of the teacher's existing questions, and do not repeat them:\n${params.existing
          .map((question) => `- ${question.prompt}`)
          .slice(0, 12)
          .join('\n')}`
      : '',
    'Return a JSON array of question objects.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const questions = await askJson(questionSystemPrompt(params.subject), user, (value) =>
    validateGenerated(value, {
      source: 'today',
      topics: params.topics,
      difficulty: params.difficulty,
    }),
  );
  // These belong to the teacher's common core, whoever typed them.
  return questions
    .slice(0, params.count)
    .map((question) => ({ ...question, source: 'teacher' as HomeworkQuestionSource }));
}

/**
 * Regenerate one question while keeping its purpose. Source, concept, topic and
 * difficulty are held still on purpose: changing what a question is for has to
 * be an explicit teacher action, never a side effect of pressing Regenerate.
 */
export async function regenerateQuestion(
  question: HomeworkQuestion,
  subject: SubjectKey,
): Promise<HomeworkQuestion> {
  const user = [
    `Subject: ${SUBJECTS[subject].label}.`,
    'Write ONE replacement question that serves exactly the same purpose as the question below.',
    `It must keep source "${question.source === 'teacher' ? 'today' : question.source}", the same concept "${question.concept}", topic_id "${question.topic_id}", grading "${question.grading}" and roughly difficulty ${question.difficulty} of 5.`,
    'Only the wording and the specific example may change.',
    `Current question: ${question.prompt}`,
    question.passage ? `Current material:\n"""\n${question.passage}\n"""` : '',
    'Return a JSON array containing exactly one question object.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const [fresh] = await askJson(questionSystemPrompt(subject), user, (value) =>
    validateGenerated(value, {
      source: question.source === 'teacher' ? 'today' : question.source,
      topics: [question.topic_id],
      difficulty: question.difficulty,
      studentId: question.student_id,
    }),
  );
  return {
    ...fresh,
    id: question.id,
    source: question.source,
    concept: question.concept,
    topic_id: question.topic_id,
    grading: question.grading,
    difficulty: question.difficulty,
    origin: question.origin,
    student_id: question.student_id,
    lesson_ref: question.lesson_ref,
    gap_ref: question.gap_ref,
  };
}

/** Sharpen one question's wording without changing what it asks. */
export async function improveQuestion(
  question: HomeworkQuestion,
  subject: SubjectKey,
): Promise<HomeworkQuestion> {
  const user = [
    `Subject: ${SUBJECTS[subject].label}.`,
    'Improve the clarity of this ONE question for a child. Keep the same skill, the same expected answer and the same difficulty. Fix ambiguity, trim padding, and make the instruction unmistakable.',
    `Concept: ${question.concept}`,
    question.passage ? `Material:\n"""\n${question.passage}\n"""` : '',
    `Question: ${question.prompt}`,
    question.choices?.length ? `Choices: ${question.choices.join(' | ')}` : '',
    `Expected answer: ${question.answer}`,
    'Return a JSON array containing exactly one question object.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const [better] = await askJson(questionSystemPrompt(subject), user, (value) =>
    validateGenerated(value, {
      source: question.source === 'teacher' ? 'today' : question.source,
      topics: [question.topic_id],
      difficulty: question.difficulty,
      studentId: question.student_id,
    }),
  );
  return {
    ...question,
    passage: better.passage,
    prompt: better.prompt,
    choices: better.choices,
    answer: better.answer || question.answer,
    explanation: better.explanation || question.explanation,
  };
}

/**
 * A proposal that brings a hand-edited draft back to the target mix.
 *
 * Nothing is applied here: the teacher previews the proposed list and may keep
 * their own version instead. Teacher-written questions are never touched.
 */
export async function proposeRebalance(params: {
  questions: HomeworkQuestion[];
  target: HomeworkMix;
  subject: SubjectKey;
  student: StudentRow;
  signals: LearningSignals;
  difficulty: number;
  instructions?: string;
}): Promise<HomeworkQuestion[]> {
  const core = params.questions.filter((question) => question.source === 'teacher');
  const personalised = params.questions.filter((question) => question.source !== 'teacher');
  if (!personalised.length) return params.questions;

  const wanted = sourceCounts(params.target, personalised.length);
  const kept: HomeworkQuestion[] = [];
  HOMEWORK_SOURCE_ORDER.forEach((key) => {
    kept.push(...personalised.filter((question) => question.source === key).slice(0, wanted[key]));
  });

  const shortfall: HomeworkSource[] = [];
  HOMEWORK_SOURCE_ORDER.forEach((key) => {
    const have = kept.filter((question) => question.source === key).length;
    for (let i = have; i < wanted[key]; i += 1) shortfall.push(key);
  });

  const added: HomeworkQuestion[] = [];
  for (const key of shortfall) {
    const mix: HomeworkMix = { today: 0, improving: 0, past: 0, mastery: 0 };
    mix[key] = 100;
    // Sequential on purpose: each new question must avoid the previous ones.
    // eslint-disable-next-line no-await-in-loop
    const fresh = await generatePersonalisedQuestions({
      student: params.student,
      subject: params.subject,
      mix,
      difficulty: params.difficulty,
      count: 1,
      signals: params.signals,
      instructions: params.instructions,
      avoid: [...core, ...kept, ...added].map((question) => question.prompt),
    });
    added.push(...fresh);
  }

  return renumber([...core, ...kept, ...added]);
}

/* -------------------------------------------------- per-student assembly */

export interface StudentVersionDraft {
  student: StudentRow;
  questions: HomeworkQuestion[];
  mix: HomeworkMix;
  difficulty: number;
  inheritedMix: boolean;
  error?: string;
}

/**
 * Build the exact homework each selected child will receive.
 *
 * One child failing must never wipe the ones that worked, so every student is
 * generated independently and a failure is recorded against that child alone.
 */
export async function buildStudentVersions(params: {
  mode: HomeworkMode;
  students: StudentRow[];
  settings: ClassSettingsRow | null;
  subject: SubjectKey;
  commonQuestions: HomeworkQuestion[];
  personalisedCount: number;
  instructions?: string;
  targetMix?: HomeworkMix;
  targetDifficulty?: number;
  data: { mastery: MasteryRow[]; lessons: LessonRow[]; attempts: AttemptRow[] };
  onProgress?: (done: number, total: number) => void;
}): Promise<StudentVersionDraft[]> {
  const drafts: StudentVersionDraft[] = [];
  let done = 0;

  for (const student of params.students) {
    const { mix: studentMix, inherited } = studentHomeworkMix(student, params.settings);
    const mix = params.targetMix ?? studentMix;
    const difficulty =
      params.targetDifficulty ?? difficultyFor(student, params.settings).value;
    const signals = learningSignals(student, params.subject, params.data);
    const core = params.commonQuestions.map((question) => ({ ...question }));

    if (params.mode === 'teacher' || params.personalisedCount <= 0) {
      drafts.push({
        student,
        questions: renumber(core),
        mix,
        difficulty,
        inheritedMix: inherited,
      });
    } else {
      try {
        // eslint-disable-next-line no-await-in-loop
        const personalised = await generatePersonalisedQuestions({
          student,
          subject: params.subject,
          mix,
          difficulty,
          count: params.personalisedCount,
          signals,
          instructions: params.instructions,
          avoid: core.map((question) => question.prompt),
        });
        drafts.push({
          student,
          questions: renumber([...core, ...personalised]),
          mix,
          difficulty,
          inheritedMix: inherited,
        });
      } catch (error) {
        drafts.push({
          student,
          questions: renumber(core),
          mix,
          difficulty,
          inheritedMix: inherited,
          error:
            (error as { message?: string })?.message ||
            'Zaki could not build this version. Retry just this student.',
        });
      }
    }

    done += 1;
    params.onProgress?.(done, params.students.length);
  }

  return drafts;
}

/* ------------------------------------------------------------------ grading */

export function settledCount(answers: HomeworkAnswer[]): number {
  return answers.filter((answer) => answer.correct !== null && !answer.awaiting_approval).length;
}

export function correctCount(answers: HomeworkAnswer[]): number {
  return answers.filter((answer) => answer.correct === true && !answer.awaiting_approval).length;
}

export function pendingCount(answers: HomeworkAnswer[]): number {
  return answers.filter((answer) => answer.correct === null || answer.awaiting_approval).length;
}

export interface GradedResult {
  answers: HomeworkAnswer[];
  score: number;
  total: number;
  status: VersionStatus;
}

/**
 * Mark a submission. Deterministic answers are settled straight away, short
 * written answers get an AI verdict, and anything a human must read waits in
 * Needs Review. When the class asks for approval, AI verdicts wait too.
 */
export async function gradeSubmission(params: {
  questions: HomeworkQuestion[];
  answers: HomeworkAnswer[];
  subject: SubjectKey;
  requireApproval: boolean;
}): Promise<GradedResult> {
  const graded: HomeworkAnswer[] = [];

  for (const question of params.questions) {
    const given = params.answers.find((answer) => answer.question_id === question.id);
    const text = given?.answer ?? '';

    if (question.grading === 'teacher') {
      graded.push({
        question_id: question.id,
        answer: text,
        grading: 'teacher',
        correct: null,
        feedback: 'Waiting for your teacher to read this.',
      });
      continue;
    }

    if (question.grading === 'auto' || question.choices?.length) {
      const correct = answerMatchesExpected(question.answer, text);
      graded.push({
        question_id: question.id,
        answer: text,
        grading: 'auto',
        correct,
        feedback: correct ? 'Correct.' : `Expected: ${question.answer}`,
      });
      continue;
    }

    try {
      // eslint-disable-next-line no-await-in-loop
      const verdict = await gradeWrittenAnswer(question, text, params.subject);
      graded.push({
        question_id: question.id,
        answer: text,
        grading: 'ai',
        correct: verdict.correct,
        feedback: verdict.feedback,
        awaiting_approval: params.requireApproval,
      });
    } catch {
      graded.push({
        question_id: question.id,
        answer: text,
        grading: 'teacher',
        correct: null,
        feedback: 'Zaki could not evaluate this one. Please read it yourself.',
      });
    }
  }

  const pending = pendingCount(graded);
  return {
    answers: graded,
    score: correctCount(graded),
    total: params.questions.length,
    status: pending > 0 ? 'needs_review' : 'graded',
  };
}

/* ----------------------------------------------------------------- timeline */

export type HomeworkEvent =
  | 'created'
  | 'assigned'
  | 'started'
  | 'resumed'
  | 'revised'
  | 'submitted'
  | 'reviewed'
  | 'returned'
  | 'paper_result';

const EVENT_LABELS: Record<HomeworkEvent, string> = {
  created: 'Homework created',
  assigned: 'Assigned',
  started: 'Started',
  resumed: 'Continued',
  revised: 'Revised',
  submitted: 'Submitted',
  reviewed: 'Reviewed',
  returned: 'Returned with feedback',
  paper_result: 'Paper result recorded',
};

/**
 * Homework lands in the Timeline this app already has. There is deliberately no
 * second homework timeline and no new analytics page: the same teacher-only
 * feed carries these events, and parents keep their plain-language summary.
 */
export async function logHomeworkEvent(params: {
  student_id: number;
  subject?: string;
  topic?: string;
  event: HomeworkEvent;
  title: string;
  minutes?: number;
  session?: number;
  revision?: number;
  note?: string;
}): Promise<void> {
  const detail = [
    EVENT_LABELS[params.event],
    params.title,
    params.session ? `session ${params.session}` : '',
    params.revision ? `revision ${params.revision}` : '',
    params.note || '',
  ]
    .filter(Boolean)
    .join(' · ');

  await logActivity({
    student_id: params.student_id,
    subject: params.subject,
    topic: params.topic,
    kind: 'homework',
    detail,
    minutes: params.minutes,
  });
}

/* -------------------------------------------------------------- persistence */

export async function loadAssignments(limit = 100): Promise<HomeworkAssignmentRow[]> {
  const res = await client.entities.homework_assignments.query({
    sort: '-created_at',
    limit,
  });
  return (res?.data?.items ?? []) as HomeworkAssignmentRow[];
}

export async function loadVersions(limit = 400): Promise<HomeworkVersionRow[]> {
  const res = await client.entities.homework_versions.query({ sort: '-created_at', limit });
  return (res?.data?.items ?? []) as HomeworkVersionRow[];
}

/* ------------------------------------------------------------------ printing */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function answerSpace(question: HomeworkQuestion): string {
  if (question.choices?.length) {
    return `<ol class="choices" type="A">${question.choices
      .map((choice) => `<li>${escapeHtml(choice)}</li>`)
      .join('')}</ol>`;
  }
  const lines = question.grading === 'teacher' ? 8 : 3;
  return `<div class="lines">${Array.from({ length: lines })
    .map(() => '<span></span>')
    .join('')}</div>`;
}

function worksheetSheet(params: {
  title: string;
  studentName: string;
  className: string;
  subject: string;
  instructions?: string;
  assignedDate?: string;
  dueDate?: string;
  questions: HomeworkQuestion[];
}): string {
  return `
  <section class="sheet">
    <header>
      <h1>${escapeHtml(params.title)}</h1>
      <dl>
        <div><dt>Name</dt><dd>${escapeHtml(params.studentName)}</dd></div>
        <div><dt>Class</dt><dd>${escapeHtml(params.className)}</dd></div>
        <div><dt>Subject</dt><dd>${escapeHtml(params.subject)}</dd></div>
        <div><dt>Date</dt><dd>${escapeHtml(params.assignedDate || '')}</dd></div>
        <div><dt>Due</dt><dd>${escapeHtml(params.dueDate || '')}</dd></div>
      </dl>
    </header>
    ${params.instructions ? `<p class="instructions">${escapeHtml(params.instructions)}</p>` : ''}
    <ol class="questions">
      ${params.questions
        .map(
          (question) => `<li>
            ${question.passage ? `<div class="material">${escapeHtml(question.passage)}</div>` : ''}
            <p class="prompt">${escapeHtml(question.prompt)}</p>
            ${answerSpace(question)}
          </li>`,
        )
        .join('')}
    </ol>
  </section>`;
}

const PRINT_CSS = `
  * { box-sizing: border-box; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #111; margin: 0; padding: 24px; }
  .sheet { page-break-after: always; max-width: 720px; margin: 0 auto 48px; }
  .sheet:last-child { page-break-after: auto; }
  header { border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 16px; }
  h1 { font-size: 22px; margin: 0 0 10px; }
  dl { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 0; font-size: 13px; }
  dl div { display: flex; gap: 6px; }
  dt { font-weight: bold; margin: 0; }
  dd { margin: 0; min-width: 90px; border-bottom: 1px dotted #999; }
  .instructions { background: #f4f4f4; padding: 10px 12px; font-size: 14px; margin: 0 0 18px; }
  ol.questions { padding-left: 22px; }
  ol.questions > li { margin-bottom: 22px; page-break-inside: avoid; }
  .material { border-left: 3px solid #999; padding: 6px 10px; margin-bottom: 8px; font-size: 13px; white-space: pre-line; background: #fafafa; }
  .prompt { font-weight: bold; margin: 0 0 8px; font-size: 15px; }
  ol.choices { margin: 0; padding-left: 20px; font-size: 14px; }
  ol.choices li { margin-bottom: 4px; }
  .lines span { display: block; border-bottom: 1px solid #bbb; height: 22px; }
  @media print { body { padding: 0; } }
`;

/**
 * Printable worksheets. Personalisation is preserved: each child gets their own
 * sheet with their own questions, so Print All never collapses into one generic
 * worksheet.
 */
export function printWorksheets(params: {
  title: string;
  className: string;
  subject: SubjectKey;
  instructions?: string;
  assignedDate?: string;
  dueDate?: string;
  sheets: { studentName: string; questions: HomeworkQuestion[] }[];
}): boolean {
  if (!params.sheets.length) return false;
  const win = window.open('', '_blank');
  if (!win) return false;
  const body = params.sheets
    .map((sheet) =>
      worksheetSheet({
        title: params.title,
        studentName: sheet.studentName,
        className: params.className,
        subject: SUBJECTS[params.subject].label,
        instructions: params.instructions,
        assignedDate: params.assignedDate,
        dueDate: params.dueDate,
        questions: sheet.questions,
      }),
    )
    .join('');
  win.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(
      params.title,
    )}</title><style>${PRINT_CSS}</style></head><body>${body}</body></html>`,
  );
  win.document.close();
  win.focus();
  window.setTimeout(() => win.print(), 350);
  return true;
}

/* ----------------------------------------------------------------- bucketing */

export type HomeworkBucket =
  | 'drafts'
  | 'assigned'
  | 'due'
  | 'submitted'
  | 'needs_review'
  | 'completed';

export const BUCKET_LABELS: Record<HomeworkBucket, string> = {
  drafts: 'Drafts',
  assigned: 'Assigned',
  due: 'Due soon',
  submitted: 'Submitted',
  needs_review: 'Needs review',
  completed: 'Completed',
};

export function daysUntil(dateText?: string): number | null {
  if (!dateText) return null;
  const due = new Date(`${dateText}T23:59:59`);
  if (Number.isNaN(due.getTime())) return null;
  return Math.ceil((due.getTime() - Date.now()) / 86_400_000);
}

/** Which shelves one assignment belongs on, based on its student versions. */
export function bucketsFor(
  assignment: HomeworkAssignmentRow,
  versions: HomeworkVersionRow[],
): HomeworkBucket[] {
  if (assignment.status !== 'assigned') return ['drafts'];
  const mine = versions.filter((version) => version.homework_id === assignment.id);
  const buckets: HomeworkBucket[] = ['assigned'];
  const left = daysUntil(assignment.due_date);
  const open = mine.filter(
    (version) => version.status === 'assigned' || version.status === 'in_progress',
  );
  if (left !== null && left >= 0 && open.length) buckets.push('due');
  if (mine.some((version) => version.status === 'submitted')) buckets.push('submitted');
  if (mine.some((version) => version.status === 'needs_review')) buckets.push('needs_review');
  if (mine.length && mine.every((version) => version.status === 'graded')) buckets.push('completed');
  return buckets;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}