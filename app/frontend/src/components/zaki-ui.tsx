/** Shared Zaki Learn UI primitives: shell, badges, markdown, confetti, focus picker. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Markdown from 'markdown-to-jsx';
import { Link, useLocation } from 'react-router-dom';
import {
  BookOpen,
  CalendarCheck,
  Check,
  ChevronDown,
  Flame,
  GraduationCap,
  HelpCircle,
  Home,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { goToSignIn, watchAuth } from '@/lib/firebase';
import { Card, CardContent } from '@/components/ui/card';
import {
  AI_REVIEW_RULE,
  ASSETS,
  ActivityRow,
  AiDraftOption,
  CURRICULUM,
  MasteryRow,
  SUBJECTS,
  SubjectKey,
  TopicCategory,
  WEEKLY_ACTIVE_STRONG_DAYS,
  WeeklyStreak,
  buildWeeklyStreak,
  client,
  resolveMaterialImages,
  searchCategories,
  topicLabel,
} from '@/lib/zaki';

/* ------------------------------------------------------------------ auth */

export type AuthState = 'loading' | 'authenticated' | 'anonymous';

export interface AuthUser {
  id?: string;
  name?: string;
  email?: string;
}

/** Three-state auth. Never assume anonymous while the check is still pending. */
export function useAuth() {
  const [state, setState] = useState<AuthState>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const unsubscribe = watchAuth((firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setState('anonymous');
        return;
      }
      setUser({
        id: firebaseUser.uid,
        name: firebaseUser.displayName ?? undefined,
        email: firebaseUser.email ?? undefined,
      });
      setState('authenticated');
    });
    return unsubscribe;
  }, []);

  return { state, user };
}

export function SignInPanel({ blurb }: { blurb: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 rounded-3xl border-2 border-primary/20 bg-card p-8 text-center shadow-sm">
      <img src={ASSETS.mascot} alt="Zaki the owl, waving" className="h-24 w-24 object-contain" />
      <div className="space-y-2">
        <h2 className="text-xl">Sign in to continue</h2>
        <p className="text-sm text-muted-foreground">{blurb}</p>
      </div>
      <Button size="lg" className="w-full" onClick={() => goToSignIn('signin')}>
        Sign in to Zaki Learn
      </Button>
    </div>
  );
}

/* ----------------------------------------------------------------- shell */

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <img src={ASSETS.mascot} alt="Zaki" className="h-10 w-10 object-contain" />
      {!compact && (
        <span className="font-display text-xl font-bold tracking-tight text-primary">
          Zaki Learn
        </span>
      )}
    </Link>
  );
}

export interface ShellTab {
  to: string;
  label: string;
}

export function AppShell({
  tabs,
  roleLabel,
  children,
}: {
  tabs: ShellTab[];
  roleLabel: string;
  children: React.ReactNode;
}) {
  const location = useLocation();
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border glass-panel">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <BrandMark />
          <nav className="ml-2 hidden items-center gap-1 md:flex">
            {tabs.map((tab) => {
              const active =
                location.pathname === tab.to || location.pathname.startsWith(`${tab.to}/`);
              return (
                <Link
                  key={tab.to}
                  to={tab.to}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors duration-200 ease-out-quart',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:md:bg-secondary hover:md:text-foreground',
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Badge variant="secondary" className="hidden rounded-full sm:inline-flex">
              {roleLabel}
            </Badge>
            <Link
              to="/"
              aria-label="Switch console"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-colors duration-150 ease-out-quart hover:md:bg-accent"
            >
              <UserRound className="h-4.5 w-4.5" />
            </Link>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-border px-4 py-2 md:hidden">
          {tabs.map((tab) => {
            const active =
              location.pathname === tab.to || location.pathname.startsWith(`${tab.to}/`);
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold',
                  active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}

/* ---------------------------------------------------------------- badges */

export function SubjectBadge({
  subject,
  size = 'md',
}: {
  subject: SubjectKey;
  size?: 'sm' | 'md';
}) {
  const meta = SUBJECTS[subject] ?? SUBJECTS.english;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold',
        meta.soft,
        meta.text,
        meta.border,
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm',
      )}
    >
      <span aria-hidden>{meta.emoji}</span>
      {meta.label}
    </span>
  );
}

/** Encouraging framing: never "failed", only "still improving". */
export function MasteryPill({ status }: { status?: string }) {
  const mastered = status === 'mastered';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
        mastered ? 'bg-mastered/15 text-mastered' : 'bg-improving/15 text-improving',
      )}
    >
      {mastered ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
      {mastered ? 'Mastered' : 'Still improving'}
    </span>
  );
}

export function SectionTitle({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-border bg-card/60 p-8 text-center">
      <img
        src={ASSETS.mascot}
        alt=""
        className="mx-auto h-16 w-16 object-contain opacity-90"
        aria-hidden
      />
      <h3 className="mt-3">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-20 w-full rounded-2xl" />
      ))}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </span>
  );
}

