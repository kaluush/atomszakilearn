import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Brain, CheckCircle2, Link2, RotateCcw, Sparkles } from 'lucide-react';
import {
  ADAPTIVE_CURRICULUM,
  type AdaptiveArea,
  type AdaptiveLesson,
  type ConceptQuestion,
  type LearningConcept,
} from '../../data/kidsCurriculum';

type ChildName = 'Salman' | 'Siham' | 'Suhaib' | 'Samir' | 'Sudais' | 'Mohamed' | 'Hamza';

const CHILD_AGES: Partial<Record<ChildName, number>> = {
  Salman: 13,
  Siham: 11,
  Suhaib: 9,
};

type ConceptProgress = {
  attempts: number;
  correct: number;
  successfulDays: number;
  lastCorrectDate?: string;
  nextReviewDate?: string;
  lastSeenDate?: string;
};

type ProgressStore = Record<string, Record<string, ConceptProgress>>;
type PositionStore = Record<string, Record<AdaptiveArea, number>>;

type Props = {
  child: ChildName;
  area: AdaptiveArea;
};

type SessionQuestion = ConceptQuestion & {
  conceptId: string;
  conceptLabel: string;
  review?: boolean;
};

function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || '') as T;
  } catch {
    return fallback;
  }
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

function normalize(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[‘’'".,!?;:()[\]{}]/g, '')
    .replace(/\s+/g, ' ');
}

function isAnswerCorrect(question: ConceptQuestion, value: string) {
  const accepted = question.acceptedAnswers?.length ? question.acceptedAnswers : [question.answer];
  return accepted.some((answer) => normalize(answer) === normalize(value));
}

function masteryLabel(progress?: ConceptProgress) {
  if (!progress || progress.attempts === 0) return 'New';
  if (progress.successfulDays >= 3) return 'Mastered';
  if (progress.successfulDays >= 2) return 'Strong';
  return 'Learning';
}

function reviewInterval(successfulDays: number) {
  if (successfulDays <= 1) return 1;
  if (successfulDays === 2) return 3;
  if (successfulDays === 3) return 7;
  if (successfulDays === 4) return 14;
  return 30;
}

function allConcepts(area: AdaptiveArea) {
  return ADAPTIVE_CURRICULUM[area].flatMap((lesson) =>
    lesson.concepts.map((concept) => ({ lesson, concept }))
  );
}

function flattenLessonQuestions(lesson: AdaptiveLesson): SessionQuestion[] {
  return lesson.concepts.flatMap((concept) =>
    concept.questions.map((question) => ({
      ...question,
      conceptId: concept.id,
      conceptLabel: concept.label,
    }))
  );
}

export default function AdaptiveSubject({ child, area }: Props) {
  const [progress, setProgress] = useState<ProgressStore>(() =>
    readJson<ProgressStore>('zakilearn-adaptive-progress-v1', {})
  );
  const [positions, setPositions] = useState<PositionStore>(() =>
    readJson<PositionStore>('zakilearn-adaptive-position-v1', {})
  );
  const initialIndex = Math.min(
    positions[child]?.[area] || 0,
    Math.max(0, ADAPTIVE_CURRICULUM[area].length - 1)
  );
  const [lessonIndex, setLessonIndex] = useState(initialIndex);
  const [phase, setPhase] = useState<'review' | 'learn' | 'exam' | 'done'>('review');
  const [learnStep, setLearnStep] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [draftAnswer, setDraftAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState('');
  const [aiError, setAiError] = useState('');
  const [storyPrediction, setStoryPrediction] = useState('');

  const lessons = ADAPTIVE_CURRICULUM[area];
  const lesson = lessons[lessonIndex];
  const childProgress = progress[child] || {};
  const today = localDateKey();
  const childAge = CHILD_AGES[child] || 8;

  // Never test a source before explicitly teaching it.
  // Seerah uses a story-first format: setup -> prediction -> outcome -> meaning.
  const teachingSteps = useMemo(() => {
    const sourceStep = {
      title: area === 'dua' ? 'Where this du‘a comes from' : 'Where this lesson comes from',
      body:
        area === 'dua'
          ? `This du‘a is from ${lesson.source}. Remember the source together with the meaning.`
          : `The verified source for this lesson is ${lesson.source}. We will only test source information after showing it here.`,
    };

    if (area === 'seerah' && lesson.story) {
      const beforePause = [
        lesson.story.opening,
        ...(lesson.story.beforePauseDepth || [])
          .filter((part) => childAge >= part.minAge)
          .map((part) => part.body),
      ].join('\n\n');

      const afterPause = [
        lesson.story.continuation,
        ...(lesson.story.afterPauseDepth || [])
          .filter((part) => childAge >= part.minAge)
          .map((part) => part.body),
      ].join('\n\n');

      const whyItMatters = [
        lesson.story.whyItMatters,
        ...(lesson.story.reflectionDepth || [])
          .filter((part) => childAge >= part.minAge)
          .map((part) => part.body),
      ].join('\n\n');

      return [
        sourceStep,
        { title: `Story: ${lesson.story.theme}`, body: beforePause },
        { title: 'Pause and think', body: lesson.story.pausePrompt },
        { title: 'What happened', body: afterPause },
        { title: 'Why this matters', body: whyItMatters },
      ];
    }

    return [sourceStep, ...lesson.steps];
  }, [area, childAge, lesson]);

  const dueReviews = useMemo<SessionQuestion[]>(() => {
    const priorLessonIds = new Set(lessons.slice(0, lessonIndex).map((item) => item.id));
    return allConcepts(area)
      .filter(({ lesson: sourceLesson, concept }) => {
        if (!priorLessonIds.has(sourceLesson.id)) return false;
        const item = childProgress[concept.id];
        if (!item?.nextReviewDate) return false;
        return item.nextReviewDate <= today;
      })
      .sort((a, b) => {
        const ap = childProgress[a.concept.id];
        const bp = childProgress[b.concept.id];
        if ((ap?.successfulDays || 0) !== (bp?.successfulDays || 0)) {
          return (ap?.successfulDays || 0) - (bp?.successfulDays || 0);
        }
        return (ap?.correct || 0) - (bp?.correct || 0);
      })
      .slice(0, 3)
      .map(({ concept }) => ({
        ...concept.questions[0],
        conceptId: concept.id,
        conceptLabel: concept.label,
        review: true,
      }));
  }, [area, childProgress, lessonIndex, lessons, today]);

  const examQuestions = useMemo<SessionQuestion[]>(() => {
    const current = flattenLessonQuestions(lesson);
    const reviewForExam = dueReviews.slice(0, 2).map((question, index) => ({
      ...question,
      id: `exam-review-${index}-${question.id}`,
      review: true,
    }));

    if (reviewForExam.length === 0) return current.slice(0, 10);

    const currentCount = Math.max(8, 10 - reviewForExam.length);
    return [...current.slice(0, currentCount), ...reviewForExam].slice(0, 10);
  }, [lesson, dueReviews]);

  const reviewQuestion = dueReviews[questionIndex];
  const examQuestion = examQuestions[questionIndex];
  const activeQuestion = phase === 'review' ? reviewQuestion : phase === 'exam' ? examQuestion : undefined;
  const answerKey = activeQuestion ? `${phase}-${questionIndex}-${activeQuestion.id}` : '';
  const chosenAnswer = answerKey ? answers[answerKey] : '';
  const activeCorrect = activeQuestion && chosenAnswer ? isAnswerCorrect(activeQuestion, chosenAnswer) : false;

  const completedConcepts = Object.values(childProgress).filter((item) => item.successfulDays >= 3).length;
  const strongConcepts = Object.values(childProgress).filter((item) => item.successfulDays === 2).length;

  const saveProgress = (next: ProgressStore) => {
    setProgress(next);
    localStorage.setItem('zakilearn-adaptive-progress-v1', JSON.stringify(next));
  };

  const recordAttempt = (conceptId: string, correct: boolean) => {
    const previous = childProgress[conceptId] || {
      attempts: 0,
      correct: 0,
      successfulDays: 0,
    };

    let successfulDays = previous.successfulDays;
    let lastCorrectDate = previous.lastCorrectDate;

    if (correct && previous.lastCorrectDate !== today) {
      successfulDays += 1;
      lastCorrectDate = today;
    }

    const nextReviewDate = correct
      ? addDays(today, reviewInterval(successfulDays))
      : today;

    const next: ProgressStore = {
      ...progress,
      [child]: {
        ...(progress[child] || {}),
        [conceptId]: {
          attempts: previous.attempts + 1,
          correct: previous.correct + (correct ? 1 : 0),
          successfulDays,
          lastCorrectDate,
          nextReviewDate,
          lastSeenDate: today,
        },
      },
    };

    saveProgress(next);
  };

  const chooseAnswer = (value: string) => {
    if (!activeQuestion || chosenAnswer) return;
    const correct = isAnswerCorrect(activeQuestion, value);
    setAnswers((current) => ({ ...current, [answerKey]: value }));
    recordAttempt(activeQuestion.conceptId, correct);
  };

  const submitTypedAnswer = () => {
    if (!draftAnswer.trim() || !activeQuestion || chosenAnswer) return;
    chooseAnswer(draftAnswer);
    setDraftAnswer('');
  };

  const nextQuestion = () => {
    setDraftAnswer('');
    if (phase === 'review') {
      if (questionIndex < dueReviews.length - 1) {
        setQuestionIndex((value) => value + 1);
      } else {
        setQuestionIndex(0);
        setPhase('learn');
      }
      return;
    }

    if (phase === 'exam') {
      if (questionIndex < examQuestions.length - 1) {
        setQuestionIndex((value) => value + 1);
      } else {
        setPhase('done');
      }
    }
  };

  const startLearning = () => {
    setQuestionIndex(0);
    setPhase('learn');
  };

  const startExam = () => {
    setQuestionIndex(0);
    setPhase('exam');
  };

  const goNextLesson = () => {
    if (lessonIndex >= lessons.length - 1) return;
    const nextIndex = lessonIndex + 1;
    setLessonIndex(nextIndex);
    setPhase('review');
    setLearnStep(0);
    setQuestionIndex(0);
    setAnswers({});
    setAiText('');
    setAiError('');
    setStoryPrediction('');

    const nextPositions: PositionStore = {
      ...positions,
      [child]: {
        ...(positions[child] || { dua: 0, history: 0, seerah: 0 }),
        [area]: nextIndex,
      },
    };
    setPositions(nextPositions);
    localStorage.setItem('zakilearn-adaptive-position-v1', JSON.stringify(nextPositions));
  };

  const explainLesson = async () => {
    setAiLoading(true);
    setAiError('');
    setAiText('');
    try {
      const sourceText = [
        `Verified source: ${lesson.source}`,
        ...teachingSteps.map((step) => `${step.title}: ${step.body}`),
        `Takeaway: ${lesson.takeaway}`,
      ].join('\n');

      const response = await fetch('/api/kids/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          child,
          area,
          title: lesson.title,
          source_text: sourceText,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.detail || 'Zaki could not explain this lesson right now.');
      setAiText(payload.explanation);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Zaki could not explain this lesson right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const examScore = examQuestions.filter((question, index) => {
    const key = `exam-${index}-${question.id}`;
    return answers[key] && isAnswerCorrect(question, answers[key]);
  }).length;

  const renderQuestion = (question: SessionQuestion) => {
    const feedback = chosenAnswer
      ? activeCorrect
        ? 'Correct ✓'
        : `Wrong — the correct answer is ${question.answer}.`
      : '';

    return (
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wide text-sky-700">
            {phase === 'review' ? 'Quick review' : `Question ${questionIndex + 1} of ${examQuestions.length}`}
          </span>
          <span className="text-xs font-semibold text-slate-500">{question.review ? 'Older lesson' : question.conceptLabel}</span>
        </div>

        <h3 className="text-xl font-bold leading-8 text-slate-900">{question.prompt}</h3>

        {feedback && (
          <div
            className={`mt-3 rounded-2xl p-3 text-sm font-semibold ${
              activeCorrect ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
            }`}
          >
            {feedback}
          </div>
        )}

        {question.mode === 'text' ? (
          <div className="mt-4">
            <div className="flex gap-2">
              <input
                value={chosenAnswer || draftAnswer}
                disabled={Boolean(chosenAnswer)}
                onChange={(event) => setDraftAnswer(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') submitTypedAnswer();
                }}
                placeholder="Type your answer"
                className="min-w-0 flex-1 rounded-2xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-emerald-500 disabled:bg-slate-50"
              />
              <button
                onClick={submitTypedAnswer}
                disabled={Boolean(chosenAnswer) || !draftAnswer.trim()}
                className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
              >
                Check
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-2">
            {question.options.map((option) => {
              const answered = Boolean(chosenAnswer);
              const correctOption = isAnswerCorrect(question, option);
              const chosenWrong = answered && chosenAnswer === option && !correctOption;
              const state = answered
                ? correctOption
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                  : chosenWrong
                    ? 'border-rose-400 bg-rose-50 text-rose-900'
                    : 'border-slate-200 bg-white text-slate-500'
                : 'border-slate-200 bg-white hover:border-emerald-300';

              return (
                <button
                  key={option}
                  disabled={answered}
                  onClick={() => chooseAnswer(option)}
                  className={`rounded-2xl border px-4 py-3 text-left text-sm font-medium transition ${state}`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            onClick={nextQuestion}
            disabled={!chosenAnswer}
            className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            {phase === 'exam' && questionIndex === examQuestions.length - 1 ? 'Finish exam' : 'Next'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  if (phase === 'review' && dueReviews.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <Brain className="mt-1 h-6 w-6 text-emerald-600" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">Adaptive session</div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{lesson.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Nothing older is due for review right now, so you can start the new lesson.</p>
          </div>
        </div>
        <button onClick={startLearning} className="mt-5 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
          Start lesson
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">
              Lesson {lessonIndex + 1} of {lessons.length}
            </div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{lesson.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{lesson.subtitle}</p>
            {area === 'seerah' && CHILD_AGES[child] && (
              <p className="mt-2 text-xs font-semibold text-violet-700">
                Story depth adapted for {child}, age {childAge}
              </p>
            )}
          </div>
          <div className="text-right text-xs text-slate-500">
            <div className="font-semibold text-slate-700">Verified source</div>
            <div>{lesson.source}</div>
            <div className="mt-2 text-emerald-700">{completedConcepts} mastered · {strongConcepts} strong</div>
          </div>
        </div>
      </div>

      {phase === 'review' && activeQuestion && (
        <div className="rounded-3xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2 text-amber-800">
            <RotateCcw className="h-5 w-5" />
            <span className="text-sm font-bold">Before something new, retrieve something old.</span>
          </div>
          {renderQuestion(activeQuestion)}
        </div>
      )}

      {phase === 'learn' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          {lesson.arabic && learnStep === 0 && (
            <div
              dir="rtl"
              className="mb-5 rounded-2xl bg-[#fffdf3] p-5 text-center text-3xl leading-loose text-slate-950"
              style={{ fontFamily: '"Amiri Quran", "Noto Naskh Arabic", serif' }}
            >
              {lesson.arabic}
            </div>
          )}
          {lesson.transliteration && learnStep === 0 && (
            <div className="mb-4 text-sm italic text-slate-500">{lesson.transliteration}</div>
          )}

          <div className="text-xs font-bold uppercase tracking-wide text-sky-700">Learn · step {learnStep + 1} of {teachingSteps.length}</div>
          <h3 className="mt-1 text-xl font-bold text-slate-900">{teachingSteps[learnStep].title}</h3>
          <p className="mt-3 whitespace-pre-line text-base leading-7 text-slate-700">{teachingSteps[learnStep].body}</p>

          {area === 'seerah' && lesson.story && teachingSteps[learnStep].title === 'Pause and think' && (
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-amber-800">Make your best guess — this part is not graded</div>
              <div className="mt-3 grid gap-2">
                {lesson.story.pauseOptions.map((option) => (
                  <button
                    key={option}
                    onClick={() => setStoryPrediction(option)}
                    className={`rounded-2xl border px-4 py-3 text-left text-sm font-medium transition ${
                      storyPrediction === option
                        ? 'border-amber-500 bg-white text-amber-950'
                        : 'border-amber-200 bg-white/70 text-slate-700 hover:border-amber-400'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {storyPrediction && (
                <p className="mt-3 text-sm font-semibold text-amber-900">
                  Good. Keep your guess in mind, then read what actually happened.
                </p>
              )}
            </div>
          )}

          {lesson.connection && learnStep === teachingSteps.length - 1 && (
            <div className="mt-5 rounded-2xl border border-violet-100 bg-violet-50 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-violet-800">
                <Link2 className="h-4 w-4" /> Connect it
              </div>
              <p className="mt-2 text-sm leading-6 text-violet-900">{lesson.connection}</p>
            </div>
          )}

          {learnStep === teachingSteps.length - 1 && (
            <div className="mt-5 rounded-2xl bg-emerald-50 p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">Remember</div>
              <p className="mt-1 text-sm font-semibold leading-6 text-emerald-900">{lesson.takeaway}</p>
            </div>
          )}

          <div className="mt-5">
            <button
              onClick={explainLesson}
              disabled={aiLoading}
              className="flex items-center gap-2 rounded-2xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {aiLoading ? 'Zaki is thinking…' : 'Explain this lesson simply'}
            </button>
            {aiText && <div className="mt-3 rounded-2xl bg-sky-50 p-4 text-sm leading-6 text-slate-700">{aiText}</div>}
            {aiError && <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{aiError}</div>}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              onClick={() => setLearnStep((value) => Math.max(0, value - 1))}
              disabled={learnStep === 0}
              className="flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" /> Previous
            </button>
            {learnStep < teachingSteps.length - 1 ? (
              <button
                onClick={() => setLearnStep((value) => value + 1)}
                disabled={
                  area === 'seerah' &&
                  lesson.story &&
                  teachingSteps[learnStep].title === 'Pause and think' &&
                  !storyPrediction
                }
                className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button onClick={startExam} className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
                Start 10-question exam
              </button>
            )}
          </div>
        </div>
      )}

      {phase === 'exam' && activeQuestion && (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          {renderQuestion(activeQuestion)}
        </div>
      )}

      {phase === 'done' && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 shadow-sm">
          <CheckCircle2 className="h-9 w-9 text-emerald-600" />
          <h3 className="mt-2 text-2xl font-bold text-slate-900">Lesson complete</h3>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            You got {examScore} of {examQuestions.length} correct today. A concept is not marked mastered just because it was correct today;
            ZakiLearn will bring it back on later days until you can remember it repeatedly.
          </p>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {lesson.concepts.map((concept: LearningConcept) => {
              const item = childProgress[concept.id];
              return (
                <div key={concept.id} className="rounded-2xl bg-white p-3 text-sm">
                  <div className="font-semibold text-slate-800">{concept.label}</div>
                  <div className="mt-1 text-xs font-bold text-emerald-700">{masteryLabel(item)}</div>
                </div>
              );
            })}
          </div>

          {lessonIndex < lessons.length - 1 ? (
            <button onClick={goNextLesson} className="mt-5 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">
              Next lesson
            </button>
          ) : (
            <div className="mt-5 rounded-2xl bg-white p-4 text-sm leading-6 text-slate-700">
              You finished the starter lessons in this subject. Future sessions should focus on scheduled review until the concepts become strong and mastered.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
