/**
 * Isbar home: goal setup, the adaptive placement check, and the single
 * "Continue Learning" entry point.
 *
 * The learner never has to decide what to do next. Reviews that are due come
 * first, then the next skill on the path.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, CheckCircle2, Circle, Clock, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { SUBJECTS, SUBJECT_ORDER, SubjectKey, errorText as baseErrorText } from '@/lib/zaki';
import { useAuth } from '@/components/zaki-ui';
import {
  IsbarBusy,
  IsbarShell,
  IsbarSignIn,
  MasteryTag,
  QuestionCard,
} from '@/components/isbar-ui';
import {
  ISBAR_FALLBACK_CONFIG,
  IsbarConfig,
  IsbarGoalRow,
  IsbarLearnerRow,
  IsbarSkillRow,
  PLACEMENT_MIN,
  PlacementAnswer,
  PlacementProbe,
  SESSION_CHOICES,
  absenceLevel,
  completionPct,
  draftPath,
  draftPlacementLadder,
  dueReviews,
  ensureLearner,
  findAccountProfile,
  goalKeyOf,
  isMastered,
  languageOf,
  levelGroups,
  levelOf,
  loadCurriculumPath,
  loadGoals,
  loadIsbarConfig,
  loadSkills,
  logIsbarEvent,
  markAnswer,
  nextProbeIndex,
  nextSkill,
  pathFromCurriculum,
  placementDone,
  returnCheckSkills,
  saveCurriculumDraft,
  saveLearnerPath,
  summarisePlacement,
  today,
  updateGoal,
  updateLearner,
} from '@/lib/isbar';
import { client } from '@/lib/zaki';

/**
 * Isbar speaks to an adult learning alone, so failures are phrased for them and
 * never mention classes, students or rebuilding homework versions.
 */
const errorText = (error: unknown) => baseErrorText(error, 'learner');

type Stage = 'loading' | 'goal' | 'placement' | 'building' | 'home';