/* --------------------------------------------------------------- markdown */

/**
 * Renders tutor output. Bold must appear as bold, never as literal asterisks,
 * and the Rule / Examples / Your turn headings get real visual structure.
 */
export function TutorMarkdown({ text, rtl = false }: { text: string; rtl?: boolean }) {
  if (!text.trim()) return null;
  return (
    <div
      dir={rtl ? 'rtl' : undefined}
      className="space-y-3 text-[15px] leading-relaxed text-foreground"
    >
      <Markdown
        options={{
          forceBlock: true,
          overrides: {
            h3: {
              props: {
                className:
                  'mt-4 first:mt-0 font-display text-base font-bold uppercase tracking-wide text-primary',
              },
            },
            h2: { props: { className: 'font-display text-lg font-bold text-primary' } },
            p: { props: { className: 'text-[15px] leading-relaxed' } },
            strong: { props: { className: 'font-bold text-foreground' } },
            ul: { props: { className: 'ml-5 list-disc space-y-1.5' } },
            ol: { props: { className: 'ml-5 list-decimal space-y-1.5' } },
            code: {
              props: { className: 'rounded bg-secondary px-1.5 py-0.5 text-sm' },
            },
          },
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}

/* --------------------------------------------------- question presentation */

/**
 * Three visually distinct layers, used everywhere a question is shown:
 *
 *  1. PassagePanel — the supporting material to read (dashed amber-green frame)
 *  2. QuestionStem — the question itself (solid teal frame with a thick left bar)
 *  3. AnswerZone   — where the child responds (recessed neutral surface)
 *
 * Keeping these in one place means a reading passage, a word-problem setup and
 * a bare question all render consistently across student, teacher and lesson
 * screens instead of collapsing into one undifferentiated wall of text.
 */
export function PassagePanel({
  text,
  rtl = false,
  label = 'Read this first',
}: {
  text?: string;
  rtl?: boolean;
  label?: string;
}) {
  if (!text || !text.trim()) return null;
  return (
    <section
      aria-label={label}
      className="rounded-2xl border-2 border-dashed border-improving/50 bg-improving/[0.07] p-4 sm:p-5"
    >
      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-improving">
        <BookOpen className="h-3.5 w-3.5" aria-hidden />
        {label}
      </p>
      <div
        dir={rtl ? 'rtl' : undefined}
        className="whitespace-pre-line text-[15px] leading-7 text-foreground/90"
      >
        {text.trim()}
      </div>
    </section>
  );
}

export function QuestionStem({
  text,
  rtl = false,
  label = 'The question',
}: {
  text: string;
  rtl?: boolean;
  label?: string;
}) {
  return (
    <section
      aria-label="Question"
      className="rounded-2xl border-2 border-l-[6px] border-primary/35 border-l-primary bg-primary/[0.08] p-4 sm:p-5"
    >
      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
        <HelpCircle className="h-3.5 w-3.5" aria-hidden />
        {label}
      </p>
      <p
        dir={rtl ? 'rtl' : undefined}
        className="font-display text-lg font-bold leading-snug text-foreground sm:text-xl"
      >
        {text}
      </p>
    </section>
  );
}

export function AnswerZone({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={label} className="rounded-2xl border-2 border-border bg-secondary/45 p-4 sm:p-5">
      <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {icon}
        {label}
      </p>
      {children}
    </section>
  );
}

/** A, B, C, D ... so choices read as options rather than as more question text. */
export function choiceLetter(index: number): string {
  return String.fromCharCode(65 + (index % 26));
}

/**
 * Compact review row for teacher-facing lists of questions. Same three-layer
 * language as the runner, just denser: material stays visually recessed behind
 * a left rule, the question stays the bold foreground line, choices read as
 * lettered options.
 */
export function QuestionReviewItem({
  index,
  passage,
  prompt,
  choices,
  rtl = false,
}: {
  index: number;
  passage?: string;
  prompt: string;
  choices?: string[];
  rtl?: boolean;
}) {
  return (
    <li className="space-y-2 rounded-xl border border-border bg-card/80 p-3">
      {passage && passage.trim() && (
        <div className="border-l-[3px] border-dashed border-improving/60 bg-improving/[0.06] py-1.5 pl-3">
          <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-improving">
            Material
          </p>
          <p
            dir={rtl ? 'rtl' : undefined}
            className="line-clamp-4 whitespace-pre-line text-xs leading-5 text-muted-foreground"
          >
            {passage.trim()}
          </p>
        </div>
      )}
      <p dir={rtl ? 'rtl' : undefined} className="text-sm font-semibold leading-snug">
        <span className="tabular mr-1.5 text-muted-foreground">{index}.</span>
        {prompt}
      </p>
      {choices && choices.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {choices.map((choice, ci) => (
            <li
              key={ci}
              dir={rtl ? 'rtl' : undefined}
              className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground"
            >
              <span className="font-bold">{choiceLetter(ci)}.</span> {choice}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/* ----------------------------------------------- reviewing AI-written work */

/**
 * The one place AI-written content is offered to a human.
 *
 * Standing app rule: nothing Zaki writes is ever applied on its own. Whatever
 * the feature is — exam questions, a lesson explanation, a celebration message,
 * a parent note — the drafts arrive here as clearly labelled options, and only
 * the option a teacher or parent actually chooses is used.
 */
export function AiOptionReview<T>({
  title,
  options,
  selectedId,
  onSelect,
  renderPreview,
  footer,
  hint,
}: {
  title: string;
  options: AiDraftOption<T>[];
  selectedId: string | null;
  onSelect: (option: AiDraftOption<T>) => void;
  renderPreview: (option: AiDraftOption<T>) => React.ReactNode;
  footer?: React.ReactNode;
  hint?: string;
}) {
  if (!options.length) return null;
  return (
    <Card className="rounded-3xl border-2 border-primary/30">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" aria-hidden />
          <h3 className="font-display text-base font-bold">{title}</h3>
          <Badge variant="secondary" className="rounded-full text-[11px]">
            Your choice, not Zaki&apos;s
          </Badge>
        </div>

        <div className="flex flex-wrap items-start gap-2 rounded-2xl bg-secondary/60 p-3.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          <p className="min-w-[14rem] flex-1 text-xs text-muted-foreground">
            {hint ?? AI_REVIEW_RULE}
          </p>
        </div>

        <div className="space-y-3">
          {options.map((option, optionIndex) => {
            const chosen = selectedId === option.id;
            return (
              <div
                key={option.id}
                className={cn(
                  'space-y-3 rounded-2xl border-2 p-4 transition-colors duration-150 ease-out-quart',
                  chosen ? 'border-primary bg-primary/[0.06]' : 'border-border bg-card',
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-border bg-secondary text-xs font-bold text-secondary-foreground"
                    aria-hidden
                  >
                    {optionIndex + 1}
                  </span>
                  <p className="font-display font-bold">{option.label}</p>
                  {chosen && <Badge className="rounded-full text-[11px]">Chosen</Badge>}
                  <Button
                    size="sm"
                    variant={chosen ? 'secondary' : 'default'}
                    className="ml-auto"
                    onClick={() => onSelect(option)}
                  >
                    {chosen ? 'Selected' : 'Use this one'}
                  </Button>
                </div>
                {option.note && (
                  <p className="text-xs text-muted-foreground">{option.note}</p>
                )}
                <div className="rounded-xl bg-background/70 p-3.5">{renderPreview(option)}</div>
              </div>
            );
          })}
        </div>

        {footer}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------ weekly streak */

/**
 * Weekly streak, not daily. A week only counts when the student did real
 * practice — an exam, self-practice or today's-lesson work — on at least one
 * day, and two separate days marks it as a strong week. Simply opening the app
 * never counts. The same rule feeds admin active-user reporting.
 */
export function WeeklyStreakCard({
  activities,
  weeksBack = 8,
  audience = 'student',
  studentName,
}: {
  activities: ActivityRow[];
  weeksBack?: number;
  audience?: 'student' | 'parent';
  studentName?: string;
}) {
  const streak: WeeklyStreak = useMemo(
    () => buildWeeklyStreak(activities, weeksBack),
    [activities, weeksBack],
  );
  const current = streak.currentWeek;
  const daysThisWeek = current?.activeDays ?? 0;
  const who = audience === 'parent' ? (studentName ?? 'Your child') : 'You';

  const thisWeekLine = current?.strong
    ? `${who} practised on ${daysThisWeek} separate days this week. That is a strong week.`
    : current?.met
      ? `${who} ${audience === 'parent' ? 'has' : 'have'} practised on 1 day this week. One more separate day makes it a strong week.`
      : `No practice logged this week yet. One real session is enough to keep the streak going.`;

  return (
    <Card className="rounded-3xl border-2">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-improving/15">
            <Flame className="h-6 w-6 text-improving" aria-hidden />
          </span>
          <div className="min-w-[10rem] flex-1">
            <h3 className="font-display text-lg font-bold">
              {streak.current} week{streak.current === 1 ? '' : 's'} in a row
            </h3>
            <p className="text-sm text-muted-foreground">{thisWeekLine}</p>
          </div>
          <div className="text-right">
            <p className="tabular font-display text-2xl font-bold text-primary">{streak.best}</p>
            <p className="text-xs font-semibold text-muted-foreground">best run</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {streak.weeks.map((week) => (
            <span
              key={week.weekKey}
              title={`${week.label}: ${week.activeDays} active day${
                week.activeDays === 1 ? '' : 's'
              }`}
              className={cn(
                'flex h-9 min-w-[3.25rem] flex-col items-center justify-center rounded-xl border-2 text-[10px] font-bold',
                week.strong
                  ? 'border-mastered bg-mastered/15 text-mastered'
                  : week.met
                    ? 'border-improving bg-improving/15 text-improving'
                    : 'border-dashed border-border bg-card text-muted-foreground',
                week.isCurrent && 'ring-2 ring-primary/40',
              )}
            >
              <span className="tabular">{week.activeDays}d</span>
              <span className="font-medium opacity-80">
                {week.isCurrent ? 'now' : week.label.split(' – ')[0]}
              </span>
            </span>
          ))}
        </div>

        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <CalendarCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />A week counts once
          there is real practice — an exam, self-practice or today&apos;s lesson.{' '}
          {WEEKLY_ACTIVE_STRONG_DAYS} separate days makes it a strong week. Just opening the app
          never counts.
        </p>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------- material rendering */

/**
 * Teacher material, images included. The lesson document stores only storage
 * keys, so each image is resolved to a viewable URL at display time.
 */
export function MaterialHtml({
  html,
  className,
}: {
  html: string;
  className?: string;
}) {
  const [resolved, setResolved] = useState(html);

  useEffect(() => {
    let active = true;
    setResolved(html);
    resolveMaterialImages(html)
      .then((next) => {
        if (active) setResolved(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [html]);

  if (!html.trim()) return null;
  return (
    <div
      className={cn(
        'prose prose-sm max-w-none rounded-2xl border border-border bg-card p-4 [&_img]:my-3 [&_img]:max-h-80 [&_img]:rounded-xl [&_img]:border [&_img]:border-border',
        className,
      )}
      dangerouslySetInnerHTML={{ __html: resolved }}
    />
  );
}

/* --------------------------------------------------------------- confetti */

const CONFETTI_COLORS = [
  'hsl(var(--subject-english))',
  'hsl(var(--subject-math))',
  'hsl(var(--subject-science))',
  'hsl(var(--subject-arabic))',
  'hsl(var(--primary))',
];

/** Golden-buzzer moment. Fires once, then gets out of the way. */
export function ConfettiBurst({ pieces = 70 }: { pieces?: number }) {
  const shards = useMemo(
    () =>
      Array.from({ length: pieces }).map((_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        duration: 2 + Math.random() * 1.2,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        size: 7 + Math.random() * 9,
      })),
    [pieces],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden>
      {shards.map((s) => (
        <span
          key={s.id}
          className="absolute top-0 animate-confetti-fall rounded-[2px]"
          style={{
            left: `${s.left}%`,
            width: s.size,
            height: s.size * 0.5,
            background: s.color,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

export function useConfetti() {
  const [firing, setFiring] = useState(false);
  const fire = useCallback(() => {
    setFiring(true);
    window.setTimeout(() => setFiring(false), 3600);
  }, []);
  return { firing, fire };
}

/* ------------------------------------------------------------ focus picker */

/**
 * POS-style category picker: search a category such as "writing" or "grammar",
 * see its sub-options, and stack selections that toggle on and off.
 */
export function FocusPicker({
  subject,
  selected,
  onToggle,
  inherited = [],
  appliesToLabel,
}: {
  subject: SubjectKey;
  selected: string[];
  onToggle: (topicId: string) => void;
  /** Topic ids coming from class defaults, shown as inherited. */
  inherited?: string[];
  appliesToLabel?: string;
}) {
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const results = searchCategories(subject, query);

  const toggleOpen = (category: TopicCategory) =>
    setOpenId((current) => (current === category.id ? null : category.id));

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder='Search a category, e.g. "writing" or "grammar"'
          className="pl-9"
          aria-label="Search topic categories"
        />
      </div>

      {(selected.length > 0 || inherited.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {inherited
            .filter((id) => !selected.includes(id))
            .map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground"
              >
                {topicLabel(id)}
                <span className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                  class
                </span>
              </span>
            ))}
          {selected.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onToggle(id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground transition-transform duration-150 ease-out-quart active:scale-95"
            >
              {topicLabel(id)}
              <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}

      {appliesToLabel && (
        <p className="text-xs font-medium text-muted-foreground">Applies to: {appliesToLabel}</p>
      )}

      <ScrollArea className="h-64 rounded-2xl border border-border bg-card">
        <div className="divide-y divide-border">
          {results.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">
              No category matches that. Try a broader word such as "reading".
            </p>
          )}
          {results.map((category) => {
            const open = openId === category.id || query.trim().length > 0;
            const chosen = category.topics.filter((t) => selected.includes(t.id)).length;
            return (
              <div key={category.id}>
                <button
                  type="button"
                  onClick={() => toggleOpen(category)}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors duration-150 ease-out-quart hover:md:bg-secondary/60"
                >
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out-quart',
                      open && 'rotate-180',
                    )}
                  />
                  <span className="font-semibold">{category.label}</span>
                  {chosen > 0 && (
                    <Badge className="ml-auto rounded-full">{chosen} selected</Badge>
                  )}
                </button>
                {open && (
                  <div className="flex flex-wrap gap-2 px-4 pb-3.5 pl-10">
                    {category.topics.map((topic) => {
                      const isSelected = selected.includes(topic.id);
                      const isInherited = inherited.includes(topic.id);
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => onToggle(topic.id)}
                          className={cn(
                            'rounded-full border px-3 py-1.5 text-sm font-medium transition-all duration-150 ease-out-quart active:scale-95',
                            isSelected
                              ? 'border-primary bg-primary text-primary-foreground'
                              : isInherited
                                ? 'border-border bg-secondary text-secondary-foreground'
                                : 'border-border bg-background text-foreground hover:md:border-primary/50',
                          )}
                        >
                          {topic.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}

export function TopicPicker({
  subject,
  value,
  onChange,
}: {
  subject: SubjectKey;
  value: string;
  onChange: (topicId: string) => void;
}) {
  const categories = CURRICULUM.filter((c) => c.subject === subject);
  return (
    <div className="flex flex-wrap gap-2">
      {categories.flatMap((category) =>
        category.topics.map((topic) => (
          <button
            key={topic.id}
            type="button"
            onClick={() => onChange(topic.id)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-sm font-medium transition-all duration-150 ease-out-quart active:scale-95',
              value === topic.id
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card hover:md:border-primary/50',
            )}
          >
            {topic.label}
          </button>
        )),
      )}
    </div>
  );
}

/* ------------------------------------------------------------ journey path */

/** Journey-style progress: one node per topic, drawn along a winding path. */
export function JourneyPath({
  records,
  onPick,
}: {
  records: MasteryRow[];
  onPick?: (record: MasteryRow) => void;
}) {
  if (!records.length) return null;
  return (
    <ol className="relative space-y-3 pl-8">
      <span
        className="absolute bottom-4 left-3.5 top-4 w-1 rounded-full bg-secondary"
        aria-hidden
      />
      {records.map((record, index) => {
        const mastered = record.status === 'mastered';
        const meta = SUBJECTS[(record.subject as SubjectKey) ?? 'english'] ?? SUBJECTS.english;
        const attempts = record.attempt_count ?? 0;
        const correct = record.correct_count ?? 0;
        const pct = attempts ? Math.round((correct / attempts) * 100) : 0;
        return (
          <li key={record.id ?? index} className="relative">
            <span
              className={cn(
                'absolute -left-8 top-4 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background text-xs font-bold text-white',
                mastered ? 'bg-mastered' : 'bg-improving',
              )}
              aria-hidden
            >
              {mastered ? <Check className="h-4 w-4" /> : index + 1}
            </span>
            <button
              type="button"
              onClick={() => onPick?.(record)}
              disabled={!onPick}
              className={cn(
                'w-full rounded-2xl border bg-card p-4 text-left transition-transform duration-200 ease-out-quart',
                meta.border,
                onPick && 'hover:md:-translate-y-0.5',
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{topicLabel(record.topic ?? '')}</span>
                <MasteryPill status={record.status} />
                {record.mastered_via_self_practice && (
                  <Badge variant="secondary" className="rounded-full text-[11px]">
                    Mastered through self-practice
                  </Badge>
                )}
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Progress value={pct} className="h-2.5" />
                <span className="tabular shrink-0 text-xs font-semibold text-muted-foreground">
                  {correct}/{attempts} own tries
                </span>
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function RoleCard({
  to,
  title,
  body,
  icon,
  tone,
}: {
  to: string;
  title: string;
  body: string;
  icon: 'teacher' | 'student' | 'parent';
  tone: string;
}) {
  const Icon = icon === 'teacher' ? GraduationCap : icon === 'student' ? Sparkles : Home;
  return (
    <Link
      to={to}
      className="group flex flex-col gap-3 rounded-3xl border-2 border-border bg-card p-6 transition-all duration-300 ease-out-quart hover:md:-translate-y-1 hover:md:border-primary/40"
    >
      <span
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-2xl text-white',
          tone,
        )}
      >
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      <p className="text-sm text-muted-foreground">{body}</p>
      <span className="mt-auto text-sm font-bold text-primary">Open console →</span>
    </Link>
  );
}