/**
 * One Isbar working session.
 *
 * Three modes share this screen:
 *   learn  — teach the skill, practise, then a strict independent mastery check
 *   review — a scheduled spaced recheck in a brand new context
 *   return — a short retention check after time away
 *
 * The mastery bar is identical in every mode and at every session length. If a
 * skill genuinely is not landing, it becomes Needs Support rather than a false
 * Mastered.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { SubjectKey, errorText as baseErrorText } from '@/lib/zaki';
import { useAuth } from '@/components/zaki-ui';
import {
  IsbarBusy,
  IsbarShell,
  IsbarSignIn,
  MasteryTag,
  QuestionCard,
  TutorPanel,
} from '@/components/isbar-ui';
import {
  HINT_MAX,
  ISBAR_FALLBACK_CONFIG,
  IsbarConfig,
  IsbarGoalRow,
  IsbarLearnerRow,
  IsbarQuestion,
  IsbarSkillRow,
  TEACH_CONTROLS,
  TeachMode,
  absenceLevel,
  ensureLearner,
  escalationFor,
  flagWeakExplanation,
  fullExplanation,
  generateQuestion,
  hintFor,
  languageOf,
  loadCurriculumPath,
  loadGoals,
  loadIsbarConfig,
  loadSkills,
  logIsbarEvent,
  markAnswer,
  masteryStatusFor,
  orderedSkills,
  parseSeen,
  practiceBudget,
  prerequisiteOf,
  rememberPrompt,
  returnCheckSkills,
  reviewDayFor,
  sessionLabel,
  teachTurn,
  today,
  updateLearner,
  updateSkill,
  goalKeyOf,
} from '@/lib/isbar';

/** Adult-facing wording: no class, student or homework-version language. */
const errorText = (error: unknown) => baseErrorText(error, 'learner');

type Phase = 'loading' | 'teach' | 'practice' | 'mastery' | 'review' | 'repair' | 'done';

interface Verdict {
  correct: boolean;
  feedback: string;
}

