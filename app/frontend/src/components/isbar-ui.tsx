/**
 * Zaki Isbar interface primitives.
 *
 * The tone here is deliberately different from the kids' app: no mascot, no
 * celebration language, no "still improving" framing, no parent notifications.
 * This is built for a busy adult with limited time.
 */
import { Link, useLocation } from 'react-router-dom';
import { Loader2, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { client } from '@/lib/zaki';
import { TutorMarkdown } from '@/components/zaki-ui';
import {
  HINT_LADDER,
  IsbarLanguage,
  IsbarQuestion,
  MASTERY_LABELS,
  masteryLabel,
} from '@/lib/isbar';

export const ISBAR_TABS = [
  { to: '/isbar', label: 'Learn' },
  { to: '/isbar/progress', label: 'Progress' },
];

export function IsbarWordmark() {
  return (
    <Link to="/isbar" className="flex items-baseline gap-2">
      <span className="font-display text-xl font-bold tracking-tight text-foreground">Isbar</span>
      <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        Self-guided
      </span>
    </Link>
  );
}

export function IsbarShell({
  children,
  showTabs = true,
}: {
  children: React.ReactNode;
  showTabs?: boolean;
}) {
  const location = useLocation();
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3 sm:px-6">
          <IsbarWordmark />
          {showTabs && (
            <nav className="ml-4 flex items-center gap-1">
              {ISBAR_TABS.map((tab) => {
                const active = location.pathname === tab.to;
                return (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors duration-150',
                      active
                        ? 'bg-foreground text-background'
                        : 'text-muted-foreground hover:md:text-foreground',
                    )}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>
          )}
          <Link
            to="/"
            aria-label="Account"
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
          >
            <UserRound className="h-4.5 w-4.5" />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

/** Isbar signs an adult up on their own. No invite code, no teacher, no parent. */
export function IsbarSignIn() {
  return (
    <Card className="mx-auto max-w-lg rounded-2xl border">
      <CardContent className="space-y-5 p-7">
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold">Learn on your own terms</h1>
          <p className="text-sm text-muted-foreground">
            Isbar is for adults learning independently. You set a goal, we place you, and you work
            through a path built around what you actually know. No teacher, no parent, no invite
            code.
          </p>
        </div>
        <div className="space-y-2">
          <Button asChild size="lg" className="w-full">
            <Link to="/isbar/signup">Create your account</Link>
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="w-full !bg-transparent !hover:bg-transparent"
            onClick={() => client.auth.toLogin()}
          >
            I already have an account
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Signing up creates a self-learner account. Children&apos;s accounts are still created only
          by a teacher or parent.
        </p>
      </CardContent>
    </Card>
  );
}

export function IsbarBusy({ label }: { label: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
    </p>
  );
}

export function IsbarStat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card className="rounded-2xl border">
      <CardContent className="space-y-1 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="font-display text-2xl font-bold">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

const STATUS_TONE: Record<string, string> = {
  mastered_independent: 'border-mastered/50 bg-mastered/10 text-foreground',
  mastered_guided: 'border-primary/40 bg-primary/10 text-foreground',
  in_progress: 'border-border bg-secondary text-foreground',
  needs_review: 'border-improving/50 bg-improving/10 text-foreground',
  needs_support: 'border-destructive/40 bg-destructive/10 text-foreground',
  locked: 'border-border bg-transparent text-muted-foreground',
};

export function MasteryTag({ status }: { status?: string }) {
  const key = status && MASTERY_LABELS[status] ? status : 'in_progress';
  return (
    <Badge variant="outline" className={cn('rounded-md border font-semibold', STATUS_TONE[key])}>
      {masteryLabel(key)}
    </Badge>
  );
}

export function TutorPanel({
  text,
  language,
  busy,
}: {
  text: string;
  language: IsbarLanguage;
  busy?: boolean;
}) {
  if (busy && !text) {
    return (
      <Card className="rounded-2xl border">
        <CardContent className="p-5">
          <IsbarBusy label="Working on it" />
        </CardContent>
      </Card>
    );
  }
  if (!text) return null;
  return (
    <Card className="rounded-2xl border">
      <CardContent className="p-5">
        <div dir={language.rtl ? 'rtl' : 'ltr'}>
          <TutorMarkdown text={text} rtl={language.rtl} />
        </div>
        {busy && (
          <div className="mt-3">
            <IsbarBusy label="Working on it" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** One practice, mastery or review item. Mastery mode hides every crutch. */
export function QuestionCard({
  question,
  given,
  onGiven,
  onSubmit,
  disabled,
  strict,
  hints,
  onHint,
  hintDisabled,
  onReveal,
  revealDisabled,
  submitLabel = 'Check answer',
}: {
  question: IsbarQuestion;
  given: string;
  onGiven: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  /** Mastery-checking mode: no hints, no reveal, no scaffolding. */
  strict?: boolean;
  hints: string[];
  onHint?: () => void;
  hintDisabled?: boolean;
  onReveal?: () => void;
  revealDisabled?: boolean;
  submitLabel?: string;
}) {
  return (
    <Card className="rounded-2xl border-2">
      <CardContent className="space-y-4 p-5">
        <p className="text-base font-semibold leading-relaxed">{question.prompt}</p>

        {question.choices ? (
          <div className="grid gap-2">
            {question.choices.map((choice) => {
              const selected = given === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={disabled}
                  onClick={() => onGiven(choice)}
                  className={cn(
                    'rounded-xl border-2 px-4 py-3 text-left text-sm font-medium transition-colors duration-150',
                    selected
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border bg-card text-foreground hover:md:border-foreground/40',
                    disabled && 'opacity-70',
                  )}
                >
                  {choice}
                </button>
              );
            })}
          </div>
        ) : (
          <Textarea
            value={given}
            onChange={(event) => onGiven(event.target.value)}
            disabled={disabled}
            rows={3}
            placeholder="Type your answer"
          />
        )}

        {hints.length > 0 && (
          <div className="space-y-2 rounded-xl bg-secondary/60 p-3">
            {hints.map((hint, index) => (
              <div key={index} className="text-sm">
                <span className="font-semibold">
                  {HINT_LADDER[index] ?? 'Full explanation'}:{' '}
                </span>
                <span className="text-muted-foreground">{hint}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button onClick={onSubmit} disabled={disabled || !given.trim()}>
            {submitLabel}
          </Button>
          {!strict && onHint && (
            <Button
              variant="outline"
              className="!bg-transparent hover:!bg-transparent"
              onClick={onHint}
              disabled={disabled || hintDisabled}
            >
              I&apos;m stuck — hint
            </Button>
          )}
          {!strict && onReveal && (
            <Button
              variant="ghost"
              onClick={onReveal}
              disabled={disabled || revealDisabled}
              className="text-muted-foreground"
            >
              Show the full explanation
            </Button>
          )}
        </div>

        {strict && (
          <p className="text-xs text-muted-foreground">
            This is a mastery check. Hints and explanations are off, so passing it means you can do
            this without help.
          </p>
        )}
      </CardContent>
    </Card>
  );
}