export default function Isbar() {
  const { state, user } = useAuth();
  const navigate = useNavigate();

  const [config, setConfig] = useState<IsbarConfig>(ISBAR_FALLBACK_CONFIG);
  const [learner, setLearner] = useState<IsbarLearnerRow | null>(null);
  const [goal, setGoal] = useState<IsbarGoalRow | null>(null);
  const [skills, setSkills] = useState<IsbarSkillRow[]>([]);
  const [stage, setStage] = useState<Stage>('loading');
  const [error, setError] = useState('');

  /* goal form */
  const [subject, setSubject] = useState<SubjectKey>('math');
  const [goalText, setGoalText] = useState('');
  const [topicText, setTopicText] = useState('');
  const [saving, setSaving] = useState(false);

  /* placement */
  const [ladder, setLadder] = useState<PlacementProbe[]>([]);
  const [answers, setAnswers] = useState<PlacementAnswer[]>([]);
  const [probeIndex, setProbeIndex] = useState(-1);
  const [given, setGiven] = useState('');
  const [checking, setChecking] = useState(false);
  const [buildNote, setBuildNote] = useState('');

  const language = useMemo(() => languageOf(config, learner?.language), [config, learner?.language]);
  const sessionPref = learner?.session_pref ?? 15;

  const load = useCallback(async () => {
    // Isbar accounts are self-serve, so someone arriving without one is sent to
    // sign themselves up rather than quietly getting a half-built account.
    const profile = await findAccountProfile(user?.email);
    if (!profile) {
      navigate('/isbar/signup', { replace: true });
      return;
    }
    const [cfg, learnerRow, goals] = await Promise.all([
      loadIsbarConfig(),
      ensureLearner({ id: user?.id, name: user?.name, email: user?.email }),
      loadGoals(),
    ]);
    setConfig(cfg);
    setLearner(learnerRow);
    const active = goals.find((row) => row.status === 'active') ?? goals[0] ?? null;
    setGoal(active);
    if (!active) {
      setStage('goal');
      return;
    }
    const rows = await loadSkills(active.id);
    setSkills(rows);
    setStage(rows.length ? 'home' : 'goal');
  }, [navigate, user?.email, user?.id, user?.name]);

  useEffect(() => {
    if (state !== 'authenticated') return;
    load().catch((err) => {
      setError(errorText(err));
      setStage('goal');
    });
  }, [state, load]);

  /* ------------------------------------------------------------ goal setup */

  const startPlacement = async () => {
    if (!goalText.trim()) {
      toast.error('Write what you want to learn, in your own words.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const created = await client.entities.isbar_goals.create({
        data: {
          learner_id: learner?.id ?? 0,
          subject,
          topic_id: topicText.trim(),
          goal_text: goalText.trim(),
          status: 'placing',
          current_level: 1,
          path_status: 'draft',
          created_day: today(),
        },
      });
      const row = created?.data as IsbarGoalRow;
      setGoal(row);
      if (learner && !learner.first_goal_day) {
        await updateLearner(learner.id, { first_goal_day: today() });
        setLearner({ ...learner, first_goal_day: today() });
      }
      await logIsbarEvent({
        learner_id: learner?.id,
        goal_id: row.id,
        kind: 'goal',
        outcome: 'ok',
        detail: `Goal set: ${goalText.trim()}`,
      });

      const probes = await draftPlacementLadder({
        goalText: goalText.trim(),
        subject,
        language,
      });
      setLadder(probes);
      setAnswers([]);
      setProbeIndex(0);
      setGiven('');
      setStage('placement');
    } catch (err) {
      setError(errorText(err));
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  /* -------------------------------------------------------------- placement */

  const buildPath = useCallback(
    async (collected: PlacementAnswer[]) => {
      if (!goal) return;
      setStage('building');
      setBuildNote('Working out where to start you');
      try {
        const outcome = summarisePlacement(collected);
        const goalKey = goalKeyOf(goal.subject ?? subject, goal.goal_text ?? goalText);
        const curriculum = await loadCurriculumPath(goalKey);
        const live = curriculum.filter((row) => row.status === 'live');

        setBuildNote('Laying out your path');
        let steps = live.length >= 4 ? pathFromCurriculum(live) : [];
        if (!steps.length) {
          steps = await draftPath({
            goalText: goal.goal_text ?? goalText,
            subject: (goal.subject as SubjectKey) ?? subject,
            language,
            placement: outcome,
          });
          if (!curriculum.length) {
            await saveCurriculumDraft({
              goalKey,
              subject: goal.subject ?? subject,
              steps,
            });
          }
        }

        const created = await saveLearnerPath(goal.id, steps);
        await updateGoal(goal.id, {
          status: 'active',
          current_level: 1,
          start_skill: outcome.startSkill,
          known_skills: JSON.stringify(outcome.known),
          weak_skills: JSON.stringify(outcome.weak),
          gap_skills: JSON.stringify(outcome.gaps),
          path_status: live.length >= 4 ? 'live' : 'draft',
        });
        await logIsbarEvent({
          learner_id: learner?.id,
          goal_id: goal.id,
          kind: 'placement',
          outcome: 'ok',
          detail: outcome.summary,
        });

        setGoal({ ...goal, status: 'active', start_skill: outcome.startSkill, current_level: 1 });
        setSkills(created);
        setStage('home');
        toast.success(outcome.summary);
      } catch (err) {
        setError(errorText(err));
        toast.error(errorText(err));
        setStage('placement');
      }
    },
    [goal, goalText, language, learner?.id, subject],
  );

  const recordProbe = async (result: PlacementAnswer['result']) => {
    const probe = ladder[probeIndex];
    if (!probe) return;
    const collected = [
      ...answers,
      { skill: probe.skill ?? probe.prompt.slice(0, 40), step: probe.step, result },
    ];
    setAnswers(collected);
    setGiven('');
    if (placementDone(collected, ladder.length)) {
      await buildPath(collected);
      return;
    }
    const next = nextProbeIndex(collected, ladder.length);
    if (next < 0) {
      await buildPath(collected);
      return;
    }
    setProbeIndex(next);
  };

  const submitProbe = async () => {
    const probe = ladder[probeIndex];
    if (!probe) return;
    setChecking(true);
    try {
      const verdict = await markAnswer({
        question: probe,
        given,
        skill: { id: 0, title: probe.skill ?? 'placement item' },
        language,
      });
      await recordProbe(verdict.correct ? 'correct' : 'wrong');
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setChecking(false);
    }
  };

  /* ------------------------------------------------------------------ home */

  const reviews = useMemo(() => dueReviews(skills), [skills]);
  const upNext = useMemo(() => nextSkill(skills), [skills]);
  const groups = useMemo(() => levelGroups(skills), [skills]);
  const absence = useMemo(() => absenceLevel(learner, config, learner?.last_active_day), [
    config,
    learner,
  ]);
  const returnSkills = useMemo(() => returnCheckSkills(skills, absence), [skills, absence]);

  const chooseMinutes = async (minutes: number) => {
    if (!learner) return;
    setLearner({ ...learner, session_pref: minutes });
    try {
      await updateLearner(learner.id, { session_pref: minutes });
    } catch {
      /* the choice still applies to this session */
    }
  };

  const go = (mode: 'learn' | 'review' | 'return', skillId?: number) => {
    const params = new URLSearchParams({ mode, minutes: String(sessionPref) });
    if (skillId) params.set('skill', String(skillId));
    if (goal) params.set('goal', String(goal.id));
    navigate(`/isbar/session?${params.toString()}`);
  };

  if (state === 'loading' || stage === 'loading') {
    return (
      <IsbarShell showTabs={false}>
        <IsbarBusy label="Opening Isbar" />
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

  if (stage === 'goal') {
    return (
      <IsbarShell showTabs={false}>
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold">What do you want to learn?</h1>
            <p className="text-sm text-muted-foreground">
              Write it however you think about it. A short placement check comes next, so you start
              at the right place instead of the beginning.
            </p>
          </div>
          <Card className="rounded-2xl border">
            <CardContent className="space-y-4 p-5">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Subject</label>
                <Select value={subject} onValueChange={(value) => setSubject(value as SubjectKey)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUBJECT_ORDER.map((key) => (
                      <SelectItem key={key} value={key}>
                        {SUBJECTS[key].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Your goal</label>
                <Textarea
                  value={goalText}
                  onChange={(event) => setGoalText(event.target.value)}
                  rows={3}
                  placeholder="For example: learn fractions, or improve my reading comprehension"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">
                  Specific topic <span className="text-muted-foreground">(optional)</span>
                </label>
                <Input
                  value={topicText}
                  onChange={(event) => setTopicText(event.target.value)}
                  placeholder="Leave empty if you are not sure"
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button size="lg" onClick={startPlacement} disabled={saving}>
                {saving ? 'Preparing your placement check' : 'Start placement check'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </IsbarShell>
    );
  }

  if (stage === 'placement') {
    const probe = ladder[probeIndex];
    return (
      <IsbarShell showTabs={false}>
        <div className="space-y-5">
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold">Placement check</h1>
            <p className="text-sm text-muted-foreground">
              {answers.length < PLACEMENT_MIN
                ? 'A few short questions. This stops as soon as it knows enough.'
                : `${answers.length} answered. This stops as soon as it knows enough.`}
            </p>
          </div>
          {probe ? (
            <>
              <QuestionCard
                question={probe}
                given={given}
                onGiven={setGiven}
                onSubmit={submitProbe}
                disabled={checking}
                strict
                hints={[]}
                submitLabel={checking ? 'Checking' : 'Submit'}
              />
              <Button
                variant="outline"
                className="!bg-transparent hover:!bg-transparent"
                onClick={() => recordProbe('known')}
                disabled={checking}
              >
                I already know this
              </Button>
            </>
          ) : (
            <IsbarBusy label="Preparing the next question" />
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
      </IsbarShell>
    );
  }

  if (stage === 'building') {
    return (
      <IsbarShell showTabs={false}>
        <div className="space-y-3">
          <h1 className="font-display text-xl font-bold">Setting up your path</h1>
          <IsbarBusy label={buildNote || 'Working on it'} />
        </div>
      </IsbarShell>
    );
  }

  const level = levelOf(skills);
  const percent = completionPct(skills);

  return (
    <IsbarShell>
      <div className="space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Level {level} · {percent}% of your path
          </p>
          <h1 className="font-display text-2xl font-bold">{goal?.goal_text ?? 'Your goal'}</h1>
        </div>

        {absence !== 'none' && returnSkills.length > 0 && (
          <Card className="rounded-2xl border-2 border-improving/50 bg-improving/5">
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4.5 w-4.5" />
                <h2 className="font-display text-base font-bold">You have been away a while</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Nothing restarts. Answer {returnSkills.length === 1 ? 'one question' : 'a few short questions'}{' '}
                on what you learned recently, and anything that slipped gets a quick repair before you
                continue.
              </p>
              <Button onClick={() => go('return')}>Run the retention check</Button>
            </CardContent>
          </Card>
        )}

        <Card className="rounded-2xl border-2">
          <CardContent className="space-y-4 p-5">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold">
                {reviews.length ? 'Review first' : 'Next'}
              </h2>
              <p className="text-sm text-muted-foreground">
                {reviews.length
                  ? `${reviews[0].title} — a scheduled recheck, about 5 minutes`
                  : upNext
                    ? `${upNext.title} — about ${upNext.minutes_estimate ?? 10} minutes`
                    : 'You have finished every skill on this path.'}
              </p>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> How much time do you have?
              </p>
              <div className="flex flex-wrap gap-2">
                {SESSION_CHOICES.map((choice) => (
                  <button
                    key={choice.minutes}
                    type="button"
                    onClick={() => chooseMinutes(choice.minutes)}
                    className={cn(
                      'rounded-lg border-2 px-3 py-1.5 text-sm font-semibold transition-colors duration-150',
                      sessionPref === choice.minutes
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-border bg-card text-foreground hover:md:border-foreground/40',
                    )}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                A shorter session means fewer questions, never an easier standard.
              </p>
            </div>

            {reviews.length ? (
              <Button size="lg" onClick={() => go('review', reviews[0].id)}>
                Continue Learning <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : upNext ? (
              <Button size="lg" onClick={() => go('learn', upNext.id)}>
                Continue Learning <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <Button size="lg" variant="outline" className="!bg-transparent hover:!bg-transparent" onClick={() => setStage('goal')}>
                Set a new goal
              </Button>
            )}
          </CardContent>
        </Card>

        {reviews.length > 1 && (
          <p className="text-sm text-muted-foreground">
            {reviews.length} rechecks are due. They are handled one at a time, newest schedule first.
          </p>
        )}

        <div className="space-y-3">
          <h2 className="font-display text-base font-bold">Your path</h2>
          {groups.map((group) => (
            <Card
              key={group.level}
              className={cn('rounded-2xl border', group.complete && 'border-mastered/50 bg-mastered/5')}
            >
              <CardContent className="space-y-3 p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-display text-sm font-bold">Level {group.level}</p>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {group.complete ? 'Level complete' : `${group.done} of ${group.skills.length} done`}
                  </p>
                </div>
                <ul className="space-y-2">
                  {group.skills.map((skill) => (
                    <li key={skill.id} className="flex items-center gap-2.5">
                      {isMastered(skill.status) ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-mastered" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <span
                        className={cn(
                          'text-sm',
                          skill.status === 'locked' ? 'text-muted-foreground' : 'font-medium',
                        )}
                      >
                        {skill.title}
                      </span>
                      {skill.status && skill.status !== 'locked' && (
                        <span className="ml-auto">
                          <MasteryTag status={skill.status} />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </IsbarShell>
  );
}