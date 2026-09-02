/**
 * Zaki Isbar — self-directed adult learning.
 *
 * This module is deliberately separate from the kids' curriculum, the teacher
 * console, the parent view and the homework module. It owns one loop: goal ->
 * placement -> path -> teach -> practice -> correct -> prove mastery -> leave ->
 * return -> review -> continue.
 *
 * Two rules shape almost every function below.
 *   1. Teaching mode is generous, mastery-checking mode is strict. They are
 *      different code paths on purpose, and mastery is never granted to keep a
 *      learner moving.
 *   2. Nothing that is meant to be tunable is hardcoded. Review intervals,
 *      absence thresholds, alert thresholds, languages and pricing all come
 *      from the single isbar_settings row.
 */
import { SUBJECTS, SubjectKey, client, dayLabel, generateText } from '@/lib/zaki';

/* ------------------------------------------------------------------- config */

export interface IsbarSettingsRow {
  id: number;
  review_intervals?: string;
  absence_light_days?: number;
  absence_strong_days?: number;
  retention_alert_pct?: number;
  support_alert_count?: number;
  confusion_alert_count?: number;
  languages?: string;
  billing_enabled?: boolean;
  pricing_mode?: string;
  trial_days?: number;
  price_cents?: number;
  currency?: string;
}

export interface IsbarLanguage {
  code: string;
  label: string;
  rtl: boolean;
}

export interface IsbarConfig {
  id: number;
  reviewIntervals: number[];
  absenceLightDays: number;
  absenceStrongDays: number;
  retentionAlertPct: number;
  supportAlertCount: number;
  confusionAlertCount: number;
  languages: IsbarLanguage[];
  billingEnabled: boolean;
  pricingMode: string;
  trialDays: number;
  priceCents: number;
  currency: string;
}

/** Used only until the settings row loads, and kept identical to the seed row. */
export const ISBAR_FALLBACK_CONFIG: IsbarConfig = {
  id: 0,
  reviewIntervals: [1, 4, 10, 30],
  absenceLightDays: 7,
  absenceStrongDays: 21,
  retentionAlertPct: 70,
  supportAlertCount: 3,
  confusionAlertCount: 10,
  languages: [
    { code: 'en', label: 'English', rtl: false },
    { code: 'so', label: 'Somali', rtl: false },
  ],
  billingEnabled: false,
  pricingMode: 'trial',
  trialDays: 7,
  priceCents: 0,
  currency: 'USD',
};

const RTL_CODES = new Set(['ar', 'fa', 'ur', 'he']);

function parseIntervals(raw?: string | null): number[] {
  const list = String(raw ?? '')
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((value) => Number.isFinite(value) && value > 0);
  return list.length ? list : ISBAR_FALLBACK_CONFIG.reviewIntervals;
}

/** Languages are a configurable list so a new one is a data change, not a rewrite. */
function parseLanguages(raw?: string | null): IsbarLanguage[] {
  const list = String(raw ?? '')
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const [code, label] = pair.split(':');
      const key = (code ?? '').trim().toLowerCase();
      if (!key) return null;
      return {
        code: key,
        label: (label ?? '').trim() || key.toUpperCase(),
        rtl: RTL_CODES.has(key),
      } satisfies IsbarLanguage;
    })
    .filter(Boolean) as IsbarLanguage[];
  return list.length ? list : ISBAR_FALLBACK_CONFIG.languages;
}

function positive(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

export function configFrom(row?: IsbarSettingsRow | null): IsbarConfig {
  if (!row) return ISBAR_FALLBACK_CONFIG;
  const base = ISBAR_FALLBACK_CONFIG;
  return {
    id: row.id ?? 0,
    reviewIntervals: parseIntervals(row.review_intervals),
    absenceLightDays: positive(row.absence_light_days, base.absenceLightDays),
    absenceStrongDays: positive(row.absence_strong_days, base.absenceStrongDays),
    retentionAlertPct: positive(row.retention_alert_pct, base.retentionAlertPct),
    supportAlertCount: positive(row.support_alert_count, base.supportAlertCount),
    confusionAlertCount: positive(row.confusion_alert_count, base.confusionAlertCount),
    languages: parseLanguages(row.languages),
    billingEnabled: Boolean(row.billing_enabled),
    pricingMode: row.pricing_mode || base.pricingMode,
    trialDays: positive(row.trial_days, base.trialDays),
    priceCents: Number(row.price_cents ?? 0),
    currency: row.currency || base.currency,
  };
}

export async function loadIsbarConfig(): Promise<IsbarConfig> {
  const res = await client.entities.isbar_settings.query({ sort: 'id', limit: 1 });
  const row = (res?.data?.items?.[0] ?? null) as IsbarSettingsRow | null;
  return configFrom(row);
}

export function languageOf(config: IsbarConfig, code?: string | null): IsbarLanguage {
  const key = (code ?? '').trim().toLowerCase();
  return config.languages.find((lang) => lang.code === key) ?? config.languages[0];
}

/* -------------------------------------------------------------------- rows */

export interface IsbarLearnerRow {
  id: number;
  user_id?: string;
  display_name?: string;
  language?: string;
  session_pref?: number;
  subscription_status?: string;
  trial_start_day?: string;
  first_goal_day?: string;
  last_active_day?: string;
  needs_support?: boolean;
}

export interface IsbarGoalRow {
  id: number;
  learner_id?: number;
  subject?: string;
  topic_id?: string;
  goal_text?: string;
  status?: string;
  current_level?: number;
  start_skill?: string;
  known_skills?: string;
  weak_skills?: string;
  gap_skills?: string;
  path_status?: string;
  created_day?: string;
}

export type IsbarSkillStatus =
  | 'locked'
  | 'in_progress'
  | 'mastered_guided'
  | 'mastered_independent'
  | 'needs_review'
  | 'needs_support';

export interface IsbarSkillRow {
  id: number;
  goal_id?: number;
  position?: number;
  level?: number;
  title?: string;
  concept?: string;
  topic_id?: string;
  minutes_estimate?: number;
  status?: IsbarSkillStatus | string;
  attempts?: number;
  hints_used?: number;
  mastered_day?: string;
  review_stage?: number;
  next_review_day?: string;
  retained_count?: number;
  failed_reviews?: number;
  seen_prompts?: string;
  stuck_rounds?: number;
  explanation_flagged?: boolean;
}

export interface IsbarEventRow {
  id: number;
  learner_id?: number;
  goal_id?: number;
  skill_id?: number;
  concept?: string;
  kind?: string;
  outcome?: string;
  detail?: string;
  minutes?: number;
  day?: string;
  created_at?: string;
}

export interface IsbarCurriculumRow {
  id: number;
  goal_key?: string;
  subject?: string;
  topic_id?: string;
  position?: number;
  level?: number;
  title?: string;
  concept?: string;
  minutes_estimate?: number;
  teacher_note?: string;
  status?: string;
  flagged?: boolean;
  reviewed_by?: string;
  reviewed_day?: string;
}

export const MASTERY_LABELS: Record<string, string> = {
  locked: 'Not started',
  in_progress: 'In Progress',
  mastered_guided: 'Mastered With Guidance',
  mastered_independent: 'Mastered Independently',
  needs_review: 'Needs Review',
  needs_support: 'Needs Support',
};

export function masteryLabel(status?: string): string {
  return MASTERY_LABELS[status ?? ''] ?? 'In Progress';
}

export function isMastered(status?: string): boolean {
  return status === 'mastered_guided' || status === 'mastered_independent';
}

/* ------------------------------------------------------------------- dates */

export function today(): string {
  return isoDay(new Date());
}

export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(from: string, days: number): string {
  const base = from ? new Date(`${from}T00:00:00Z`) : new Date();
  base.setUTCDate(base.getUTCDate() + days);
  return isoDay(base);
}

export function daysBetween(from?: string | null, to = today()): number {
  if (!from) return 0;
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86400000));
}

