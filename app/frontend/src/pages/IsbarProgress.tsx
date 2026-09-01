/**
 * One simple progress screen. Deliberately not an analytics dashboard: goal,
 * level, mastery counts, reviews due, recent activity, completion and time in
 * program. Nothing else in V1.
 */
import { useEffect, useMemo, useState } from 'react';
import { errorText as baseErrorText } from '@/lib/zaki';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/components/zaki-ui';
import { IsbarBusy, IsbarShell, IsbarSignIn, IsbarStat, MasteryTag } from '@/components/isbar-ui';
import {
  IsbarEventRow,
  IsbarGoalRow,
  IsbarLearnerRow,
  IsbarSkillRow,
  completionPct,
  dueReviews,
  ensureLearner,
  levelOf,
  loadEvents,
  loadGoals,
  loadSkills,
  timeInProgram,
} from '@/lib/isbar';

/** Adult-facing wording for failures on this screen. */
const errorText = (error: unknown) => baseErrorText(error, 'learner');

export default function IsbarProgress() {
  const { state, user } = useAuth();
  const [learner, setLearner] = useState<IsbarLearnerRow | null>(null);
  const [goal, setGoal] = useState<IsbarGoalRow | null>(null);
  const [skills, setSkills] = useState<IsbarSkillRow[]>([]);
  const [events, setEvents] = useState<IsbarEventRow[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (state !== 'authenticated') return;
    (async () => {
      try {
        const [learnerRow, goals, activity] = await Promise.all([
          ensureLearner({ id: user?.id, name: user?.name, email: user?.email }),
          loadGoals(),
          loadEvents(20),
        ]);
        setLearner(learnerRow);
        setEvents(activity);
        const active = goals.find((row) => row.status === 'active') ?? goals[0] ?? null;
        setGoal(active);
        if (active) setSkills(await loadSkills(active.id));
      } catch (err) {
        setError(errorText(err));
      } finally {
        setReady(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const counts = useMemo(() => {
    const independent = skills.filter((row) => row.status === 'mastered_independent').length;
    const guided = skills.filter((row) => row.status === 'mastered_guided').length;
    const inProgress = skills.filter(
      (row) => row.status === 'in_progress' || row.status === 'needs_review',
    ).length;
    const support = skills.filter((row) => row.status === 'needs_support').length;
    return { independent, guided, inProgress, support };
  }, [skills]);

  const reviews = useMemo(() => dueReviews(skills), [skills]);
  const percent = completionPct(skills);

  if (state === 'loading' || (state === 'authenticated' && !ready)) {
    return (
      <IsbarShell>
        <IsbarBusy label="Loading your progress" />
      </IsbarShell>
    );
  }
  if (state === 'anonymous') {
    return (
      <IsbarShell showTabs={false}>
        <IsbarSignIn />
      </IsbarShell>
    );
  }

  return (
    <IsbarShell>
      <div className="space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            {timeInProgram(learner?.first_goal_day ?? learner?.trial_start_day)}
          </p>
          <h1 className="font-display text-2xl font-bold">{goal?.goal_text ?? 'No goal yet'}</h1>
          {goal?.start_skill && (
            <p className="text-sm text-muted-foreground">Started at: {goal.start_skill}</p>
          )}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Card className="rounded-2xl border">
          <CardContent className="space-y-3 p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Level {levelOf(skills)}</p>
                <p className="text-xs text-muted-foreground">Course completion</p>
              </div>
              <p className="font-display text-2xl font-bold">{percent}%</p>
            </div>
            <Progress value={percent} />
          </CardContent>
        </Card>

        <div className="grid gap-3 sm:grid-cols-2">
          <IsbarStat
            label="Mastered Independently"
            value={String(counts.independent)}
            hint="Fresh question, no hints, no reveal"
          />
          <IsbarStat
            label="Mastered With Guidance"
            value={String(counts.guided)}
            hint="Right answer, but with help"
          />
          <IsbarStat label="In Progress" value={String(counts.inProgress)} />
          <IsbarStat
            label="Reviews due"
            value={String(reviews.length)}
            hint={reviews.length ? reviews[0].title : 'Nothing scheduled today'}
          />
        </div>

        {counts.support > 0 && (
          <Card className="rounded-2xl border-2 border-destructive/40 bg-destructive/5">
            <CardContent className="space-y-2 p-5">
              <h2 className="font-display text-base font-bold">Needs Support</h2>
              <p className="text-sm text-muted-foreground">
                {counts.support} skill{counts.support === 1 ? '' : 's'} did not land, even after
                different explanations. They are not counted as mastered, and a verified teacher is
                reviewing how they are taught.
              </p>
              <ul className="space-y-2">
                {skills
                  .filter((row) => row.status === 'needs_support')
                  .map((row) => (
                    <li key={row.id} className="flex items-center gap-2 text-sm">
                      <span className="font-medium">{row.title}</span>
                      <span className="ml-auto">
                        <MasteryTag status={row.status} />
                      </span>
                    </li>
                  ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card className="rounded-2xl border">
          <CardContent className="space-y-3 p-5">
            <h2 className="font-display text-base font-bold">Recent activity</h2>
            {events.length ? (
              <ul className="space-y-2">
                {events.slice(0, 10).map((event) => (
                  <li key={event.id} className="flex flex-wrap items-baseline gap-2 text-sm">
                    <span className="font-medium">{event.detail || event.kind}</span>
                    <span className="text-xs text-muted-foreground">
                      {event.day}
                      {event.outcome ? ` · ${event.outcome}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing recorded yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </IsbarShell>
  );
}