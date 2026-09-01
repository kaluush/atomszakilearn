/**
 * Executive / admin analytics domain layer.
 *
 * Every figure here is derived from durable records: the account directory,
 * engagement events, ad spend lines, AI cost lines, security flags, curriculum
 * drafts and question attempts. None of it is ever rendered in a student or
 * parent view — cross-user comparisons stay inside the admin console.
 */
import { AttemptRow, client, weekKeyOf, weekStartOf } from './zaki';

/* ------------------------------------------------------------------- types */

/**
 * "self" is the Zaki Isbar adult self-learner. It has no teacher and no parent
 * attached. Kids still cannot self-register — that rule is unchanged.
 */
export type PlatformRole = 'student' | 'teacher' | 'parent' | 'self' | 'admin';

export const LEARNER_FACING_ROLES: PlatformRole[] = ['student', 'teacher', 'parent', 'self'];

export type AccountStatus = 'active' | 'disabled' | 'deleted';

export interface AccountProfileRow {
  id: number;
  display_name: string;
  email?: string;
  role: PlatformRole;
  account_status?: AccountStatus;
  teacher_verified?: boolean;
  interface_language?: string;
  acquisition_channel?: string;
  campaign?: string;
  region?: string;
  signup_day?: string;
  last_active_day?: string;
  linked_student_id?: number;
  status_reason?: string;
}

export interface EngagementEventRow {
  id: number;
  profile_id: number;
  role: PlatformRole;
  area?: string;
  subject?: string;
  topic?: string;
  minutes?: number;
  interface_language?: string;
  day: string;
}

export interface AdSpendRow {
  id: number;
  channel: string;
  campaign?: string;
  region?: string;
  day: string;
  amount_usd?: number;
  impressions?: number;
  clicks?: number;
  signups?: number;
}

export interface AiCostRow {
  id: number;
  feature: string;
  model?: string;
  day: string;
  calls?: number;
  tokens?: number;
  cost_usd?: number;
}

export type SecurityFlagStatus = 'open' | 'reviewed' | 'dismissed';

export interface SecurityFlagRow {
  id: number;
  profile_id: number;
  kind: string;
  occurrences?: number;
  window_label?: string;
  status?: SecurityFlagStatus;
  detail?: string;
  reviewed_by?: string;
  review_note?: string;
  created_at?: string;
}

export type DraftStatus = 'pending' | 'approved' | 'revised' | 'rejected';

export interface CurriculumDraftRow {
  id: number;
  subject: string;
  topic: string;
  concept: string;
  sequence_order?: number;
  draft_body?: string;
  rationale?: string;
  status?: DraftStatus;
  live?: boolean;
  reviewed_by?: string;
  reviewer_note?: string;
  ai_model?: string;
  learners_stuck?: number;
}

/* --------------------------------------------------------------- constants */

/** Admins never touch credentials. Password reset stays with the account holder. */
export const PASSWORD_RESET_NOTE =
  'Password reset stays fully self-service. Nobody here can read, set or reset a password — ' +
  'the account holder does it from the sign-in screen.';

export const INTERNAL_ONLY_NOTE =
  'Internal only. Per-person activity and rankings are never shown in a student, parent or teacher view.';

export const ACTIVE_TARGET_STORAGE_KEY = 'zaki.admin.activeTarget';
export const IDENTITY_STORAGE_KEY = 'zaki.admin.identity';
export const DEFAULT_ACTIVE_TARGET = 400;

/** A concept is flagged when this many different learners are stuck on it. */
export const EXPLANATION_FLAG_MIN_LEARNERS = 3;
/** …and the tutor has already tried at least this many explanation angles. */
export const EXPLANATION_FLAG_MIN_ANGLES = 2;

/* --------------------------------------------------------------- utilities */