export default function IsbarSession() {
  const { state, user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const mode = (params.get('mode') ?? 'learn') as 'learn' | 'review' | 'return';
  const minutes = Number(params.get('minutes') ?? 15) || 0;

  const [config, setConfig] = useState<IsbarConfig>(ISBAR_FALLBACK_CONFIG);
  const [learner, setLearner] = useState<IsbarLearnerRow | null>(null);
  const [goal, setGoal] = useState<IsbarGoalRow | null>(null);
  const [skills, setSkills] = useState<IsbarSkillRow[]>([]);
  const [skill, setSkill] = useState<IsbarSkillRow | null>(null);
  const [teacherNote, setTeacherNote] = useState('');

  const [phase, setPhase] = useState<Phase>('loading');
  const [lesson, setLesson] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const [question, setQuestion] = useState<IsbarQuestion | null>(null);
  const [given, setGiven] = useState('');
  const [hints, setHints] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [practiceDone, setPracticeDone] = useState(0);
  const [lastCause, setLastCause] = useState('');
  const [helpUsed, setHelpUsed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [outcomeNote, setOutcomeNote] = useState('');
  const [finalStatus, setFinalStatus] = useState<string>('');
  const [returnQueue, setReturnQueue] = useState<IsbarSkillRow[]>([]);
  const [returnResults, setReturnResults] = useState<string[]>([]);

  const started = useRef(false);
  const language = useMemo(() => languageOf(config, learner?.language), [config, learner?.language]);
  const budget = practiceBudget(minutes);

  /* ------------------------------------------------------------------ setup */

  const loadNote = useCallback(async (goalRow: IsbarGoalRow, target: IsbarSkillRow) => {
    try {
      const rows = await loadCurriculumPath(
        goalKeyOf(goalRow.subject ?? 'general', goalRow.goal_text ?? ''),
      );
      const match = rows.find(
        (row) => (row.concept ?? '') === (target.concept ?? '') || row.title === target.title,
      );
      return match?.teacher_note ?? '';
    } catch {
      return '';
    }
  }, []);

  useEffect(() => {
    if (state !== 'authenticated' || started.current) return;
    started.current = true;
    (async () => {
      try {
        const [cfg, learnerRow, goals] = await Promise.all([
          loadIsbarConfig(),
          ensureLearner({ id: user?.id, name: user?.name, email: user?.email }),
          loadGoals(),
        ]);
        setConfig(cfg);
        setLearner(learnerRow);
        const goalId = Number(params.get('goal') ?? 0);
        const goalRow =
          goals.find((row) => row.id === goalId) ??
          goals.find((row) => row.status === 'active') ??
          goals[0] ??
          null;
        if (!goalRow) {
          navigate('/isbar');
          return;
        }
        setGoal(goalRow);
        const rows = orderedSkills(await loadSkills(goalRow.id));
        setSkills(rows);

        if (mode === 'return') {
          const level = absenceLevel(learnerRow, cfg, learnerRow?.last_active_day);
          const queue = returnCheckSkills(rows, level === 'none' ? 'light' : level);
          if (!queue.length) {
            navigate('/isbar');
            return;
          }
          setReturnQueue(queue);
          setSkill(queue[0]);
          setPhase('review');
          await beginQuestion(queue[0], 'return', goalRow, '');
          return;
        }

        const skillId = Number(params.get('skill') ?? 0);
        const target = rows.find((row) => row.id === skillId) ?? rows[0];
        if (!target) {
          navigate('/isbar');
          return;
        }
        setSkill(target);
        const note = await loadNote(goalRow, target);
        setTeacherNote(note);

        if (mode === 'review') {
          setPhase('review');
          await beginQuestion(target, 'review', goalRow, note);
          return;
        }

        setPhase('teach');
        await runTeach('explain', target, goalRow, note, []);
      } catch (err) {
        toast.error(errorText(err));
        setOutcomeNote(errorText(err));
        setPhase('done');
        logIsbarEvent({ kind: 'error', outcome: 'error', detail: errorText(err) }).catch(() => {});
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  /* --------------------------------------------------------------- teaching */

  const runTeach = async (
    teachMode: TeachMode,
    target: IsbarSkillRow,
    goalRow: IsbarGoalRow,
    note: string,
    priorHistory: string[],
  ) => {
    setBusy(true);
    try {
      const text = await teachTurn({
        skill: target,
        goalText: goalRow.goal_text ?? '',
        mode: teachMode,
        language,
        teacherNote: note,
        history: priorHistory,
      });
      setLesson(text);
      setHistory([...priorHistory, text]);
      if (target.status === 'locked') {
        await updateSkill(target.id, { status: 'in_progress' });
        setSkill({ ...target, status: 'in_progress' });
      }
      await logIsbarEvent({
        learner_id: learner?.id,
        goal_id: goalRow.id,
        skill_id: target.id,
        concept: target.concept,
        kind: 'teach',
        outcome: 'ok',
        detail: `${teachMode} · ${target.title}`,
        minutes,
      });
    } catch (err) {
      toast.error(errorText(err));
      await logIsbarEvent({ kind: 'error', outcome: 'error', detail: errorText(err) }).catch(
        () => {},
      );
    } finally {
      setBusy(false);
    }
  };

  const teachAgain = async (teachMode: TeachMode) => {
    if (!skill || !goal) return;
    if (teachMode === 'simpler' || teachMode === 'alternate') setHelpUsed(true);
    await runTeach(teachMode, skill, goal, teacherNote, history);
  };

  /* --------------------------------------------------------------- questions */

  const beginQuestion = async (
    target: IsbarSkillRow,
    purpose: 'practice' | 'mastery' | 'review' | 'return' | 'repair',
    goalRow: IsbarGoalRow,
    note: string,
    causeHint = '',
  ) => {
    setBusy(true);
    setQuestion(null);
    setGiven('');
    setHints([]);
    setVerdict(null);
    setRevealed(false);
    try {
      const next = await generateQuestion({
        skill: target,
        goalText: goalRow.goal_text ?? '',
        subject: (goalRow.subject as SubjectKey) ?? 'math',
        purpose,
        language,
        seen: parseSeen(target.seen_prompts),
        teacherNote: note,
        causeHint,
      });
      const seen = await rememberPrompt(target, next.prompt);
      setSkill({ ...target, seen_prompts: JSON.stringify(seen) });
      setQuestion(next);
    } catch (err) {
      toast.error(errorText(err));
      setOutcomeNote(errorText(err));
      await logIsbarEvent({ kind: 'error', outcome: 'error', detail: errorText(err) }).catch(
        () => {},
      );
    } finally {
      setBusy(false);
    }
  };

  const startPractice = async () => {
    if (!skill || !goal) return;
    setPhase('practice');
    setPracticeDone(0);
    await beginQuestion(skill, 'practice', goal, teacherNote);
  };

  const startMastery = async () => {
    if (!skill || !goal) return;
    setPhase('mastery');
    await beginQuestion(skill, 'mastery', goal, teacherNote);
  };

  const takeHint = async () => {
    if (!skill || !question) return;
    setHelpUsed(true);
    setBusy(true);
    try {
      const level = hints.length + 1;
      const text = await hintFor({ skill, question, level, language });
      setHints([...hints, text]);
      await updateSkill(skill.id, { hints_used: (skill.hints_used ?? 0) + 1 });
      setSkill({ ...skill, hints_used: (skill.hints_used ?? 0) + 1 });
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const reveal = async () => {
    if (!skill || !question) return;
    setHelpUsed(true);
    setRevealed(true);
    setBusy(true);
    try {
      const text = await fullExplanation({ skill, question, language });
      setHints([...hints, text]);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  /* ---------------------------------------------------------------- marking */

  const submit = async () => {
    if (!skill || !goal || !question) return;
    setBusy(true);
    try {
      const result = await markAnswer({ question, given, skill, language });
      setVerdict({ correct: result.correct, feedback: result.feedback || question.explanation });
      setLastCause(result.cause);
      await updateSkill(skill.id, { attempts: (skill.attempts ?? 0) + 1 });

      if (phase === 'practice') {
        await logIsbarEvent({
          learner_id: learner?.id,
          goal_id: goal.id,
          skill_id: skill.id,
          concept: skill.concept,
          kind: 'practice',
          outcome: result.correct ? 'passed' : 'failed',
          detail: result.correct ? skill.title : `${skill.title}: ${result.cause}`,
        });
        if (result.correct) setPracticeDone((count) => count + 1);
        return;
      }

      if (phase === 'mastery') {
        await settleMastery(result.correct);
        return;
      }

      if (phase === 'review') {
        await settleReview(result.correct);
        return;
      }

      if (phase === 'repair') {
        await settleRepair(result.correct);
      }
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const nextPractice = async () => {
    if (!skill || !goal) return;
    await beginQuestion(skill, 'practice', goal, teacherNote, lastCause);
  };

  /* ------------------------------------------------------------ mastery rule */

  const unlockNext = async (target: IsbarSkillRow) => {
    const ordered = orderedSkills(skills);
    const index = ordered.findIndex((row) => row.id === target.id);
    const following = ordered[index + 1];
    if (following && following.status === 'locked') {
      await updateSkill(following.id, { status: 'in_progress' });
    }
  };

  const settleMastery = async (correct: boolean) => {
    if (!skill || !goal) return;
    if (correct) {
      const status =
        masteryStatusFor({
          correct: true,
          freshQuestion: true,
          hintsUsedOnCheck: hints.length,
          answerRevealed: revealed,
          helpEarlier: helpUsed,
        }) ?? 'mastered_guided';
      const nextReview = status === 'mastered_independent' ? reviewDayFor(config, 0) : '';
      await updateSkill(skill.id, {
        status,
        hints_used: 0,
        mastered_day: today(),
        review_stage: 0,
        next_review_day: nextReview,
        stuck_rounds: 0,
      });
      await unlockNext(skill);
      await logIsbarEvent({
        learner_id: learner?.id,
        goal_id: goal.id,
        skill_id: skill.id,
        concept: skill.concept,
        kind: 'mastery',
        outcome: status === 'mastered_independent' ? 'independent' : 'guided',
        detail: skill.title,
      });
      setFinalStatus(status);
      setOutcomeNote(
        status === 'mastered_independent'
          ? `Marked Mastered Independently. Next recheck on ${nextReview}, in a new context.`
          : 'Marked Mastered With Guidance. You got there, but with help along the way, so this stays open for another independent attempt.',
      );
      setPhase('done');
      return;
    }

    // Failed the strict check: walk the escalation ladder instead of looping.
    const rounds = (skill.stuck_rounds ?? 0) + 1;
    await updateSkill(skill.id, { stuck_rounds: rounds });
    setSkill({ ...skill, stuck_rounds: rounds });
    await logIsbarEvent({
      learner_id: learner?.id,
      goal_id: goal.id,
      skill_id: skill.id,
      concept: skill.concept,
      kind: 'stuck',
      outcome: 'failed',
      detail: `${skill.title}: ${lastCause || 'mastery check not passed'}`,
    });

    const step = escalationFor(rounds);
    if (step === 'support') {
      await updateSkill(skill.id, { status: 'needs_support' });
      if (learner && !learner.needs_support) {
        await updateLearner(learner.id, { needs_support: true });
      }
      await logIsbarEvent({
        learner_id: learner?.id,
        goal_id: goal.id,
        skill_id: skill.id,
        concept: skill.concept,
        kind: 'support',
        outcome: 'flagged',
        detail: skill.title,
      });
      try {
        if (skill.concept) {
          const flagged = await flagWeakExplanation({ concept: skill.concept, config });
          if (flagged) await updateSkill(skill.id, { explanation_flagged: true });
        }
      } catch {
        /* the flag is a background signal, never blocks the learner */
      }
      setFinalStatus('needs_support');
      setOutcomeNote(
        'This skill is marked Needs Support. It is not marked mastered, because it is not. A verified teacher reviews the explanation for this skill, and you can move on to other work in the meantime.',
      );
      setPhase('done');
      return;
    }

    if (step === 'prerequisite') {
      const prior = prerequisiteOf(skills, skill);
      if (prior) {
        setOutcomeNote(
          `The gap looks like it sits one step earlier, in ${prior.title}. We will repair that first, then come back here.`,
        );
        setSkill(prior);
        setPhase('repair');
        await beginQuestion(prior, 'repair', goal, teacherNote, lastCause);
        return;
      }
    }

    setPhase('teach');
    setOutcomeNote('');
    await runTeach(step === 'alternate' ? 'alternate' : 'steps', skill, goal, teacherNote, history);
  };

  /* ---------------------------------------------------------- spaced review */

  const settleReview = async (correct: boolean) => {
    if (!skill || !goal) return;
    const isReturn = mode === 'return';
    if (correct) {
      const stage = (skill.review_stage ?? 0) + 1;
      await updateSkill(skill.id, {
        review_stage: stage,
        next_review_day: reviewDayFor(config, stage),
        retained_count: (skill.retained_count ?? 0) + 1,
        status: 'mastered_independent',
      });
      await logIsbarEvent({
        learner_id: learner?.id,
        goal_id: goal.id,
        skill_id: skill.id,
        concept: skill.concept,
        kind: isReturn ? 'return_check' : 'review',
        outcome: 'passed',
        detail: `${skill.title} retained`,
      });
      setOutcomeNote(
        `Retained. ${skill.title} stays Mastered Independently and the next recheck moves out to ${reviewDayFor(
          config,
          stage,
        )}.`,
      );
      setFinalStatus('mastered_independent');
    } else {
      await updateSkill(skill.id, {
        status: 'needs_review',
        failed_reviews: (skill.failed_reviews ?? 0) + 1,
        review_stage: 0,
        next_review_day: reviewDayFor(config, 0),
      });
      await logIsbarEvent({
        learner_id: learner?.id,
        goal_id: goal.id,
        skill_id: skill.id,
        concept: skill.concept,
        kind: isReturn ? 'return_check' : 'review',
        outcome: 'failed',
        detail: `${skill.title}: ${lastCause || 'not retained'}`,
      });
      setOutcomeNote(
        'That one slipped. Your earlier history stays, and this gets a short repair now, then a sooner recheck.',
      );
      setFinalStatus('needs_review');
    }

    if (isReturn) {
      const rest = returnQueue.slice(1);
      setReturnResults([
        ...returnResults,
        `${skill.title}: ${correct ? 'retained' : 'needs a repair'}`,
      ]);
      if (!correct) {
        setReturnQueue(rest);
        setPhase('repair');
        await beginQuestion(skill, 'repair', goal, teacherNote, lastCause);
        return;
      }
      if (rest.length) {
        setReturnQueue(rest);
        setSkill(rest[0]);
        setVerdict(null);
        setOutcomeNote('');
        await beginQuestion(rest[0], 'return', goal, teacherNote);
        return;
      }
      if (learner) await updateLearner(learner.id, { last_active_day: today() });
      setPhase('done');
      return;
    }

    if (!correct) {
      setPhase('repair');
      await beginQuestion(skill, 'repair', goal, teacherNote, lastCause);
      return;
    }
    setPhase('done');
  };

  const settleRepair = async (correct: boolean) => {
    if (!skill || !goal) return;
    await logIsbarEvent({
      learner_id: learner?.id,
      goal_id: goal.id,
      skill_id: skill.id,
      concept: skill.concept,
      kind: 'practice',
      outcome: correct ? 'passed' : 'failed',
      detail: `Repair on ${skill.title}`,
    });
    if (correct) {
      setOutcomeNote(
        `Repair done on ${skill.title}. It stays marked for review, and the next recheck comes sooner than usual.`,
      );
    } else {
      setOutcomeNote(
        `${skill.title} still is not steady. It stays marked for review so it comes back soon, rather than being counted as mastered.`,
      );
    }
    if (returnQueue.length) {
      const rest = returnQueue.slice(1);
      setReturnQueue(rest);
      if (rest.length) {
        setSkill(rest[0]);
        setVerdict(null);
        setPhase('review');
        await beginQuestion(rest[0], 'return', goal, teacherNote);
        return;
      }
    }
    if (learner) await updateLearner(learner.id, { last_active_day: today() });
    setPhase('done');
  };

  /* -------------------------------------------------------------- rendering */

  if (state === 'loading') {
    return (
      <IsbarShell showTabs={false}>
        <IsbarBusy label="Opening your session" />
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

  const strict = phase === 'mastery' || phase === 'review';
  const answered = Boolean(verdict);

  return (
    <IsbarShell showTabs={false}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              {mode === 'return'
                ? 'Retention check'
                : mode === 'review'
                  ? 'Scheduled recheck'
                  : `Level ${skill?.level ?? 1} · ${sessionLabel(minutes)}`}
            </p>
            <h1 className="font-display text-xl font-bold">{skill?.title ?? 'Session'}</h1>
          </div>
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => navigate('/isbar')}
          >
            Leave — progress is saved
          </Button>
        </div>

        {phase === 'loading' && <IsbarBusy label="Preparing your session" />}

        {phase === 'teach' && (
          <>
            <TutorPanel text={lesson} language={language} busy={busy} />
            <div className="flex flex-wrap gap-2">
              {TEACH_CONTROLS.map((control) => (
                <Button
                  key={control.mode}
                  variant="outline"
                  className="!bg-transparent hover:!bg-transparent"
                  disabled={busy}
                  onClick={() => teachAgain(control.mode)}
                >
                  {control.label}
                </Button>
              ))}
              {config.languages.map((lang) => (
                <Button
                  key={lang.code}
                  variant={lang.code === language.code ? 'secondary' : 'ghost'}
                  disabled={busy}
                  onClick={async () => {
                    if (!learner) return;
                    setLearner({ ...learner, language: lang.code });
                    await updateLearner(learner.id, { language: lang.code });
                  }}
                >
                  Explain in {lang.label}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={startPractice}>
                Practise this
              </Button>
              <Button
                variant="outline"
                className="!bg-transparent hover:!bg-transparent"
                disabled={busy}
                onClick={startMastery}
              >
                I already know this — check me
              </Button>
            </div>
          </>
        )}

        {(phase === 'practice' || phase === 'mastery' || phase === 'review' || phase === 'repair') && (
          <>
            {phase === 'practice' && (
              <p className="text-sm text-muted-foreground">
                {practiceDone} of {budget} practice questions cleared in this session.
              </p>
            )}
            {outcomeNote && phase === 'repair' && (
              <p className="text-sm text-muted-foreground">{outcomeNote}</p>
            )}
            {busy && !question && <IsbarBusy label="Writing a fresh question" />}
            {question && (
              <QuestionCard
                question={question}
                given={given}
                onGiven={setGiven}
                onSubmit={submit}
                disabled={busy || answered}
                strict={strict}
                hints={hints}
                onHint={takeHint}
                hintDisabled={hints.length >= HINT_MAX}
                onReveal={reveal}
                revealDisabled={hints.length < HINT_MAX || revealed}
                submitLabel={busy ? 'Checking' : 'Check answer'}
              />
            )}

            {verdict && (
              <Card
                className={cn(
                  'rounded-2xl border-2',
                  verdict.correct
                    ? 'border-mastered/50 bg-mastered/5'
                    : 'border-improving/50 bg-improving/5',
                )}
              >
                <CardContent className="space-y-3 p-5">
                  <p className="flex items-center gap-2 font-display text-base font-bold">
                    {verdict.correct ? (
                      <Check className="h-4.5 w-4.5" />
                    ) : (
                      <X className="h-4.5 w-4.5" />
                    )}
                    {verdict.correct ? 'Correct' : 'Not quite'}
                  </p>
                  {verdict.feedback && <p className="text-sm">{verdict.feedback}</p>}
                  {phase === 'practice' && (
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={nextPractice} disabled={busy}>
                        {verdict.correct ? 'Next question' : 'Try a different question'}
                      </Button>
                      {practiceDone >= budget || verdict.correct ? (
                        <Button
                          variant="outline"
                          className="!bg-transparent hover:!bg-transparent"
                          onClick={startMastery}
                          disabled={busy}
                        >
                          Go to the mastery check
                        </Button>
                      ) : null}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        )}

        {phase === 'done' && (
          <Card className="rounded-2xl border-2">
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-display text-lg font-bold">Session recorded</h2>
                {finalStatus && <MasteryTag status={finalStatus} />}
              </div>
              {outcomeNote && <p className="text-sm text-muted-foreground">{outcomeNote}</p>}
              {returnResults.length > 0 && (
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {returnResults.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => navigate('/isbar')}>Back to Continue Learning</Button>
                <Button
                  variant="outline"
                  className="!bg-transparent hover:!bg-transparent"
                  onClick={() => navigate('/isbar/progress')}
                >
                  See progress
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </IsbarShell>
  );
}