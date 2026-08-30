/**
 * Exam / practice runner.
 *
 * One question at a time. A wrong answer never jumps to the answer: the student
 * gets a guiding question, then a second guiding question from a different
 * angle, and only after the teacher-configured number of attempts does Zaki
 * explain directly in a Rule / Examples / Your turn layout.
 *
 * Every answer folds into that student's own mastery record, and repeated
 * mistakes on the same underlying concept raise a flag for the teacher.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Lightbulb, ListChecks, PenLine, Send, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  ASSETS,
  ClassSettingsRow,
  ExamQuestion,
  GuidingStep,
  REPEAT_ALERT_THRESHOLD,
  StudentRow,
  SubjectKey,
  SUBJECTS,
  answerMatchesExpected,
  applyAttemptResult,
  client,
  countRepeatedConcept,
  errorText,
  gradeWrittenAnswer,
  guidingAttemptsFor,
  logActivity,
  nextGuidingStep,
  topicLabel,
} from '@/lib/zaki';
import {
  AnswerZone,
  ConfettiBurst,
  MasteryPill,
  PassagePanel,
  QuestionStem,
  SubjectBadge,
  Spinner,
  TutorMarkdown,
  choiceLetter,
} from './zaki-ui';

export type RunnerMode =
  | 'exam'
  | 'self_practice'
  | 'smart_practice'
  | 'lesson_practice'
  | 'daily';

export interface RunnerSummary {
  correct: number;
  total: number;
  masteredTopics: string[];
}

interface Exchange {
  hint: string;
  reply: string;
  /** Shown when the child picked the right option in a guiding step. */
  affirm?: string;
}