export function timeInProgram(startDay?: string | null): string {
  const days = daysBetween(startDay);
  if (!startDay) return 'Just started';
  if (days < 1) return 'First day';
  if (days < 14) return `${days} day${days === 1 ? '' : 's'} in`;
  const weeks = Math.floor(days / 7);
  if (weeks < 9) return `${weeks} weeks in`;
  const months = Math.floor(days / 30);
  return `${months} month${months === 1 ? '' : 's'} in`;
}

/* ---------------------------------------------------------------- AI seam */

function extractJson(text: string): string {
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
 * Every Isbar model call goes through the shared seam, so the provider choice
 * (platform balance, the school's own Anthropic key, or platform-then-own)
 * stays a server decision and no key ever reaches the browser.
 */
async function ask(system: string, user: string): Promise<string> {
  return generateText(system, user);
}

/** One repair round so a stray code fence never breaks a learning session. */
async function askJson<T>(
  system: string,
  user: string,
  validate: (value: unknown) => T,
): Promise<T> {
  const first = await ask(`${system}\nReturn ONLY valid JSON. No prose, no code fences.`, user);
  try {
    return validate(JSON.parse(extractJson(first)));
  } catch {
    const repaired = await ask(
      'You repair malformed JSON. Return ONLY the corrected JSON value, nothing else.',
      extractJson(first),
    );
    return validate(JSON.parse(extractJson(repaired)));
  }
}

/**
 * The adult tone rules. Isbar is not the kids' app: no mascot voice, no
 * "still improving" framing, no celebration language, no praise inflation.
 */
function adultVoice(language: IsbarLanguage): string {
  return [
    'You are a tutor for a busy adult learner in a product called Zaki Isbar.',
    'Speak plainly and respectfully, like a competent colleague. Short sentences.',
    'No mascots, no emoji, no exclamation marks, no cheerleading, no childish framing.',
    'Never mention grade levels, school years, other learners, class averages or percentiles.',
    `Write your explanations in ${language.label}. Keep any technical term the learner needs in both ${language.label} and English the first time.`,
  ].join(' ');
}

function groundingLine(note?: string | null): string {
  return note
    ? `Approved teaching note for this skill. Stay inside it and do not contradict it:\n"""\n${note.slice(0, 1500)}\n"""`
    : 'No approved note exists for this skill yet, so keep the explanation conservative and standard.';
}

/* ----------------------------------------------------------- question shape */

export type IsbarQuestionKind = 'mcq' | 'short';

export interface IsbarQuestion {
  prompt: string;
  choices?: string[];
  answer: string;
  explanation: string;
  kind: IsbarQuestionKind;
  /** Only used by the placement check, to say which skill the item probes. */
  skill?: string;
}

function validateQuestion(value: unknown): IsbarQuestion {
  const raw = (value ?? {}) as Record<string, unknown>;
  const prompt = String(raw.prompt ?? raw.question ?? '').trim();
  const answer = String(raw.answer ?? '').trim();
  if (!prompt || !answer) throw new Error('Question missing prompt or answer');
  const choices = Array.isArray(raw.choices) ? raw.choices.map(String).filter(Boolean) : [];
  return {
    prompt,
    choices: choices.length >= 2 ? choices : undefined,
    answer,
    explanation: String(raw.explanation ?? '').trim(),
    kind: choices.length >= 2 ? 'mcq' : 'short',
    skill: String(raw.skill ?? '').trim() || undefined,
  };
}

function validateQuestionList(value: unknown): IsbarQuestion[] {
  const list = Array.isArray(value)
    ? value
    : Array.isArray((value as { questions?: unknown[] })?.questions)
      ? (value as { questions: unknown[] }).questions
      : null;
  if (!list?.length) throw new Error('No questions returned');
  return list.map(validateQuestion);
}

export function parseSeen(raw?: string | null): string[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}



/** Keeps the "never repeat a question" promise cheap to enforce. */
function avoidLine(seen: string[]): string {
  if (!seen.length) return 'No question has been asked on this skill yet.';
  return [
    'These exact questions were already used. Do not reuse or lightly reword any of them:',
    ...seen.slice(-12).map((prompt) => `- ${prompt}`),
  ].join('\n');
}

/* --------------------------------------------------------------- placement */

export interface PlacementProbe extends IsbarQuestion {
  /** 1 = easiest prerequisite, higher = further along the goal. */
  step: number;
}

/**
 * The placement check is adaptive by walking an ordered ladder of probes and
 * stopping as soon as there is enough evidence, rather than forcing a fixed
 * question count. We draft the whole ladder once so the session stays fast.
 */
export async function draftPlacementLadder(params: {
  goalText: string;
  subject: SubjectKey;
  language: IsbarLanguage;
}): Promise<PlacementProbe[]> {
  const system = [
    adultVoice(params.language),
    'You design a short adaptive placement check.',
    'Produce an ordered ladder of 12 questions from clear prerequisite basics up to the full goal skill.',
    'Each item probes exactly one named skill. Never label a level, year or grade.',
    'Each object: {"step": number 1-12, "skill": short skill name, "prompt": one question, "choices": 4 options or omitted for a short written answer, "answer": the exact expected answer, "explanation": one line}.',
    'Mix multiple choice and short written answers.',
  ].join(' ');

  const user = [
    `Subject: ${SUBJECTS[params.subject]?.label ?? params.subject}.`,
    `The learner wrote this goal in their own words: "${params.goalText}".`,
    'Return a JSON array of 12 ladder items ordered from easiest to hardest.',
  ].join('\n');

  const list = await askJson(system, user, validateQuestionList);
  return list.map((question, index) => ({ ...question, step: index + 1 }));
}

export interface PlacementAnswer {
  skill: string;
  step: number;
  /** "known" means the learner used "I already know this" to skip ahead. */
  result: 'correct' | 'wrong' | 'known';
}

export const PLACEMENT_MIN = 5;
export const PLACEMENT_MAX = 15;

/**
 * Adaptive stop rule. Two misses in a row means we have found the edge of what
 * the learner can do, so there is no reason to keep asking.
 */
export function placementDone(answers: PlacementAnswer[], ladderLength: number): boolean {
  if (answers.length >= Math.min(PLACEMENT_MAX, ladderLength)) return true;
  if (answers.length < PLACEMENT_MIN) return false;
  const tail = answers.slice(-2);
  return tail.length === 2 && tail.every((item) => item.result === 'wrong');
}

/** Next probe: keep climbing while the learner is solid, hold position after a miss. */
export function nextProbeIndex(answers: PlacementAnswer[], ladderLength: number): number {
  const used = new Set(answers.map((item) => item.step));
  const lastWrong = answers.length && answers[answers.length - 1].result === 'wrong';
  const highestCleared = answers
    .filter((item) => item.result !== 'wrong')
    .reduce((max, item) => Math.max(max, item.step), 0);
  const target = lastWrong ? highestCleared + 1 : highestCleared + 2;
  for (let step = Math.max(1, target); step <= ladderLength; step += 1) {
    if (!used.has(step)) return step - 1;
  }
  for (let step = 1; step <= ladderLength; step += 1) {
    if (!used.has(step)) return step - 1;
  }
  return -1;
}

export interface PlacementOutcome {
  startSkill: string;
  known: string[];
  weak: string[];
  gaps: string[];
  summary: string;
}

/** Output is a starting point, never a grade label. */
export function summarisePlacement(answers: PlacementAnswer[]): PlacementOutcome {
  const known = answers
    .filter((item) => item.result !== 'wrong')
    .sort((a, b) => a.step - b.step)
    .map((item) => item.skill);
  const weak = answers
    .filter((item) => item.result === 'wrong')
    .sort((a, b) => a.step - b.step)
    .map((item) => item.skill);
  const startSkill = weak[0] ?? known[known.length - 1] ?? 'the first skill of your goal';
  const gaps = weak.slice(1);
  return {
    startSkill,
    known: Array.from(new Set(known)),
    weak: Array.from(new Set(weak)),
    gaps: Array.from(new Set(gaps)),
    summary: `Recommended starting point: ${startSkill}`,
  };
}

/* -------------------------------------------------------------------- path */

export interface PathStep {
  position: number;
  level: number;
  title: string;
  concept: string;
  minutes: number;
}

export function goalKeyOf(subject: string, goalText: string): string {
  const slug = String(goalText)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48);
  return `${subject || 'general'}:${slug || 'goal'}`;
}

/** Released curriculum first. The AI is a drafter here, not the source of truth. */
export async function loadCurriculumPath(goalKey: string): Promise<IsbarCurriculumRow[]> {
  const res = await client.entities.isbar_curriculum.query({
    query: { goal_key: goalKey },
    sort: 'position',
    limit: 100,
  });
  const rows = (res?.data?.items ?? []) as IsbarCurriculumRow[];
  return rows.filter((row) => row.status !== 'retired');
}

export async function draftPath(params: {
  goalText: string;
  subject: SubjectKey;
  language: IsbarLanguage;
  placement: PlacementOutcome;
}): Promise<PathStep[]> {
  const system = [
    adultVoice(params.language),
    'You lay out an ordered learning path of skills.',
    'Group the skills into sequential levels so finishing a level is a visible milestone. About 3 skills per level.',
    'Start at the recommended starting point. Do not include skills the learner already demonstrated.',
    'Each object: {"level": number starting at 1, "title": skill name shown to the learner, "concept": short reusable skill label, "minutes": realistic minutes for one sitting between 5 and 20}.',
    'Never use grade, year or age labels in a title.',
  ].join(' ');

  const user = [
    `Subject: ${SUBJECTS[params.subject]?.label ?? params.subject}.`,
    `Goal in the learner's words: "${params.goalText}".`,
    `Recommended starting point: ${params.placement.startSkill}.`,
    `Already demonstrated: ${params.placement.known.join('; ') || 'nothing yet'}.`,
    `Struggled with: ${params.placement.weak.join('; ') || 'nothing specific'}.`,
    'Return a JSON array of 9 to 12 path steps in order.',
  ].join('\n');

  const steps = await askJson(system, user, (value) => {
    const list = Array.isArray(value)
      ? value
      : Array.isArray((value as { path?: unknown[] })?.path)
        ? (value as { path: unknown[] }).path
        : null;
    if (!list?.length) throw new Error('No path returned');
    return list.map((item, index) => {
      const raw = (item ?? {}) as Record<string, unknown>;
      const title = String(raw.title ?? raw.skill ?? '').trim();
      if (!title) throw new Error('Path step missing a title');
      const level = Number(raw.level ?? 0);
      const minutes = Number(raw.minutes ?? 10);
      return {
        position: index + 1,
        level: Number.isFinite(level) && level > 0 ? Math.round(level) : Math.floor(index / 3) + 1,
        title,
        concept: String(raw.concept ?? title).trim() || title,
        minutes: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 10,
      } satisfies PathStep;
    });
  });
  return steps;
}

export function pathFromCurriculum(rows: IsbarCurriculumRow[]): PathStep[] {
  return rows
    .slice()
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((row, index) => ({
      position: index + 1,
      level: row.level && row.level > 0 ? row.level : Math.floor(index / 3) + 1,
      title: row.title ?? 'Skill',
      concept: row.concept ?? row.title ?? 'skill',
      minutes: row.minutes_estimate && row.minutes_estimate > 0 ? row.minutes_estimate : 10,
    }));
}

/** New goals seed the shared curriculum as drafts so a teacher can review them once. */
export async function saveCurriculumDraft(params: {
  goalKey: string;
  subject: string;
  steps: PathStep[];
}): Promise<void> {
  for (const step of params.steps) {
    await client.entities.isbar_curriculum.create({
      data: {
        goal_key: params.goalKey,
        subject: params.subject,
        position: step.position,
        level: step.level,
        title: step.title,
        concept: step.concept,
        minutes_estimate: step.minutes,
        status: 'draft',
        flagged: false,
      },
    });
  }
}

export async function saveLearnerPath(goalId: number, steps: PathStep[]): Promise<IsbarSkillRow[]> {
  const created: IsbarSkillRow[] = [];
  for (const step of steps) {
    const res = await client.entities.isbar_skills.create({
      data: {
        goal_id: goalId,
        position: step.position,
        level: step.level,
        title: step.title,
        concept: step.concept,
        minutes_estimate: step.minutes,
        status: step.position === 1 ? 'in_progress' : 'locked',
        attempts: 0,
        hints_used: 0,
        review_stage: 0,
        retained_count: 0,
        failed_reviews: 0,
        seen_prompts: '[]',
        stuck_rounds: 0,
        explanation_flagged: false,
      },
    });
    if (res?.data) created.push(res.data as IsbarSkillRow);
  }
  return created;
}

/* ---------------------------------------------------------------- ordering */

export function orderedSkills(skills: IsbarSkillRow[]): IsbarSkillRow[] {
  return skills.slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

/** Reviews outrank new material: retention is the point of the product. */
export function dueReviews(skills: IsbarSkillRow[], day = today()): IsbarSkillRow[] {
  return orderedSkills(skills).filter(
    (skill) => skill.next_review_day && skill.next_review_day <= day,
  );
}

export function nextSkill(skills: IsbarSkillRow[]): IsbarSkillRow | null {
  const ordered = orderedSkills(skills);
  return (
    ordered.find((skill) => skill.status === 'needs_review') ??
    ordered.find((skill) => skill.status === 'in_progress') ??
    ordered.find((skill) => skill.status === 'locked') ??
    ordered.find((skill) => skill.status === 'needs_support') ??
    null
  );
}

export function levelOf(skills: IsbarSkillRow[]): number {
  const pending = nextSkill(skills);
  if (pending) return pending.level ?? 1;
  return orderedSkills(skills).reduce((max, skill) => Math.max(max, skill.level ?? 1), 1);
}

export interface LevelGroup {
  level: number;
  skills: IsbarSkillRow[];
  done: number;
  complete: boolean;
}

export function levelGroups(skills: IsbarSkillRow[]): LevelGroup[] {
  const map = new Map<number, IsbarSkillRow[]>();
  for (const skill of orderedSkills(skills)) {
    const level = skill.level ?? 1;
    map.set(level, [...(map.get(level) ?? []), skill]);
  }
  return Array.from(map.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([level, rows]) => {
      const done = rows.filter((row) => isMastered(row.status)).length;
      return { level, skills: rows, done, complete: done === rows.length && rows.length > 0 };
    });
}

export function completionPct(skills: IsbarSkillRow[]): number {
  if (!skills.length) return 0;
  const done = skills.filter((skill) => isMastered(skill.status)).length;
  return Math.round((done / skills.length) * 100);
}

/* ----------------------------------------------------------------- sessions */

export const SESSION_CHOICES = [
  { minutes: 5, label: '5 minutes' },
  { minutes: 15, label: '15 minutes' },
  { minutes: 30, label: '30 minutes' },
  { minutes: 0, label: 'No limit' },
];

/**
 * A shorter session means fewer items attempted, never an easier bar. The
 * mastery rule in `masteryStatusFor` is identical at 5 minutes and 30.
 */
export function practiceBudget(minutes: number): number {
  if (!minutes) return 6;
  if (minutes <= 5) return 2;
  if (minutes <= 15) return 4;
  return 6;
}

export function sessionLabel(minutes: number): string {
  return SESSION_CHOICES.find((choice) => choice.minutes === minutes)?.label ?? 'No limit';
}

/* -------------------------------------------------------------- AI teacher */

export type TeachMode = 'explain' | 'simpler' | 'example' | 'steps' | 'ask' | 'alternate';

export const TEACH_CONTROLS: { mode: TeachMode; label: string }[] = [
  { mode: 'explain', label: 'Explain the concept' },
  { mode: 'simpler', label: "I don't understand" },
  { mode: 'example', label: 'Give me an example' },
  { mode: 'steps', label: 'Break into smaller steps' },
  { mode: 'ask', label: 'Ask me a question' },
];

const MODE_BRIEF: Record<TeachMode, string> = {
  explain: 'Explain the concept clearly in about 120 words.',
  simpler:
    'The learner did not understand the previous explanation. Explain it a different way, simpler, with a concrete everyday comparison. Do not repeat your earlier wording.',
  example: 'Give one worked example, step by step, then state what it shows in one line.',
  steps: 'Break the skill into 3 to 5 numbered steps, each one short line.',
  ask:
    'Guide with questions instead of answers. Ask one focused question that makes the learner reason a step forward, then stop. Do not reveal the answer.',
  alternate:
    'Previous approaches did not land. Change the angle completely: pick a different representation or entry point than before, and keep it very concrete.',
};

export async function teachTurn(params: {
  skill: IsbarSkillRow;
  goalText: string;
  mode: TeachMode;
  language: IsbarLanguage;
  teacherNote?: string;
  history: string[];
}): Promise<string> {
  const system = [
    adultVoice(params.language),
    'You are teaching one skill in a session. Teaching mode is generous: hints, examples and translations are all fine here.',
    groundingLine(params.teacherNote),
    'Plain text or short markdown only. No headings larger than bold text.',
  ].join(' ');

  const user = [
    `Goal: "${params.goalText}".`,
    `Skill being taught: ${params.skill.title}.`,
    MODE_BRIEF[params.mode],
    params.history.length
      ? `You already said these things, so do not repeat them:\n${params.history
          .slice(-3)
          .map((line) => `- ${line.slice(0, 220)}`)
          .join('\n')}`
      : 'This is the first explanation of this skill.',
  ].join('\n\n');

  return ask(system, user);
}

/* ------------------------------------------------------------------- hints */

export const HINT_LADDER = ['Small clue', 'Stronger clue', 'Guided first step'];
export const HINT_MAX = HINT_LADDER.length;

export async function hintFor(params: {
  skill: IsbarSkillRow;
  question: IsbarQuestion;
  level: number;
  language: IsbarLanguage;
}): Promise<string> {
  const brief =
    params.level <= 1
      ? 'Give a small clue. Point at what to notice. Do not do any step for the learner.'
      : params.level === 2
        ? 'Give a stronger clue. Name the rule or relationship that applies, still without solving.'
        : 'Walk through only the first step, then stop and ask the learner to continue.';
  const system = [
    adultVoice(params.language),
    'You give graded hints on a practice question. Never state the final answer in a hint.',
  ].join(' ');
  const user = [
    `Skill: ${params.skill.title}.`,
    `Question: ${params.question.prompt}`,
    brief,
    'Two or three short sentences.',
  ].join('\n');
  return ask(system, user);
}

export async function fullExplanation(params: {
  skill: IsbarSkillRow;
  question: IsbarQuestion;
  language: IsbarLanguage;
}): Promise<string> {
  const system = [
    adultVoice(params.language),
    'The learner is still stuck after all hints, so now explain the answer in full.',
  ].join(' ');
  const user = [
    `Skill: ${params.skill.title}.`,
    `Question: ${params.question.prompt}`,
    `Expected answer: ${params.question.answer}`,
    'Explain how to reach it in a few short steps, then state the answer.',
  ].join('\n');
  return ask(system, user);
}

/* ---------------------------------------------------------------- practice */

export type QuestionPurpose = 'practice' | 'mastery' | 'review' | 'return' | 'repair';

const PURPOSE_BRIEF: Record<QuestionPurpose, string> = {
  practice: 'A practice question at the normal difficulty of this skill.',
  mastery:
    'A strict mastery check. It must be a fresh application of the skill, not a rehearsal of a worked example, and it must be answerable without hints by someone who truly has the skill.',
  review:
    'A spaced review question. Same underlying skill, clearly NEW context and surface story. For example, a percentage skill first taught as a bare calculation should now appear as a shopping discount.',
  return:
    'A short retention check after time away. Keep it brief and central to the skill, in a new context.',
  repair:
    'A repair question after a failure. Target the exact step that broke, keep the numbers or wording friendly, and stay on the same skill.',
};

export async function generateQuestion(params: {
  skill: IsbarSkillRow;
  goalText: string;
  subject: string;
  purpose: QuestionPurpose;
  language: IsbarLanguage;
  seen: string[];
  teacherNote?: string;
  causeHint?: string;
}): Promise<IsbarQuestion> {
  const system = [
    adultVoice(params.language),
    'You write one active practice question for an adult learner.',
    'Object shape: {"prompt": the question, "choices": array of exactly 4 options for multiple choice or omit the field for a short written answer, "answer": the exact expected answer, "explanation": one or two lines showing why}.',
    params.purpose === 'mastery'
      ? 'This is mastery-checking mode: strict, no scaffolding inside the prompt, no hints embedded.'
      : 'This is teaching mode: the wording may be supportive, but never contains the answer.',
    groundingLine(params.teacherNote),
  ].join(' ');

  const user = [
    `Goal: "${params.goalText}". Subject: ${params.subject}.`,
    `Skill: ${params.skill.title}.`,
    PURPOSE_BRIEF[params.purpose],
    params.causeHint ? `The learner's last mistake looked like this: ${params.causeHint}` : '',
    avoidLine(params.seen),
    'Return one JSON object.',
  ]
    .filter(Boolean)
    .join('\n\n');

  return askJson(system, user, validateQuestion);
}

function normalise(text: string): string {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[\s,]+/g, ' ')
    .replace(/[.!?;:'"()[\]]/g, '')
    .trim();
}

export interface MarkResult {
  correct: boolean;
  /** Plain-language reason the answer went wrong, used to target the feedback. */
  cause: string;
  feedback: string;
}

/** Multiple choice is exact. Written answers fall back to the model. */
export async function markAnswer(params: {
  question: IsbarQuestion;
  given: string;
  skill: IsbarSkillRow;
  language: IsbarLanguage;
}): Promise<MarkResult> {
  const expected = normalise(params.question.answer);
  const given = normalise(params.given).replace(/^[a-d][).]\s*/, '');
  if (!given) {
    return { correct: false, cause: 'no answer given', feedback: 'Give it a try first.' };
  }
  if (expected.replace(/^[a-d][).]\s*/, '') === given) {
    return { correct: true, cause: '', feedback: '' };
  }
  // Multiple choice is settled locally; only written answers need the model.
  if (params.question.kind === 'mcq') {
    return diagnose(params);
  }
  return diagnose(params);
}

/**
 * On a wrong answer we name the likely cause and address that specific gap.
 * The caller then asks a new, different question — never the same one reworded.
 */
async function diagnose(params: {
  question: IsbarQuestion;
  given: string;
  skill: IsbarSkillRow;
  language: IsbarLanguage;
}): Promise<MarkResult> {
  const system = [
    adultVoice(params.language),
    'You mark one answer and diagnose the misunderstanding behind it.',
    'Object shape: {"correct": true or false, "cause": short label for the likely misunderstanding, "feedback": two or three sentences addressing that specific gap}.',
    'Mark a written answer correct when it means the same thing as the expected answer, even if the wording differs.',
    'Do not praise. Do not restate the same question.',
  ].join(' ');
  const user = [
    `Skill: ${params.skill.title}.`,
    `Question: ${params.question.prompt}`,
    `Expected answer: ${params.question.answer}`,
    `Learner answered: ${params.given}`,
    'Return one JSON object.',
  ].join('\n');

  return askJson(system, user, (value) => {
    const raw = (value ?? {}) as Record<string, unknown>;
    return {
      correct: Boolean(raw.correct),
      cause: String(raw.cause ?? '').trim() || 'unclear step',
      feedback: String(raw.feedback ?? '').trim() || 'Look again at the step in the middle.',
    } satisfies MarkResult;
  });
}

/* ------------------------------------------------------------- mastery rule */

/**
 * The whole trust story of Isbar lives here. Finishing a lesson never earns
 * independent mastery: the learner has to answer a fresh question with no hint
 * and no reveal.
 */
export function masteryStatusFor(params: {
  correct: boolean;
  freshQuestion: boolean;
  hintsUsedOnCheck: number;
  answerRevealed: boolean;
  helpEarlier: boolean;
}): IsbarSkillStatus | null {
  if (!params.correct) return null;
  const independent =
    params.freshQuestion &&
    params.hintsUsedOnCheck === 0 &&
    !params.answerRevealed &&
    !params.helpEarlier;
  return independent ? 'mastered_independent' : 'mastered_guided';
}

export function reviewDayFor(config: IsbarConfig, stage: number, from = today()): string {
  const intervals = config.reviewIntervals;
  const index = Math.min(Math.max(stage, 0), intervals.length - 1);
  return addDays(from, intervals[index]);
}

/* ------------------------------------------------------------ persistence */

export async function ensureLearner(user: {
  id?: string;
  name?: string;
  email?: string;
}): Promise<IsbarLearnerRow> {
  const res = await client.entities.isbar_learners.query({ sort: 'id', limit: 1 });
  const existing = (res?.data?.items?.[0] ?? null) as IsbarLearnerRow | null;
  if (existing) {
    if (existing.last_active_day !== today()) {
      await client.entities.isbar_learners.update({
        id: String(existing.id),
        data: { last_active_day: today() },
      });
    }
    return existing;
  }
  const created = await client.entities.isbar_learners.create({
    data: {
      user_id: user.id ?? '',
      display_name: user.name || (user.email ?? '').split('@')[0] || 'Learner',
      language: 'en',
      session_pref: 15,
      subscription_status: 'trial',
      trial_start_day: today(),
      last_active_day: today(),
      needs_support: false,
    },
  });
  return created?.data as IsbarLearnerRow;
}

export async function updateLearner(id: number, data: Partial<IsbarLearnerRow>): Promise<void> {
  await client.entities.isbar_learners.update({ id: String(id), data });
}

export async function loadGoals(): Promise<IsbarGoalRow[]> {
  const res = await client.entities.isbar_goals.query({ sort: '-id', limit: 50 });
  return (res?.data?.items ?? []) as IsbarGoalRow[];
}

export async function loadSkills(goalId: number): Promise<IsbarSkillRow[]> {
  const res = await client.entities.isbar_skills.query({
    query: { goal_id: goalId },
    sort: 'position',
    limit: 200,
  });
  return (res?.data?.items ?? []) as IsbarSkillRow[];
}

export async function updateSkill(id: number, data: Partial<IsbarSkillRow>): Promise<void> {
  await client.entities.isbar_skills.update({ id: String(id), data });
}

export async function updateGoal(id: number, data: Partial<IsbarGoalRow>): Promise<void> {
  await client.entities.isbar_goals.update({ id: String(id), data });
}

export async function loadEvents(limit = 60): Promise<IsbarEventRow[]> {
  const res = await client.entities.isbar_events.query({ sort: '-id', limit });
  return (res?.data?.items ?? []) as IsbarEventRow[];
}

export async function logIsbarEvent(entry: {
  learner_id?: number;
  goal_id?: number;
  skill_id?: number;
  concept?: string;
  kind: string;
  outcome?: string;
  detail?: string;
  minutes?: number;
}): Promise<void> {
  await client.entities.isbar_events.create({ data: { ...entry, day: today() } });
}

/** Remembering the exact prompt is what stops a question ever repeating. */
export async function rememberPrompt(skill: IsbarSkillRow, prompt: string): Promise<string[]> {
  const seen = [...parseSeen(skill.seen_prompts), prompt].slice(-30);
  await updateSkill(skill.id, { seen_prompts: JSON.stringify(seen) });
  return seen;
}

/* ------------------------------------------------ self-serve registration */

/**
 * Only the fields Isbar signup needs. The full directory type lives in
 * lib/admin.ts; duplicating four fields here keeps the analytics module out of
 * the learner bundle.
 */
export interface IsbarAccountRow {
  id: number;
  display_name: string;
  email?: string;
  role?: string;
  account_status?: string;
  interface_language?: string;
  acquisition_channel?: string;
  signup_day?: string;
}

/** Asked once at signup so acquisition reporting has a real answer, not a guess. */
export const ISBAR_CHANNELS: { value: string; label: string }[] = [
  { value: 'organic', label: 'I found it myself' },
  { value: 'referral', label: 'Someone told me about it' },
  { value: 'ad_campaign', label: 'I saw an ad' },
  { value: 'school_partner', label: 'Through a school' },
  { value: 'other', label: 'Somewhere else' },
];

async function profileByEmail(email: string): Promise<IsbarAccountRow | null> {
  const res = await client.entities.account_profiles.query({ query: { email }, limit: 1 });
  return (res?.data?.items?.[0] ?? null) as IsbarAccountRow | null;
}

/**
 * Finds the directory row for the signed-in person. Stored addresses are not
 * guaranteed to be lower-cased, so the exact address is tried first and the
 * normalised one second rather than assuming either.
 */
export async function findAccountProfile(email?: string | null): Promise<IsbarAccountRow | null> {
  const raw = (email ?? '').trim();
  if (!raw) return null;
  const exact = await profileByEmail(raw);
  if (exact) return exact;
  const lower = raw.toLowerCase();
  return lower === raw ? null : profileByEmail(lower);
}

export interface SelfSignupResult {
  profile: IsbarAccountRow;
  /** False when an account already existed, so the UI can say so plainly. */
  created: boolean;
  /** True when an existing non-self role was left untouched. */
  roleKept: boolean;
}

/**
 * Registers an adult as a self-learner.
 *
 * Two rules are load-bearing. An existing role is never rewritten, so a child
 * account can never promote itself to `self` by walking through this page. And
 * a second visit updates the existing row instead of creating a duplicate.
 */
export async function registerSelfLearner(params: {
  user: { id?: string; name?: string; email?: string };
  displayName: string;
  language: string;
  channel: string;
}): Promise<SelfSignupResult> {
  const displayName = params.displayName.trim();
  const existing = await findAccountProfile(params.user.email);

  let profile = existing;
  let created = false;
  let roleKept = false;

  if (existing) {
    if ((existing.role ?? '') === 'self') {
      await client.entities.account_profiles.update({
        id: String(existing.id),
        data: {
          display_name: displayName,
          interface_language: params.language,
          last_active_day: today(),
        },
      });
      profile = { ...existing, display_name: displayName, interface_language: params.language };
    } else {
      // A teacher, parent, student or admin keeps the account they already
      // have; Isbar simply opens alongside it.
      roleKept = true;
    }
  } else {
    const res = await client.entities.account_profiles.create({
      data: {
        display_name: displayName,
        email: (params.user.email ?? '').trim(),
        role: 'self',
        account_status: 'active',
        interface_language: params.language,
        acquisition_channel: params.channel,
        signup_day: today(),
        last_active_day: today(),
      },
    });
    profile = res?.data as IsbarAccountRow;
    created = true;
  }

  const learner = await ensureLearner(params.user);
  await updateLearner(learner.id, { display_name: displayName, language: params.language });
  await logIsbarEvent({
    learner_id: learner.id,
    kind: 'account',
    outcome: 'ok',
    detail: created ? 'Self-learner account created' : 'Isbar account confirmed',
  });

  return { profile: profile as IsbarAccountRow, created, roleKept };
}

/* ------------------------------------------------------- return after absence */

export type AbsenceLevel = 'none' | 'light' | 'strong';

export function absenceLevel(
  learner: IsbarLearnerRow | null,
  config: IsbarConfig,
  lastSeenDay?: string | null,
): AbsenceLevel {
  const day = lastSeenDay ?? learner?.last_active_day;
  const gap = daysBetween(day);
  if (!day || gap <= 0) return 'none';
  if (gap >= config.absenceStrongDays) return 'strong';
  if (gap >= config.absenceLightDays) return 'light';
  return 'none';
}

/** A return check never restarts the path; it samples recent material only. */
export function returnCheckSkills(skills: IsbarSkillRow[], level: AbsenceLevel): IsbarSkillRow[] {
  if (level === 'none') return [];
  const mastered = orderedSkills(skills)
    .filter((skill) => isMastered(skill.status))
    .slice(-4)
    .reverse();
  return level === 'strong' ? mastered.slice(0, 3) : mastered.slice(0, 1);
}

/* -------------------------------------------------------------- escalation */

export type EscalationStep = 'alternate' | 'prerequisite' | 'retry' | 'support';

/**
 * Rather than looping the same explanation forever, we walk a fixed ladder and
 * then admit the skill is not landing.
 */
export function escalationFor(stuckRounds: number): EscalationStep {
  if (stuckRounds <= 1) return 'alternate';
  if (stuckRounds === 2) return 'prerequisite';
  if (stuckRounds === 3) return 'retry';
  return 'support';
}

export function prerequisiteOf(
  skills: IsbarSkillRow[],
  skill: IsbarSkillRow,
): IsbarSkillRow | null {
  const ordered = orderedSkills(skills);
  const index = ordered.findIndex((row) => row.id === skill.id);
  return index > 0 ? ordered[index - 1] : null;
}

/**
 * Pattern-level signal: when enough different learners stall on the same skill
 * despite different explanation angles, the explanation is the problem, not the
 * learners. Flagging it puts the skill in front of a verified teacher once.
 */
export async function flagWeakExplanation(params: {
  concept: string;
  config: IsbarConfig;
}): Promise<boolean> {
  const res = await client.entities.isbar_events.queryAll({
    query: { kind: 'stuck', concept: params.concept },
    limit: 500,
  });
  const rows = (res?.data?.items ?? []) as IsbarEventRow[];
  const learners = new Set(rows.map((row) => row.learner_id ?? 0));
  if (learners.size < params.config.confusionAlertCount) return false;

  const curriculum = await client.entities.isbar_curriculum.query({
    query: { concept: params.concept },
    limit: 10,
  });
  const rowsToFlag = (curriculum?.data?.items ?? []) as IsbarCurriculumRow[];
  for (const row of rowsToFlag) {
    if (!row.flagged) {
      await client.entities.isbar_curriculum.update({
        id: String(row.id),
        data: { flagged: true },
      });
    }
  }
  return true;
}

/* -------------------------------------------------------- executive signals */

export interface IsbarAdminData {
  learners: IsbarLearnerRow[];
  skills: IsbarSkillRow[];
  events: IsbarEventRow[];
  curriculum: IsbarCurriculumRow[];
  config: IsbarConfig;
}

export async function loadIsbarAdminData(): Promise<IsbarAdminData> {
  const [config, learners, skills, events, curriculum] = await Promise.all([
    loadIsbarConfig(),
    client.entities.isbar_learners.queryAll({ sort: 'id', limit: 500 }),
    client.entities.isbar_skills.queryAll({ sort: 'id', limit: 1000 }),
    client.entities.isbar_events.queryAll({ sort: '-id', limit: 1000 }),
    client.entities.isbar_curriculum.query({ sort: 'position', limit: 500 }),
  ]);
  return {
    config,
    learners: (learners?.data?.items ?? []) as IsbarLearnerRow[],
    skills: (skills?.data?.items ?? []) as IsbarSkillRow[],
    events: (events?.data?.items ?? []) as IsbarEventRow[],
    curriculum: (curriculum?.data?.items ?? []) as IsbarCurriculumRow[],
  };
}

function activeIn(events: IsbarEventRow[], days: number): number {
  const cutoff = addDays(today(), -days);
  const ids = new Set(
    events.filter((row) => (row.day ?? '') >= cutoff).map((row) => row.learner_id ?? 0),
  );
  ids.delete(0);
  return ids.size;
}

export interface IsbarSignals {
  activeToday: number;
  active7: number;
  active30: number;
  newLearners: number;
  independentRate: number;
  retentionRate: number;
  needsSupport: number;
  errorRate: number;
  masteryEvents: number;
  reviewEvents: number;
}

export function isbarSignals(data: IsbarAdminData): IsbarSignals {
  const mastery = data.events.filter((row) => row.kind === 'mastery');
  const independent = mastery.filter((row) => row.outcome === 'independent').length;
  const reviews = data.events.filter((row) => row.kind === 'review' || row.kind === 'return_check');
  const passed = reviews.filter((row) => row.outcome === 'passed').length;
  const errors = data.events.filter((row) => row.kind === 'error').length;
  return {
    activeToday: activeIn(data.events, 0),
    active7: activeIn(data.events, 7),
    active30: activeIn(data.events, 30),
    newLearners: data.learners.filter((row) => Boolean(row.first_goal_day)).length,
    independentRate: mastery.length ? Math.round((independent / mastery.length) * 100) : 0,
    retentionRate: reviews.length ? Math.round((passed / reviews.length) * 100) : 0,
    needsSupport: data.learners.filter((row) => row.needs_support).length,
    errorRate: data.events.length ? Math.round((errors / data.events.length) * 100) : 0,
    masteryEvents: mastery.length,
    reviewEvents: reviews.length,
  };
}

export interface IsbarAlert {
  id: string;
  text: string;
  tone: 'warn' | 'info';
}

/** A short actionable list, not a dashboard. Every threshold is configurable. */
export function isbarAlerts(data: IsbarAdminData, signals: IsbarSignals): IsbarAlert[] {
  const alerts: IsbarAlert[] = [];
  const config = data.config;

  const byConcept = new Map<string, { passed: number; total: number }>();
  for (const row of data.events) {
    if (row.kind !== 'review' && row.kind !== 'return_check') continue;
    const key = row.concept || 'unnamed skill';
    const entry = byConcept.get(key) ?? { passed: 0, total: 0 };
    entry.total += 1;
    if (row.outcome === 'passed') entry.passed += 1;
    byConcept.set(key, entry);
  }
  for (const [concept, entry] of byConcept) {
    if (entry.total < 3) continue;
    const pct = Math.round((entry.passed / entry.total) * 100);
    if (pct < config.retentionAlertPct) {
      alerts.push({
        id: `retention-${concept}`,
        tone: 'warn',
        text: `Retention on ${concept} is ${pct}%, below the ${config.retentionAlertPct}% threshold.`,
      });
    }
  }

  if (signals.needsSupport >= config.supportAlertCount) {
    alerts.push({
      id: 'support',
      tone: 'warn',
      text: `${signals.needsSupport} learners are flagged Needs Support.`,
    });
  }

  const stuckByConcept = new Map<string, Set<number>>();
  for (const row of data.events) {
    if (row.kind !== 'stuck') continue;
    const key = row.concept || 'unnamed skill';
    const set = stuckByConcept.get(key) ?? new Set<number>();
    set.add(row.learner_id ?? 0);
    stuckByConcept.set(key, set);
  }
  for (const [concept, learners] of stuckByConcept) {
    if (learners.size >= config.confusionAlertCount) {
      alerts.push({
        id: `confusion-${concept}`,
        tone: 'warn',
        text: `Repeated confusion spike on ${concept}: ${learners.size} learners stalled. The explanation needs a teacher rewrite.`,
      });
    }
  }

  const flagged = data.curriculum.filter((row) => row.flagged).length;
  if (flagged) {
    alerts.push({
      id: 'flagged',
      tone: 'info',
      text: `${flagged} skill explanations are waiting for a verified teacher to improve them.`,
    });
  }

  const drafts = data.curriculum.filter((row) => row.status === 'draft').length;
  if (drafts) {
    alerts.push({
      id: 'drafts',
      tone: 'info',
      text: `${drafts} AI-drafted path steps have not been reviewed yet.`,
    });
  }

  return alerts.slice(0, 8);
}