export function humanLabel(raw?: string | null): string {
  const value = (raw ?? '').trim();
  if (!value) return 'Not recorded';
  return value
    .replace(/_/g, ' ')
    .replace(/\b([a-z])/g, (match) => match.toUpperCase())
    .replace(/\bAi\b/g, 'AI')
    .replace(/\bTts\b/g, 'TTS');
}

export function parseDay(day?: string | null): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((day ?? '').trim());
  if (!match) return null;
  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function dayKeyOf(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabelOf(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function weekLabelOf(start: Date): string {
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const format = (value: Date) =>
    value.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${format(start)} – ${format(end)}`;
}

function daysApart(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

export function money(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const digits = Math.abs(value) < 100 ? 2 : 0;
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function count(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString('en-US') : '—';
}

export function share(part: number, whole: number): string {
  if (!whole) return '—';
  return `${Math.round((part / whole) * 100)}%`;
}

export function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = minutes / 60;
  return `${hours.toFixed(hours < 10 ? 1 : 0)} h`;
}

export function isLiveAccount(profile: AccountProfileRow): boolean {
  return (profile.account_status ?? 'active') === 'active';
}

/* ----------------------------------------------------------------- loading */

export interface AdminData {
  profiles: AccountProfileRow[];
  events: EngagementEventRow[];
  spend: AdSpendRow[];
  aiCosts: AiCostRow[];
  flags: SecurityFlagRow[];
  drafts: CurriculumDraftRow[];
  attempts: AttemptRow[];
}

export async function loadAccountProfiles(): Promise<AccountProfileRow[]> {
  const res = await client.entities.account_profiles.query({ sort: 'id', limit: 500 });
  return (res?.data?.items ?? []) as AccountProfileRow[];
}

export async function loadAdminData(): Promise<AdminData> {
  const [profiles, events, spend, aiCosts, flags, drafts, attempts] = await Promise.all([
    client.entities.account_profiles.query({ sort: 'id', limit: 500 }),
    client.entities.engagement_events.query({ sort: '-day', limit: 2000 }),
    client.entities.ad_spend.query({ sort: 'day', limit: 500 }),
    client.entities.ai_costs.query({ sort: 'day', limit: 500 }),
    client.entities.security_flags.query({ sort: '-id', limit: 200 }),
    client.entities.curriculum_drafts.query({ sort: 'sequence_order', limit: 300 }),
    // Attempts are owned per signing-in user, so the plain query would only ever
    // return the admin's own rows. queryAll reads across every learner, which is
    // what a shared-concept signal needs.
    client.entities.exam_attempts.queryAll({ sort: '-created_at', limit: 1000 }),
  ]);

  return {
    profiles: (profiles?.data?.items ?? []) as AccountProfileRow[],
    events: (events?.data?.items ?? []) as EngagementEventRow[],
    spend: (spend?.data?.items ?? []) as AdSpendRow[],
    aiCosts: (aiCosts?.data?.items ?? []) as AiCostRow[],
    flags: (flags?.data?.items ?? []) as SecurityFlagRow[],
    drafts: (drafts?.data?.items ?? []) as CurriculumDraftRow[],
    attempts: (attempts?.data?.items ?? []) as AttemptRow[],
  };
}

/* ------------------------------------------------------- active user counts */

export interface RoleCounts {
  student: number;
  teacher: number;
  parent: number;
  total: number;
}

function emptyRoleCounts(): RoleCounts {
  return { student: 0, teacher: 0, parent: 0, total: 0 };
}

function addRole(counts: RoleCounts, role: PlatformRole): void {
  if (role === 'student' || role === 'teacher' || role === 'parent') {
    counts[role] += 1;
    counts.total += 1;
  }
}

/**
 * Distinct accounts with a recorded session inside the reference week, split by
 * role. Uses the same Monday-based week the student streak uses, so "active this
 * week" means one thing across the whole product.
 */
export function activeUsersByRole(
  events: EngagementEventRow[],
  reference = new Date(),
): RoleCounts {
  const targetWeek = weekKeyOf(reference);
  const seen = new Map<number, PlatformRole>();

  events.forEach((event) => {
    const when = parseDay(event.day);
    if (!when || weekKeyOf(when) !== targetWeek) return;
    seen.set(event.profile_id, event.role);
  });

  const counts = emptyRoleCounts();
  seen.forEach((role) => addRole(counts, role));
  return counts;
}

export interface ActiveTrendRow {
  weekKey: string;
  label: string;
  student: number;
  teacher: number;
  parent: number;
  total: number;
}

export function activeUserTrend(
  events: EngagementEventRow[],
  weeksBack = 8,
  reference = new Date(),
): ActiveTrendRow[] {
  const perWeek = new Map<string, Map<number, PlatformRole>>();

  events.forEach((event) => {
    const when = parseDay(event.day);
    if (!when) return;
    const key = weekKeyOf(when);
    const bucket = perWeek.get(key) ?? new Map<number, PlatformRole>();
    bucket.set(event.profile_id, event.role);
    perWeek.set(key, bucket);
  });

  const rows: ActiveTrendRow[] = [];
  for (let offset = weeksBack - 1; offset >= 0; offset -= 1) {
    const start = weekStartOf(reference);
    start.setDate(start.getDate() - offset * 7);
    const key = dayKeyOf(start);
    const counts = emptyRoleCounts();
    (perWeek.get(key) ?? new Map<number, PlatformRole>()).forEach((role) => addRole(counts, role));
    rows.push({ weekKey: key, label: weekLabelOf(start), ...counts });
  }
  return rows;
}

/**
 * Accounts considered active inside a calendar month. An account counts when it
 * has a recorded session that month, or when its last recorded activity falls in
 * that month — so older months are not silently reported as zero.
 */
export function activeProfileIdsInMonth(
  events: EngagementEventRow[],
  profiles: AccountProfileRow[],
  monthKey: string,
): Set<number> {
  const ids = new Set<number>();
  events.forEach((event) => {
    const when = parseDay(event.day);
    if (when && monthKeyOf(when) === monthKey) ids.add(event.profile_id);
  });
  profiles.forEach((profile) => {
    const when = parseDay(profile.last_active_day);
    if (when && monthKeyOf(when) === monthKey) ids.add(profile.id);
  });
  return ids;
}

/* ------------------------------------------------------------------ growth */

export interface SignupBucket {
  monthKey: string;
  label: string;
  student: number;
  teacher: number;
  parent: number;
  total: number;
  cumulative: number;
}

export function signupsByMonth(
  profiles: AccountProfileRow[],
  reference = new Date(),
): SignupBucket[] {
  const dated = profiles
    .map((profile) => ({ profile, when: parseDay(profile.signup_day) }))
    .filter((entry): entry is { profile: AccountProfileRow; when: Date } => Boolean(entry.when));

  if (!dated.length) return [];

  const earliest = dated.reduce((min, entry) => (entry.when < min ? entry.when : min), dated[0].when);
  const cursor = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
  const last = new Date(reference.getFullYear(), reference.getMonth(), 1);

  const buckets: SignupBucket[] = [];
  let running = 0;

  while (cursor <= last) {
    const key = monthKeyOf(cursor);
    const counts = emptyRoleCounts();
    dated.forEach((entry) => {
      if (monthKeyOf(entry.when) === key) addRole(counts, entry.profile.role);
    });
    running += counts.total;
    buckets.push({ monthKey: key, label: monthLabelOf(key), ...counts, cumulative: running });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return buckets;
}

export interface RetentionRow {
  day: number;
  label: string;
  eligible: number;
  retained: number;
  rate: number;
}

/**
 * Retention here means "still active this long after signing up". An account is
 * only counted once it has actually had the chance to reach that milestone, so a
 * brand-new signup never drags the day-30 figure down.
 */
export function retentionCurve(
  profiles: AccountProfileRow[],
  reference = new Date(),
  milestones = [1, 7, 30],
): RetentionRow[] {
  const cohort = profiles
    .filter((profile) => (profile.account_status ?? 'active') !== 'deleted')
    .map((profile) => ({
      signup: parseDay(profile.signup_day),
      lastActive: parseDay(profile.last_active_day),
    }))
    .filter((entry): entry is { signup: Date; lastActive: Date | null } => Boolean(entry.signup));

  return milestones.map((day) => {
    const eligible = cohort.filter((entry) => daysApart(entry.signup, reference) >= day);
    const retained = eligible.filter(
      (entry) => entry.lastActive && daysApart(entry.signup, entry.lastActive) >= day,
    );
    return {
      day,
      label: `Day ${day}`,
      eligible: eligible.length,
      retained: retained.length,
      rate: eligible.length ? retained.length / eligible.length : 0,
    };
  });
}

export interface AcquisitionRow {
  channel: string;
  label: string;
  signups: number;
  share: number;
  activeNow: number;
}

export function acquisitionMix(
  profiles: AccountProfileRow[],
  events: EngagementEventRow[],
  reference = new Date(),
): AcquisitionRow[] {
  const targetWeek = weekKeyOf(reference);
  const activeIds = new Set<number>();
  events.forEach((event) => {
    const when = parseDay(event.day);
    if (when && weekKeyOf(when) === targetWeek) activeIds.add(event.profile_id);
  });

  const buckets = new Map<string, { signups: number; activeNow: number }>();
  profiles.forEach((profile) => {
    const key = profile.acquisition_channel || 'other';
    const bucket = buckets.get(key) ?? { signups: 0, activeNow: 0 };
    bucket.signups += 1;
    if (activeIds.has(profile.id)) bucket.activeNow += 1;
    buckets.set(key, bucket);
  });

  const total = profiles.length;
  return Array.from(buckets.entries())
    .map(([channel, bucket]) => ({
      channel,
      label: humanLabel(channel),
      signups: bucket.signups,
      share: total ? bucket.signups / total : 0,
      activeNow: bucket.activeNow,
    }))
    .sort((a, b) => b.signups - a.signups);
}

/* -------------------------------------------------------------- engagement */

export interface UsageRow {
  key: string;
  label: string;
  sublabel?: string;
  sessions: number;
  minutes: number;
  people: number;
}

function foldUsage(
  events: EngagementEventRow[],
  keyOf: (event: EngagementEventRow) => string | null,
  labelOf: (event: EngagementEventRow) => { label: string; sublabel?: string },
): UsageRow[] {
  const buckets = new Map<
    string,
    { label: string; sublabel?: string; sessions: number; minutes: number; people: Set<number> }
  >();

  events.forEach((event) => {
    const key = keyOf(event);
    if (!key) return;
    const meta = labelOf(event);
    const bucket =
      buckets.get(key) ?? { ...meta, sessions: 0, minutes: 0, people: new Set<number>() };
    bucket.sessions += 1;
    bucket.minutes += event.minutes ?? 0;
    bucket.people.add(event.profile_id);
    buckets.set(key, bucket);
  });

  return Array.from(buckets.entries())
    .map(([key, bucket]) => ({
      key,
      label: bucket.label,
      sublabel: bucket.sublabel,
      sessions: bucket.sessions,
      minutes: bucket.minutes,
      people: bucket.people.size,
    }))
    .sort((a, b) => b.minutes - a.minutes || b.sessions - a.sessions);
}

export function subjectTopicUsage(events: EngagementEventRow[]): UsageRow[] {
  return foldUsage(
    events,
    (event) => (event.subject && event.topic ? `${event.subject}::${event.topic}` : null),
    (event) => ({ label: event.topic ?? '', sublabel: humanLabel(event.subject) }),
  );
}

export function subjectUsage(events: EngagementEventRow[]): UsageRow[] {
  return foldUsage(
    events,
    (event) => event.subject || null,
    (event) => ({ label: humanLabel(event.subject) }),
  );
}

export function areaUsage(events: EngagementEventRow[]): UsageRow[] {
  return foldUsage(
    events,
    (event) => event.area || null,
    (event) => ({ label: humanLabel(event.area) }),
  );
}

const LANGUAGE_NAMES: Record<string, string> = { en: 'English', ar: 'Arabic' };

export function languageUsage(events: EngagementEventRow[]): UsageRow[] {
  return foldUsage(
    events,
    (event) => event.interface_language || null,
    (event) => ({
      label: LANGUAGE_NAMES[event.interface_language ?? ''] ?? humanLabel(event.interface_language),
    }),
  );
}

export interface TopUserRow {
  profileId: number;
  name: string;
  role: PlatformRole;
  minutes: number;
  sessions: number;
  activeDays: number;
}

/** Internal-only leaderboard. Never surfaced to a learner, parent or teacher. */
export function topActiveUsers(
  events: EngagementEventRow[],
  profiles: AccountProfileRow[],
  limit = 8,
): TopUserRow[] {
  const byId = new Map(profiles.map((profile) => [profile.id, profile]));
  const buckets = new Map<number, { minutes: number; sessions: number; days: Set<string> }>();

  events.forEach((event) => {
    const bucket =
      buckets.get(event.profile_id) ?? { minutes: 0, sessions: 0, days: new Set<string>() };
    bucket.minutes += event.minutes ?? 0;
    bucket.sessions += 1;
    bucket.days.add(event.day);
    buckets.set(event.profile_id, bucket);
  });

  return Array.from(buckets.entries())
    .map(([profileId, bucket]) => {
      const profile = byId.get(profileId);
      return {
        profileId,
        name: profile?.display_name ?? `Account ${profileId}`,
        role: profile?.role ?? 'student',
        minutes: bucket.minutes,
        sessions: bucket.sessions,
        activeDays: bucket.days.size,
      };
    })
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, limit);
}

/* ------------------------------------------------------------------- costs */

export interface ChannelSpendRow {
  channel: string;
  label: string;
  amount: number;
  signups: number;
  regions: { region: string; amount: number }[];
}

export function spendByChannel(spend: AdSpendRow[]): ChannelSpendRow[] {
  const buckets = new Map<string, { amount: number; signups: number; regions: Map<string, number> }>();

  spend.forEach((row) => {
    const bucket =
      buckets.get(row.channel) ?? { amount: 0, signups: 0, regions: new Map<string, number>() };
    bucket.amount += row.amount_usd ?? 0;
    bucket.signups += row.signups ?? 0;
    const region = row.region || 'Unassigned';
    bucket.regions.set(region, (bucket.regions.get(region) ?? 0) + (row.amount_usd ?? 0));
    buckets.set(row.channel, bucket);
  });

  return Array.from(buckets.entries())
    .map(([channel, bucket]) => ({
      channel,
      label: humanLabel(channel),
      amount: bucket.amount,
      signups: bucket.signups,
      regions: Array.from(bucket.regions.entries())
        .map(([region, amount]) => ({ region, amount }))
        .sort((a, b) => b.amount - a.amount),
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface RegionSpendRow {
  region: string;
  amount: number;
  signups: number;
  channels: number;
}

export function spendByRegion(spend: AdSpendRow[]): RegionSpendRow[] {
  const buckets = new Map<string, { amount: number; signups: number; channels: Set<string> }>();

  spend.forEach((row) => {
    const region = row.region || 'Unassigned';
    const bucket =
      buckets.get(region) ?? { amount: 0, signups: 0, channels: new Set<string>() };
    bucket.amount += row.amount_usd ?? 0;
    bucket.signups += row.signups ?? 0;
    bucket.channels.add(row.channel);
    buckets.set(region, bucket);
  });

  return Array.from(buckets.entries())
    .map(([region, bucket]) => ({
      region,
      amount: bucket.amount,
      signups: bucket.signups,
      channels: bucket.channels.size,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface CostPerActiveUserRow {
  monthKey: string;
  label: string;
  adSpend: number;
  aiCost: number;
  activeUsers: number;
  /** Ad spend divided by active users — deliberately not cost per click. */
  cpau: number;
  /** Ad spend plus AI cost per active user, the true cost of serving someone. */
  blended: number;
}

export function costPerActiveUser(
  spend: AdSpendRow[],
  aiCosts: AiCostRow[],
  events: EngagementEventRow[],
  profiles: AccountProfileRow[],
): CostPerActiveUserRow[] {
  const months = new Set<string>();
  const addMonth = (day?: string) => {
    const when = parseDay(day);
    if (when) months.add(monthKeyOf(when));
  };
  spend.forEach((row) => addMonth(row.day));
  aiCosts.forEach((row) => addMonth(row.day));
  events.forEach((row) => addMonth(row.day));

  return Array.from(months)
    .sort()
    .map((monthKey) => {
      const adSpend = spend
        .filter((row) => {
          const when = parseDay(row.day);
          return when && monthKeyOf(when) === monthKey;
        })
        .reduce((sum, row) => sum + (row.amount_usd ?? 0), 0);

      const aiCost = aiCosts
        .filter((row) => {
          const when = parseDay(row.day);
          return when && monthKeyOf(when) === monthKey;
        })
        .reduce((sum, row) => sum + (row.cost_usd ?? 0), 0);

      const activeUsers = activeProfileIdsInMonth(events, profiles, monthKey).size;

      return {
        monthKey,
        label: monthLabelOf(monthKey),
        adSpend,
        aiCost,
        activeUsers,
        cpau: activeUsers ? adSpend / activeUsers : 0,
        blended: activeUsers ? (adSpend + aiCost) / activeUsers : 0,
      };
    });
}

export interface FeatureCostRow {
  feature: string;
  label: string;
  cost: number;
  calls: number;
  tokens: number;
  share: number;
}

export function aiCostByFeature(aiCosts: AiCostRow[]): FeatureCostRow[] {
  const buckets = new Map<string, { cost: number; calls: number; tokens: number }>();

  aiCosts.forEach((row) => {
    const bucket = buckets.get(row.feature) ?? { cost: 0, calls: 0, tokens: 0 };
    bucket.cost += row.cost_usd ?? 0;
    bucket.calls += row.calls ?? 0;
    bucket.tokens += row.tokens ?? 0;
    buckets.set(row.feature, bucket);
  });

  const total = Array.from(buckets.values()).reduce((sum, bucket) => sum + bucket.cost, 0);

  return Array.from(buckets.entries())
    .map(([feature, bucket]) => ({
      feature,
      label: humanLabel(feature),
      cost: bucket.cost,
      calls: bucket.calls,
      tokens: bucket.tokens,
      share: total ? bucket.cost / total : 0,
    }))
    .sort((a, b) => b.cost - a.cost);
}

/* ------------------------------------------- shared-concept quality signals */

export interface ExplanationFlag {
  key: string;
  concept: string;
  subject: string;
  topic: string;
  learnersStuck: number;
  /** How many different explanation angles the tutor already tried. */
  aiAngles: number;
  attempts: number;
  draftId?: number;
  reason: string;
}

/**
 * Detects a concept that many different learners are stuck on even after the
 * tutor tried several explanation angles. That pattern points at the
 * explanation, not at the children, so it is raised as a review flag.
 *
 * Only the concept and an aggregate learner count leave this function. No child
 * is named and no learner is ranked against another.
 */
export function explanationQualityFlags(
  attempts: AttemptRow[],
  drafts: CurriculumDraftRow[],
): ExplanationFlag[] {
  const buckets = new Map<
    string,
    {
      concept: string;
      subject: string;
      topic: string;
      learners: Set<number>;
      angles: number;
      attempts: number;
    }
  >();

  attempts.forEach((attempt) => {
    const concept = (attempt.concept ?? '').trim();
    if (!concept || attempt.is_correct || attempt.resolved_after_tutoring) return;
    const key = concept.toLowerCase();
    const bucket =
      buckets.get(key) ??
      {
        concept,
        subject: attempt.subject ?? '',
        topic: attempt.topic ?? '',
        learners: new Set<number>(),
        angles: 0,
        attempts: 0,
      };
    bucket.learners.add(attempt.student_id);
    bucket.angles = Math.max(bucket.angles, attempt.guiding_rounds ?? 0);
    bucket.attempts += 1;
    buckets.set(key, bucket);
  });

  const flags = new Map<string, ExplanationFlag>();

  buckets.forEach((bucket, key) => {
    if (
      bucket.learners.size < EXPLANATION_FLAG_MIN_LEARNERS ||
      bucket.angles < EXPLANATION_FLAG_MIN_ANGLES
    ) {
      return;
    }
    flags.set(key, {
      key,
      concept: bucket.concept,
      subject: bucket.subject,
      topic: bucket.topic,
      learnersStuck: bucket.learners.size,
      aiAngles: bucket.angles,
      attempts: bucket.attempts,
      reason:
        `${bucket.learners.size} different learners are still stuck after ${bucket.angles} ` +
        'explanation angles. The wording may be the problem, not the children.',
    });
  });

  // Curriculum drafts carry their own stuck-learner counter, which covers
  // concepts that have not generated question attempts yet.
  drafts.forEach((draft) => {
    const stuck = draft.learners_stuck ?? 0;
    if (stuck < EXPLANATION_FLAG_MIN_LEARNERS) return;
    const key = draft.concept.trim().toLowerCase();
    const existing = flags.get(key);
    if (existing) {
      flags.set(key, {
        ...existing,
        draftId: draft.id,
        learnersStuck: Math.max(existing.learnersStuck, stuck),
      });
      return;
    }
    flags.set(key, {
      key,
      concept: draft.concept,
      subject: draft.subject,
      topic: draft.topic,
      learnersStuck: stuck,
      aiAngles: EXPLANATION_FLAG_MIN_ANGLES,
      attempts: 0,
      draftId: draft.id,
      reason:
        `${stuck} different learners are tracked as stuck on this concept. ` +
        'Worth rewriting the explanation before releasing more practice on it.',
    });
  });

  return Array.from(flags.values()).sort((a, b) => b.learnersStuck - a.learnersStuck);
}

/* ------------------------------------------------- account administration */

export async function setAccountRole(id: number, role: PlatformRole): Promise<void> {
  await client.entities.account_profiles.update({ id: String(id), data: { role } });
}

export async function setTeacherVerified(id: number, verified: boolean): Promise<void> {
  await client.entities.account_profiles.update({
    id: String(id),
    data: { teacher_verified: verified },
  });
}

export async function setAccountStatus(
  id: number,
  status: AccountStatus,
  reason: string,
): Promise<void> {
  await client.entities.account_profiles.update({
    id: String(id),
    data: { account_status: status, status_reason: reason },
  });
}

export async function deleteAccount(id: number): Promise<void> {
  await client.entities.account_profiles.delete({ id: String(id) });
}

/** Flags are review-only: recording a decision never blocks or unblocks anyone. */
export async function reviewSecurityFlag(
  id: number,
  status: Exclude<SecurityFlagStatus, 'open'>,
  reviewer: string,
  note: string,
): Promise<void> {
  await client.entities.security_flags.update({
    id: String(id),
    data: { status, reviewed_by: reviewer, review_note: note },
  });
}

/* ------------------------------------------------------- curriculum review */

export interface DraftGroup {
  key: string;
  subject: string;
  topic: string;
  items: CurriculumDraftRow[];
}

export function groupDrafts(drafts: CurriculumDraftRow[]): DraftGroup[] {
  const groups = new Map<string, DraftGroup>();

  drafts.forEach((draft) => {
    const key = `${draft.subject}::${draft.topic}`;
    const group =
      groups.get(key) ?? { key, subject: draft.subject, topic: draft.topic, items: [] };
    group.items.push(draft);
    groups.set(key, group);
  });

  groups.forEach((group) => {
    group.items.sort((a, b) => (a.sequence_order ?? 0) - (b.sequence_order ?? 0) || a.id - b.id);
  });

  return Array.from(groups.values()).sort(
    (a, b) => a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic),
  );
}

export async function saveDraftBody(
  id: number,
  body: string,
  reviewer: string,
  note: string,
): Promise<void> {
  await client.entities.curriculum_drafts.update({
    id: String(id),
    data: { draft_body: body, status: 'revised', reviewed_by: reviewer, reviewer_note: note },
  });
}

export async function releaseDraft(id: number, reviewer: string, note: string): Promise<void> {
  await client.entities.curriculum_drafts.update({
    id: String(id),
    data: { status: 'approved', live: true, reviewed_by: reviewer, reviewer_note: note },
  });
}

export async function rejectDraft(id: number, reviewer: string, note: string): Promise<void> {
  await client.entities.curriculum_drafts.update({
    id: String(id),
    data: { status: 'rejected', live: false, reviewed_by: reviewer, reviewer_note: note },
  });
}

export async function withdrawDraft(id: number, reviewer: string): Promise<void> {
  await client.entities.curriculum_drafts.update({
    id: String(id),
    data: { live: false, status: 'revised', reviewed_by: reviewer },
  });
}

/**
 * Swaps a draft with its neighbour and writes both new positions, so the order a
 * teacher sets is the order that persists for learners.
 */
export async function moveDraft(
  group: DraftGroup,
  index: number,
  direction: -1 | 1,
): Promise<CurriculumDraftRow[]> {
  const items = [...group.items];
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;

  [items[index], items[target]] = [items[target], items[index]];

  const renumbered = items.map((item, position) => ({ ...item, sequence_order: position + 1 }));
  await Promise.all(
    renumbered
      .filter((item, position) => item.sequence_order !== group.items[position]?.sequence_order)
      .map((item) =>
        client.entities.curriculum_drafts.update({
          id: String(item.id),
          data: { sequence_order: item.sequence_order },
        }),
      ),
  );
  return renumbered;
}

/* ---------------------------------------------------------------- identity */

export interface AdminIdentity {
  profile: AccountProfileRow | null;
  /** Executive analytics, account administration and cost reporting. */
  canSeeExecutive: boolean;
  /** Curriculum release is a teaching decision, not an operations decision. */
  canReviewCurriculum: boolean;
}

export function identityFor(profile: AccountProfileRow | null): AdminIdentity {
  if (!profile || !isLiveAccount(profile)) {
    return { profile: null, canSeeExecutive: false, canReviewCurriculum: false };
  }
  return {
    profile,
    canSeeExecutive: profile.role === 'admin',
    canReviewCurriculum: profile.role === 'teacher' && Boolean(profile.teacher_verified),
  };
}

export function readStoredIdentityId(): number | null {
  try {
    const raw = window.localStorage.getItem(IDENTITY_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeStoredIdentityId(id: number | null): void {
  try {
    if (id === null) window.localStorage.removeItem(IDENTITY_STORAGE_KEY);
    else window.localStorage.setItem(IDENTITY_STORAGE_KEY, String(id));
  } catch {
    // A blocked storage API must never stop the console from rendering.
  }
}

export function readActiveTarget(): number {
  try {
    const raw = window.localStorage.getItem(ACTIVE_TARGET_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_ACTIVE_TARGET;
  } catch {
    return DEFAULT_ACTIVE_TARGET;
  }
}

export function writeActiveTarget(value: number): void {
  try {
    window.localStorage.setItem(ACTIVE_TARGET_STORAGE_KEY, String(value));
  } catch {
    // Ignored on purpose, see writeStoredIdentityId.
  }
}