export function ExamRunner({
  student,
  settings,
  subject,
  questions,
  examId,
  mode,
  countsTowardOfficial,
  onFinish,
}: {
  student: StudentRow;
  settings: ClassSettingsRow | null;
  subject: SubjectKey;
  questions: ExamQuestion[];
  examId?: number;
  mode: RunnerMode;
  /** Whether these results count toward the student's real mastery stats. */
  countsTowardOfficial: boolean;
  onFinish: (summary: RunnerSummary) => void;
}) {
  const revealRound = guidingAttemptsFor(student, settings) + 1;
  const rtl = SUBJECTS[subject].rtl;

  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [choice, setChoice] = useState<string | null>(null);
  const [grading, setGrading] = useState(false);
  const [verdict, setVerdict] = useState<'correct' | 'wrong' | null>(null);
  const [feedback, setFeedback] = useState('');
  const [concept, setConcept] = useState('');
  const [round, setRound] = useState(0);
  const [hintText, setHintText] = useState('');
  const [hintLoading, setHintLoading] = useState(false);
  const [hintReply, setHintReply] = useState('');
  const [hintChoice, setHintChoice] = useState<string | null>(null);
  const [step, setStep] = useState<GuidingStep | null>(null);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [mastered, setMastered] = useState<string[]>([]);
  const [celebrating, setCelebrating] = useState(false);
  const [finished, setFinished] = useState(false);

  const question = questions[index];
  const progress = Math.round((index / Math.max(questions.length, 1)) * 100);

  const resetQuestionState = useCallback(() => {
    setAnswer('');
    setChoice(null);
    setVerdict(null);
    setFeedback('');
    setConcept('');
    setRound(0);
    setHintText('');
    setHintReply('');
    setHintChoice(null);
    setStep(null);
    setExchanges([]);
    setRevealed(false);
  }, []);

  /** Persist one answer, update this student's own mastery, watch for repeats. */
  const recordAttempt = useCallback(
    async (params: {
      isCorrect: boolean;
      studentAnswer: string;
      feedbackText: string;
      conceptLabel: string;
      guidingRounds: number;
      resolvedAfterTutoring: boolean;
    }) => {
      try {
        await client.entities.exam_attempts.create({
          data: {
            exam_id: examId ?? 0,
            student_id: student.id,
            subject,
            topic: question.topic_id,
            concept: params.conceptLabel,
            question_index: index,
            question: question.prompt,
            student_answer: params.studentAnswer,
            correct_answer: question.answer,
            is_correct: params.isCorrect,
            feedback: params.feedbackText,
            guiding_rounds: params.guidingRounds,
            resolved_after_tutoring: params.resolvedAfterTutoring,
          },
        });

        const result = await applyAttemptResult({
          student_id: student.id,
          subject,
          topicId: question.topic_id,
          isCorrect: params.isCorrect,
          concept: params.conceptLabel,
          viaSelfPractice: mode === 'self_practice' || mode === 'smart_practice',
          countsTowardOfficial,
        });

        if (result.justMastered) {
          const label = topicLabel(question.topic_id);
          setMastered((prev) => (prev.includes(label) ? prev : [...prev, label]));
          setCelebrating(true);
          window.setTimeout(() => setCelebrating(false), 3800);
          await client.entities.celebrations.create({
            data: {
              student_id: student.id,
              subject,
              topic: question.topic_id,
              kind: 'mastery',
              message: `${student.name} just mastered ${label}. Worth saying out loud in person.`,
              from_role: 'system',
              ai_drafted: false,
              seen_by_student: false,
              public_shoutout: false,
              hide_score: true,
            },
          });
        }

        // Repeated-concept detection stays on, but it is a teacher signal only.
        // The child is never told how many times an idea has slipped.
        if (!params.isCorrect) {
          const repeats = await countRepeatedConcept(student.id, params.conceptLabel);
          if (repeats >= REPEAT_ALERT_THRESHOLD) {
            await logActivity({
              student_id: student.id,
              subject,
              topic: question.topic_id,
              kind: 'concept_flag',
              detail: `Teacher signal: "${params.conceptLabel}" has now slipped ${repeats} times across differently worded questions.`,
            });
          }
        }
      } catch (error) {
        toast.error(errorText(error));
      }
    },
    [countsTowardOfficial, examId, index, mode, question, student.id, student.name, subject],
  );

  /**
   * Ask for the next guiding step, or the direct explanation.
   * A question the child answered by picking keeps being guided by picking, so
   * multiple choice never becomes a typing task partway through tutoring.
   */
  const runSocratic = useCallback(
    async (nextRound: number, priorExchanges: Exchange[], studentAnswer: string) => {
      setHintLoading(true);
      setHintText('');
      setHintChoice(null);
      setHintReply('');
      try {
        const next = await nextGuidingStep(
          {
            question,
            studentAnswer,
            subject,
            round: nextRound,
            revealRound,
            previousExchanges: priorExchanges,
          },
          (partial) => setHintText(partial),
        );
        setStep(next);
        setHintText(next.text);
        setRound(nextRound);
        setRevealed(next.reveal);
      } catch (error) {
        toast.error(errorText(error));
        const fallback = `### Rule\n${question.explanation || 'Let us look at the answer together.'}\n\n### Examples\n- The correct answer here is **${question.answer}**.\n\n### Your turn\nCan you say the rule back in your own words?`;
        setStep({ format: 'written', text: fallback, reveal: true });
        setHintText(fallback);
        setRound(revealRound);
        setRevealed(true);
      } finally {
        setHintLoading(false);
      }
    },
    [question, revealRound, subject],
  );

  const submitAnswer = useCallback(async () => {
    const given = question.choices ? (choice ?? '') : answer.trim();
    if (!given) {
      toast.error('Write or pick an answer first.');
      return;
    }
    setGrading(true);
    try {
      let isCorrect: boolean;
      let feedbackText: string;
      let conceptLabel = question.concept;

      if (question.choices) {
        isCorrect = answerMatchesExpected(question.answer, given);
        feedbackText = isCorrect
          ? 'That is exactly it.'
          : 'Not this one yet. Let us work through it together.';
      } else {
        const graded = await gradeWrittenAnswer(question, given, subject);
        isCorrect = graded.correct;
        feedbackText = graded.feedback;
        conceptLabel = graded.concept || question.concept;
      }

      setVerdict(isCorrect ? 'correct' : 'wrong');
      setFeedback(feedbackText);
      setConcept(conceptLabel);

      if (isCorrect) {
        setCorrectCount((c) => c + 1);
        await recordAttempt({
          isCorrect: true,
          studentAnswer: given,
          feedbackText,
          conceptLabel,
          guidingRounds: 0,
          resolvedAfterTutoring: false,
        });
      } else {
        await recordAttempt({
          isCorrect: false,
          studentAnswer: given,
          feedbackText,
          conceptLabel,
          guidingRounds: 1,
          resolvedAfterTutoring: false,
        });
        await runSocratic(1, [], given);
      }
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setGrading(false);
    }
  }, [answer, choice, question, recordAttempt, runSocratic, subject]);

  /** Send a typed reply to Zaki's guiding question. */
  const sendHintReply = useCallback(async () => {
    const priorExchanges = [...exchanges, { hint: hintText, reply: hintReply }];
    setExchanges(priorExchanges);
    await runSocratic(round + 1, priorExchanges, answer || (choice ?? ''));
  }, [answer, choice, exchanges, hintReply, hintText, round, runSocratic]);

  /** Send a picked option for a guiding question that is itself multiple choice. */
  const sendHintChoice = useCallback(async () => {
    if (!hintChoice) return;
    const landed = step?.answer ? answerMatchesExpected(step.answer, hintChoice) : false;
    const priorExchanges = [
      ...exchanges,
      {
        hint: hintText,
        reply: hintChoice,
        affirm: landed ? step?.affirm || 'Yes, that is the piece that unlocks it.' : undefined,
      },
    ];
    setExchanges(priorExchanges);
    await runSocratic(round + 1, priorExchanges, hintChoice);
  }, [exchanges, hintChoice, hintText, round, runSocratic, step]);

  const goNext = useCallback(async () => {
    if (index + 1 >= questions.length) {
      setFinished(true);
      await logActivity({
        student_id: student.id,
        subject,
        topic: question.topic_id,
        kind:
          mode === 'self_practice' || mode === 'smart_practice'
            ? 'self_practice'
            : mode === 'exam'
              ? 'exam'
              : 'in_class',
        detail: `${correctCount}/${questions.length} on ${
          mode === 'smart_practice'
            ? 'smart practice, order set by Zaki'
            : mode === 'self_practice'
              ? 'self-practice'
              : 'assigned work'
        }`,
        minutes: Math.max(4, questions.length * 2),
      });
      if (examId) {
        try {
          await client.entities.exams.update({
            id: String(examId),
            data: { status: 'completed', score: correctCount, total: questions.length },
          });
        } catch (error) {
          toast.error(errorText(error));
        }
      }
      onFinish({ correct: correctCount, total: questions.length, masteredTopics: mastered });
      return;
    }
    setIndex((i) => i + 1);
    resetQuestionState();
  }, [
    correctCount,
    examId,
    index,
    mastered,
    mode,
    onFinish,
    question,
    questions.length,
    resetQuestionState,
    student.id,
    subject,
  ]);



  if (!question || finished) {
    return (
      <Card className="rounded-3xl border-2">
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <img src={ASSETS.masteryBadge} alt="" className="h-20 w-20 object-contain" aria-hidden />
          <h3 className="font-display text-xl">Practice wrapped up</h3>
          <p className="tabular text-sm text-muted-foreground">
            {correctCount} of {questions.length} right on your own this round.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {celebrating && <ConfettiBurst />}

      <div className="flex flex-wrap items-center gap-3">
        <SubjectBadge subject={subject} size="sm" />
        <span className="text-xs font-semibold text-muted-foreground">
          {topicLabel(question.topic_id)}
        </span>
        {!countsTowardOfficial && (
          <Badge variant="secondary" className="rounded-full text-[11px]">
            Practice only, not counted
          </Badge>
        )}
        <span className="tabular ml-auto text-xs font-semibold text-muted-foreground">
          Question {index + 1} of {questions.length}
        </span>
      </div>
      <Progress value={progress} className="h-2.5" />

      <Card className="rounded-3xl border-2 animate-pop-in">
        <CardContent className="space-y-4 p-5 sm:p-6">
          <PassagePanel text={question.passage} rtl={rtl} />

          <QuestionStem
            text={question.prompt}
            rtl={rtl}
            label={question.passage ? 'Now answer this' : 'The question'}
          />

          {question.choices ? (
            <AnswerZone
              label="Pick one answer"
              icon={<ListChecks className="h-3.5 w-3.5" aria-hidden />}
            >
              <div className="grid gap-2.5">
                {question.choices.map((option, optionIndex) => {
                  const picked = choice === option;
                  const isAnswer =
                    verdict !== null &&
                    option.trim().toLowerCase() === question.answer.trim().toLowerCase();
                  return (
                    <button
                      key={option}
                      type="button"
                      dir={rtl ? 'rtl' : undefined}
                      disabled={verdict !== null || grading}
                      onClick={() => setChoice(option)}
                      className={cn(
                        'flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-medium transition-all duration-150 ease-out-quart disabled:cursor-default',
                        isAnswer
                          ? 'border-mastered bg-mastered/10 text-foreground'
                          : picked
                            ? 'border-primary bg-primary/10'
                            : 'border-border bg-background hover:md:border-primary/50',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold',
                          isAnswer
                            ? 'border-mastered bg-mastered text-white'
                            : picked
                              ? 'border-primary bg-primary text-primary-foreground'
                              : 'border-border bg-card text-muted-foreground',
                        )}
                        aria-hidden
                      >
                        {choiceLetter(optionIndex)}
                      </span>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
            </AnswerZone>
          ) : (
            <AnswerZone
              label="Write your answer"
              icon={<PenLine className="h-3.5 w-3.5" aria-hidden />}
            >
              <Textarea
                dir={rtl ? 'rtl' : undefined}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                disabled={verdict !== null || grading}
                placeholder="Write your answer in your own words"
                className="min-h-24 rounded-2xl bg-background"
                aria-label="Your answer"
              />
            </AnswerZone>
          )}

          {verdict === null && (
            <Button size="lg" onClick={submitAnswer} disabled={grading} className="w-full sm:w-auto">
              {grading ? <Spinner label="Checking your thinking..." /> : 'Check my answer'}
            </Button>
          )}

          {verdict === 'correct' && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-mastered/10 p-4">
              <Check className="h-5 w-5 shrink-0 text-mastered" />
              <p className="text-sm font-semibold text-foreground">{feedback}</p>
              <Button onClick={goNext} className="ml-auto">
                Next <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {verdict === 'wrong' && (
        <Card className="rounded-3xl border-2 border-primary/30">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <img src={ASSETS.mascot} alt="" className="h-9 w-9 object-contain" aria-hidden />
              <div>
                <p className="font-display font-bold text-primary">Zaki is thinking with you</p>
                <p className="text-xs text-muted-foreground">
                  {revealed
                    ? 'Here is the rule, spelled out.'
                    : `Guiding question ${round} of ${revealRound - 1} before the full explanation`}
                </p>
              </div>
              {concept && (
                <Badge variant="secondary" className="ml-auto hidden rounded-full sm:inline-flex">
                  {concept}
                </Badge>
              )}
            </div>

            {exchanges.map((exchange, i) => (
              <div key={i} className="space-y-2 rounded-2xl bg-secondary/60 p-4">
                <div className="flex gap-2">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-improving" />
                  <TutorMarkdown text={exchange.hint} rtl={rtl} />
                </div>
                {exchange.reply && (
                  <p className="pl-6 text-sm italic text-muted-foreground">
                    You said: {exchange.reply}
                  </p>
                )}
                {exchange.affirm && (
                  <p className="pl-6 text-sm font-semibold text-mastered">{exchange.affirm}</p>
                )}
              </div>
            ))}

            <div className="rounded-2xl border border-primary/25 bg-primary/5 p-4">
              {hintLoading && !hintText ? (
                <Spinner label="Zaki is choosing a good question..." />
              ) : (
                <TutorMarkdown text={hintText} rtl={rtl} />
              )}
            </div>

            {!revealed &&
              !hintLoading &&
              (step?.format === 'choice' && step.choices?.length ? (
                <AnswerZone
                  label="Pick one answer"
                  icon={<ListChecks className="h-3.5 w-3.5" aria-hidden />}
                >
                  <div className="grid gap-2.5">
                    {step.choices.map((option, optionIndex) => {
                      const picked = hintChoice === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          dir={rtl ? 'rtl' : undefined}
                          onClick={() => setHintChoice(option)}
                          className={cn(
                            'flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-medium transition-all duration-150 ease-out-quart',
                            picked
                              ? 'border-primary bg-primary/10'
                              : 'border-border bg-background hover:md:border-primary/50',
                          )}
                        >
                          <span
                            className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold',
                              picked
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-card text-muted-foreground',
                            )}
                            aria-hidden
                          >
                            {choiceLetter(optionIndex)}
                          </span>
                          <span>{option}</span>
                        </button>
                      );
                    })}
                  </div>
                  <Button onClick={sendHintChoice} disabled={!hintChoice} className="mt-3">
                    <Send className="mr-1.5 h-4 w-4" /> Send my answer
                  </Button>
                </AnswerZone>
              ) : (
                <div className="space-y-2.5">
                  <Textarea
                    value={hintReply}
                    onChange={(e) => setHintReply(e.target.value)}
                    placeholder="Try answering Zaki's question"
                    className="min-h-20 rounded-2xl"
                    aria-label="Your reply to Zaki"
                  />
                  <Button onClick={sendHintReply} disabled={!hintReply.trim()}>
                    <Send className="mr-1.5 h-4 w-4" /> Send my thinking
                  </Button>
                </div>
              ))}

            {revealed && !hintLoading && (
              <div className="flex flex-wrap items-center gap-3">
                <MasteryPill status="improving" />
                <p className="text-sm text-muted-foreground">
                  This one goes on your still-improving list, not your record of failures.
                </p>
                <Button onClick={goNext} className="ml-auto">
                  Keep going <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {mastered.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-accent/60 p-4">
          <Sparkles className="h-4.5 w-4.5 text-accent-foreground" />
          <p className="text-sm font-semibold text-accent-foreground">
            Mastered this round: {mastered.join(', ')}
          </p>
        </div>
      )}
    </div>
  );
}

/** Small helper used by summary screens. */
export function ScoreSummary({
  summary,
  onDone,
  doneLabel = 'Back',
}: {
  summary: RunnerSummary;
  onDone: () => void;
  doneLabel?: string;
}) {
  const pct = summary.total ? Math.round((summary.correct / summary.total) * 100) : 0;
  return (
    <Card className="rounded-3xl border-2">
      <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
        <img src={ASSETS.masteryBadge} alt="" className="h-24 w-24 object-contain" aria-hidden />
        <h3 className="font-display text-2xl">
          {pct >= 80 ? 'Strong round' : pct >= 50 ? 'Real progress' : 'Good effort showing up'}
        </h3>
        <p className="tabular text-sm text-muted-foreground">
          {summary.correct} of {summary.total} answered right on your own.
        </p>
        {summary.masteredTopics.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {summary.masteredTopics.map((topic) => (
              <Badge key={topic} className="rounded-full bg-mastered text-white">
                Mastered {topic}
              </Badge>
            ))}
          </div>
        )}
        <Button size="lg" onClick={onDone}>
          {doneLabel}
        </Button>
      </CardContent>
    </Card>
  );
}