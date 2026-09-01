/**
 * Student console.
 *
 * A journey-style home: today's lesson from the teacher, exams waiting, the
 * student's own progress including their weak areas, and two practice modes that
 * sit side by side — free practice, where the student picks any topic themselves,
 * and Smart Practice, where Zaki sets the order and opens on something the
 * student already handles before easing toward the weaker areas.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  ListOrdered,
  PartyPopper,
  Play,
  RefreshCw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  ASSETS,
  ActivityRow,
  CelebrationRow,
  ClassSettingsRow,
  EXPLANATION_STYLES,
  ExamQuestion,
  ExamRow,
  LessonRow,
  MasteryRow,
  SMART_TIERS,
  SUBJECTS,
  SmartPracticePlan,
  StudentRow,
  SubjectKey,
  client,
  errorText,
  generateExamDraft,
  generateLessonExplanation,
  generateSmartPracticeSet,
  logActivity,
  parseQuestions,
  planSmartPractice,
  showImprovingTo,
  studentSubjects,
  topicLabel,
} from '@/lib/zaki';
import {
  AppShell,
  ConfettiBurst,
  EmptyState,
  JourneyPath,
  LoadingRows,
  MasteryPill,
  MaterialHtml,
  SectionTitle,
  SignInPanel,
  Spinner,
  SubjectBadge,
  TopicPicker,
  TutorMarkdown,
  WeeklyStreakCard,
  useAuth,
} from '@/components/zaki-ui';
import { ExamRunner, RunnerSummary, ScoreSummary } from '@/components/exam-runner';

export const STUDENT_TABS = [
  { to: '/student', label: 'My journey' },
  { to: '/student/homework', label: 'My homework' },
  { to: '/teacher', label: 'Teacher view' },
  { to: '/parent', label: 'Parent view' },
];

type ActiveRun =
  | { kind: 'exam'; exam: ExamRow; questions: ExamQuestion[]; countsTowardOfficial: boolean }
  | {
      kind: 'self_practice' | 'smart_practice' | 'lesson_practice';
      subject: SubjectKey;
      questions: ExamQuestion[];
      countsTowardOfficial: boolean;
    };

/** Which practice mode the student is currently looking at. */
type PracticeMode = 'choose' | 'free' | 'smart';

export default function Student() {
  const { state } = useAuth();
  const authed = state === 'authenticated';

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentId, setStudentId] = useState('');
  const [settings, setSettings] = useState<ClassSettingsRow | null>(null);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [mastery, setMastery] = useState<MasteryRow[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [celebrations, setCelebrations] = useState<CelebrationRow[]>([]);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [run, setRun] = useState<ActiveRun | null>(null);
  const [summary, setSummary] = useState<RunnerSummary | null>(null);

  const [practiceMode, setPracticeMode] = useState<PracticeMode>('choose');
  const [practiceSubject, setPracticeSubject] = useState<SubjectKey>('english');
  const [practiceTopic, setPracticeTopic] = useState('');
  const [buildingPractice, setBuildingPractice] = useState(false);

  const [smartSubject, setSmartSubject] = useState<SubjectKey>('english');
  const [smartPlan, setSmartPlan] = useState<SmartPracticePlan | null>(null);
  const [planningSmart, setPlanningSmart] = useState(false);
  const [buildingSmart, setBuildingSmart] = useState(false);

  const [regenerating, setRegenerating] = useState(false);
  const [styleIndex, setStyleIndex] = useState(0);
  const [liveExplanation, setLiveExplanation] = useState<Record<number, string>>({});
  const [celebrating, setCelebrating] = useState(false);

  const student = students.find((s) => String(s.id) === studentId) ?? null;

  const loadRoster = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [studentRes, settingsRes] = await Promise.all([
        client.entities.students.query({ sort: 'created_at', limit: 60 }),
        client.entities.class_settings.query({ limit: 1 }),
      ]);
      const list = (studentRes?.data?.items ?? []) as StudentRow[];
      setStudents(list);
      setSettings((settingsRes?.data?.items?.[0] ?? null) as ClassSettingsRow | null);
      if (!studentId && list.length) setStudentId(String(list[0].id));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const loadStudentData = useCallback(async () => {
    if (!student) return;
    try {
      const [examRes, masteryRes, lessonRes, celebrationRes, activityRes] = await Promise.all([
        client.entities.exams.query({
          query: { student_id: student.id },
          sort: '-created_at',
          limit: 30,
        }),
        client.entities.mastery_records.query({ query: { student_id: student.id }, limit: 100 }),
        client.entities.lessons.query({ sort: '-created_at', limit: 30 }),
        client.entities.celebrations.query({
          query: { student_id: student.id },
          sort: '-created_at',
          limit: 20,
        }),
        // Feeds the weekly streak, which only counts real practice activity.
        client.entities.activity_logs.query({
          query: { student_id: student.id },
          sort: '-created_at',
          limit: 200,
        }),
      ]);
      setActivities((activityRes?.data?.items ?? []) as ActivityRow[]);
      setExams((examRes?.data?.items ?? []) as ExamRow[]);
      setMastery((masteryRes?.data?.items ?? []) as MasteryRow[]);
      const allLessons = (lessonRes?.data?.items ?? []) as LessonRow[];
      setLessons(
        allLessons.filter((l) => l.student_id === 0 || l.student_id === student.id),
      );
      const celebs = (celebrationRes?.data?.items ?? []) as CelebrationRow[];
      setCelebrations(celebs);
      if (celebs.some((c) => !c.seen_by_student)) {
        setCelebrating(true);
        window.setTimeout(() => setCelebrating(false), 3800);
      }
      const subjects = studentSubjects(student);
      setPracticeSubject(subjects[0]);
    } catch (error) {
      toast.error(errorText(error));
    }
  }, [student]);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  const todayLesson = useMemo(() => lessons.find((l) => l.is_today) ?? null, [lessons]);
  const pendingExams = exams.filter((e) => e.status === 'sent');
  const doneExams = exams.filter((e) => e.status === 'completed');
  const improving = mastery.filter((m) => m.status !== 'mastered');
  const mastered = mastery.filter((m) => m.status === 'mastered');
  const canSeeImproving = showImprovingTo(student, settings);

  /** Regenerate the lesson explanation in a different style. */
  const regenerate = useCallback(
    async (lesson: LessonRow) => {
      setRegenerating(true);
      const nextIndex = (styleIndex + 1) % EXPLANATION_STYLES.length;
      try {
        const text = await generateLessonExplanation({
          subject: lesson.subject,
          topic: lesson.topic ? topicLabel(lesson.topic) : 'this lesson',
          grade: student?.grade,
          styleId: EXPLANATION_STYLES[nextIndex].id,
          materialText: lesson.material_html?.replace(/<[^>]+>/g, ' ').trim() || undefined,
        });
        setLiveExplanation((prev) => ({ ...prev, [lesson.id]: text }));
        setStyleIndex(nextIndex);
        const nextCount = (lesson.regen_count ?? 0) + 1;
        await client.entities.lessons.update({
          id: String(lesson.id),
          data: { regen_count: nextCount, explanation_style: EXPLANATION_STYLES[nextIndex].id },
        });
        setLessons((prev) =>
          prev.map((l) => (l.id === lesson.id ? { ...l, regen_count: nextCount } : l)),
        );
        if (student) {
          await logActivity({
            student_id: student.id,
            subject: lesson.subject,
            topic: lesson.topic,
            kind: 'lesson',
            detail: `Asked for the ${EXPLANATION_STYLES[nextIndex].label.toLowerCase()} explanation`,
            minutes: 5,
            regenerations: nextCount,
          });
        }
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setRegenerating(false);
      }
    },
    [student, styleIndex],
  );

  const startExam = useCallback((exam: ExamRow) => {
    const questions = parseQuestions(exam.current_version);
    if (!questions.length) {
      toast.error('This exam has no questions saved yet.');
      return;
    }
    setSummary(null);
    setRun({ kind: 'exam', exam, questions, countsTowardOfficial: true });
  }, []);

  const startLessonPractice = useCallback((lesson: LessonRow) => {
    const questions = parseQuestions(lesson.practice_set);
    if (!questions.length) {
      toast.error('No practice set attached to this lesson.');
      return;
    }
    setSummary(null);
    setRun({
      kind: 'lesson_practice',
      subject: lesson.subject,
      questions,
      // Today's-lesson practice counts toward real mastery stats.
      countsTowardOfficial: lesson.applies_to_mastery !== false,
    });
  }, []);

  /** Self-directed practice: student picks any topic, any time. */
  const startSelfPractice = useCallback(async () => {
    if (!student) return;
    if (!practiceTopic) {
      toast.error('Pick a topic you want to practise.');
      return;
    }
    setBuildingPractice(true);
    try {
      const weak = improving
        .filter((m) => m.topic === practiceTopic && m.last_concept_missed)
        .map((m) => m.last_concept_missed as string);
      const questions = await generateExamDraft({
        student,
        subject: practiceSubject,
        focusTopics: [practiceTopic],
        questionCount: 4,
        weakConcepts: weak,
        hasHistory: weak.length > 0,
        startingPoint: student.starting_point,
      });
      setSummary(null);
      setRun({
        kind: 'self_practice',
        subject: practiceSubject,
        questions,
        countsTowardOfficial: true,
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBuildingPractice(false);
    }
  }, [improving, practiceSubject, practiceTopic, student]);

  /**
   * Smart Practice: the student picks nothing. Zaki lays out the order, opening
   * on material they already handle and only easing toward the weaker area at
   * the end, so they are never dropped straight onto their toughest spot.
   */
  const buildSmartPlan = useCallback(
    async (subject: SubjectKey) => {
      if (!student) return;
      setSmartSubject(subject);
      setSmartPlan(null);
      setPlanningSmart(true);
      try {
        const plan = await planSmartPractice({ student, subject, mastery });
        if (!plan.steps.length) {
          toast.error('Zaki needs a little more of your history before it can plan an order.');
          return;
        }
        setSmartPlan(plan);
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setPlanningSmart(false);
      }
    },
    [mastery, student],
  );

  const startSmartPractice = useCallback(async () => {
    if (!student || !smartPlan?.steps.length) return;
    setBuildingSmart(true);
    try {
      const questions = await generateSmartPracticeSet({
        student,
        subject: smartSubject,
        steps: smartPlan.steps,
        mastery,
      });
      setSummary(null);
      setRun({
        kind: 'smart_practice',
        subject: smartSubject,
        questions,
        countsTowardOfficial: true,
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBuildingSmart(false);
    }
  }, [mastery, smartPlan, smartSubject, student]);

  const finishRun = useCallback(
    async (result: RunnerSummary) => {
      setRun(null);
      setSummary(result);
      await loadStudentData();
    },
    [loadStudentData],
  );

  const markCelebrationsSeen = useCallback(async () => {
    const unseen = celebrations.filter((c) => !c.seen_by_student);
    try {
      await Promise.all(
        unseen.map((c) =>
          client.entities.celebrations.update({
            id: String(c.id),
            data: { seen_by_student: true },
          }),
        ),
      );
      setCelebrations((prev) => prev.map((c) => ({ ...c, seen_by_student: true })));
    } catch (error) {
      toast.error(errorText(error));
    }
  }, [celebrations]);

  if (state === 'loading' || loading) {
    return (
      <AppShell tabs={STUDENT_TABS} roleLabel="Student">
        <LoadingRows rows={4} />
      </AppShell>
    );
  }

  if (!authed) {
    return (
      <AppShell tabs={STUDENT_TABS} roleLabel="Student">
        <SignInPanel blurb="Sign in and pick your name to see today's lesson and your own journey." />
      </AppShell>
    );
  }

  if (!students.length) {
    return (
      <AppShell tabs={STUDENT_TABS} roleLabel="Student">
        <EmptyState
          title="No student profiles yet"
          body="A teacher or parent creates the profile first. Ask them to add you, then come back here."
        />
      </AppShell>
    );
  }

  if (run && student) {
    return (
      <AppShell tabs={STUDENT_TABS} roleLabel="Student">
        <div className="mx-auto max-w-3xl space-y-4">
          <Button
            variant="ghost"
            onClick={() => setRun(null)}
            className="text-muted-foreground"
          >
            Leave for now
          </Button>
          <ExamRunner
            student={student}
            settings={settings}
            subject={run.kind === 'exam' ? run.exam.subject : run.subject}
            questions={run.questions}
            examId={run.kind === 'exam' ? run.exam.id : undefined}
            mode={run.kind === 'exam' ? 'exam' : run.kind}
            countsTowardOfficial={run.countsTowardOfficial}
            onFinish={finishRun}
          />
        </div>
      </AppShell>
    );
  }

  const unseenCelebrations = celebrations.filter((c) => !c.seen_by_student);

  return (
    <AppShell tabs={STUDENT_TABS} roleLabel="Student">
      {celebrating && <ConfettiBurst />}

      <div className="space-y-6">
        {/* Who am I */}
        <Card className="rounded-3xl border-2">
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-secondary text-2xl">
              {student?.avatar || '🙂'}
            </span>
            <div className="min-w-[10rem] flex-1">
              <h1 className="font-display text-2xl">Hi {student?.name ?? 'there'}</h1>
              <p className="text-sm text-muted-foreground">
                You are only ever measured against your own last try.
              </p>
            </div>
            <div className="min-w-44">
              <Label className="text-xs">Signed in as</Label>
              <Select value={studentId} onValueChange={setStudentId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.avatar} {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <img
              src={ASSETS.mascot}
              alt=""
              aria-hidden
              className="hidden h-16 w-16 animate-gentle-float object-contain sm:block"
            />
          </CardContent>
        </Card>

        {unseenCelebrations.length > 0 && (
          <Card className="rounded-3xl border-2 border-accent-foreground/40 bg-accent/60 animate-pop-in">
            <CardContent className="flex flex-wrap items-center gap-4 p-5">
              <img
                src={ASSETS.masteryBadge}
                alt=""
                aria-hidden
                className="h-16 w-16 object-contain"
              />
              <div className="min-w-[12rem] flex-1">
                <h3 className="font-display text-lg font-bold text-accent-foreground">
                  Someone is cheering for you
                </h3>
                {unseenCelebrations.slice(0, 3).map((c) => (
                  <p key={c.id} className="mt-1 text-sm font-medium text-accent-foreground">
                    {c.message}
                  </p>
                ))}
              </div>
              <Button onClick={markCelebrationsSeen}>
                <PartyPopper className="mr-1.5 h-4 w-4" /> Thanks!
              </Button>
            </CardContent>
          </Card>
        )}

        {summary && (
          <ScoreSummary summary={summary} onDone={() => setSummary(null)} doneLabel="Back to my journey" />
        )}

        <Tabs defaultValue="today">
          <TabsList className="flex-wrap">
            <TabsTrigger value="today">Today</TabsTrigger>
            <TabsTrigger value="journey">My journey</TabsTrigger>
            <TabsTrigger value="practice">Practice</TabsTrigger>
          </TabsList>

          {/* Today's lesson and assigned exams */}
          <TabsContent value="today" className="mt-5 space-y-5">
            {todayLesson ? (
              <Card className="rounded-3xl border-2 border-primary/25">
                <CardContent className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <SubjectBadge subject={todayLesson.subject} size="sm" />
                    <h2 className="font-display text-xl">
                      {todayLesson.topic ? topicLabel(todayLesson.topic) : "Today's material"}
                    </h2>
                    <Badge variant="secondary" className="rounded-full text-[11px]">
                      taught in class today
                    </Badge>
                  </div>

                  {todayLesson.material_html && (
                    <MaterialHtml html={todayLesson.material_html} />
                  )}

                  <div className="rounded-2xl bg-primary/5 p-4">
                    {regenerating ? (
                      <Spinner label="Zaki is trying a different angle..." />
                    ) : (
                      <TutorMarkdown
                        text={liveExplanation[todayLesson.id] ?? todayLesson.explanation ?? ''}
                        rtl={SUBJECTS[todayLesson.subject].rtl}
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <Button onClick={() => startLessonPractice(todayLesson)}>
                      <Play className="mr-1.5 h-4 w-4" /> Practise this lesson
                    </Button>
                    <Button
                      variant="outline"
                      className="!bg-transparent hover:!bg-transparent"
                      onClick={() => regenerate(todayLesson)}
                      disabled={regenerating}
                    >
                      <RefreshCw className="mr-1.5 h-4 w-4" /> Explain it differently
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {EXPLANATION_STYLES.length} styles available · asked{' '}
                      {todayLesson.regen_count ?? 0}x so far
                    </span>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <EmptyState
                title="No lesson flagged for today"
                body="When your teacher marks what you covered in class, Zaki's companion explanation shows up right here."
              />
            )}

            <section>
              <SectionTitle title="Waiting for you" />
              {pendingExams.length === 0 ? (
                <EmptyState
                  title="Nothing assigned right now"
                  body="You can still practise any topic you like from the Practise anything tab."
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {pendingExams.map((exam) => (
                    <Card key={exam.id} className="rounded-3xl border-2">
                      <CardContent className="space-y-3 p-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <SubjectBadge subject={exam.subject} size="sm" />
                          {exam.delivery === 'print' && (
                            <Badge variant="secondary" className="rounded-full text-[11px]">
                              paper copy
                            </Badge>
                          )}
                        </div>
                        <p className="font-display font-bold">{exam.title}</p>
                        <p className="tabular text-sm text-muted-foreground">
                          {exam.total} questions
                        </p>
                        <Button onClick={() => startExam(exam)} className="w-full">
                          <BookOpen className="mr-1.5 h-4 w-4" /> Start
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </TabsContent>

          {/* Journey */}
          <TabsContent value="journey" className="mt-5 space-y-5">
            <WeeklyStreakCard activities={activities} />

            <div className="grid gap-3 sm:grid-cols-3">
              <Card className="rounded-3xl border-2 bg-mastered/5">
                <CardContent className="p-5 text-center">
                  <p className="tabular font-display text-3xl font-bold text-mastered">
                    {mastered.length}
                  </p>
                  <p className="text-sm font-semibold text-muted-foreground">Topics mastered</p>
                </CardContent>
              </Card>
              <Card className="rounded-3xl border-2 bg-improving/5">
                <CardContent className="p-5 text-center">
                  <p className="tabular font-display text-3xl font-bold text-improving">
                    {improving.length}
                  </p>
                  <p className="text-sm font-semibold text-muted-foreground">Still improving</p>
                </CardContent>
              </Card>
              <Card className="rounded-3xl border-2">
                <CardContent className="p-5 text-center">
                  <p className="tabular font-display text-3xl font-bold">{doneExams.length}</p>
                  <p className="text-sm font-semibold text-muted-foreground">Exams finished</p>
                </CardContent>
              </Card>
            </div>

            {mastery.length === 0 ? (
              <EmptyState
                title="Your journey starts on your first question"
                body="Every topic you touch becomes a step on this path, measured against your own earlier tries."
              />
            ) : (
              <Card className="rounded-3xl border-2">
                <CardContent className="p-5">
                  <SectionTitle title="Your path" hint="Compared only with your own past tries." />
                  <JourneyPath records={[...mastered, ...improving]} />
                </CardContent>
              </Card>
            )}

            {canSeeImproving && improving.length > 0 && (
              <Card className="rounded-3xl border-2 border-improving/40 bg-improving/5">
                <CardContent className="space-y-2.5 p-5">
                  <h3 className="font-display text-base font-bold">
                    What you are still working on
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Nothing here is a failure. These are just the ones that need another go.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {improving.map((record) => (
                      <button
                        key={record.id}
                        type="button"
                        onClick={() => {
                          setPracticeMode('free');
                          setPracticeSubject((record.subject as SubjectKey) ?? 'english');
                          setPracticeTopic(record.topic ?? '');
                          toast.success('Loaded into free practice, where you pick the topic.');
                        }}
                        className="rounded-full border-2 border-improving/40 bg-card px-3 py-1.5 text-sm font-semibold transition-transform duration-150 ease-out-quart active:scale-95"
                      >
                        {topicLabel(record.topic ?? '')}
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {!canSeeImproving && (
              <p className="rounded-2xl bg-secondary/60 p-4 text-sm text-muted-foreground">
                Your teacher is keeping the still-improving list on their side for now.
              </p>
            )}
          </TabsContent>

          {/* Two practice modes, side by side. Neither replaces the other. */}
          <TabsContent value="practice" className="mt-5 space-y-5">
            {practiceMode === 'choose' && (
              <>
                <SectionTitle
                  title="How do you want to practise today?"
                  hint="Both count toward your own mastery, and both are only ever measured against your own past tries."
                />
                <div className="grid gap-4 md:grid-cols-2">
                  {/* Mode 1: free practice, unchanged behaviour. */}
                  <Card className="rounded-3xl border-2 transition-transform duration-200 ease-out-quart hover:md:-translate-y-1">
                    <CardContent className="flex h-full flex-col gap-3 p-5">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary">
                        <Compass className="h-6 w-6 text-primary" />
                      </span>
                      <h3 className="font-display text-xl">Free practice</h3>
                      <p className="text-sm text-muted-foreground">
                        You are in charge. Pick any subject and any topic you feel like working on,
                        whenever you want.
                      </p>
                      <ul className="space-y-1.5 text-sm text-muted-foreground">
                        <li>· You choose the topic</li>
                        <li>· Good for something you want to nail down</li>
                      </ul>
                      <Button
                        className="mt-auto w-full"
                        onClick={() => setPracticeMode('free')}
                      >
                        I&apos;ll pick the topic <ArrowRight className="ml-1.5 h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Mode 2: smart practice, Zaki sequences the session. */}
                  <Card className="rounded-3xl border-2 border-primary/35 bg-primary/5 transition-transform duration-200 ease-out-quart hover:md:-translate-y-1">
                    <CardContent className="flex h-full flex-col gap-3 p-5">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15">
                        <Wand2 className="h-6 w-6 text-primary" />
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl">Smart Practice</h3>
                        <Badge className="rounded-full bg-primary text-[11px] text-primary-foreground">
                          Zaki plans the order
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        You do not choose anything. Zaki starts you on something you already handle
                        well, then eases into the trickier bits once you are warmed up.
                      </p>
                      <ul className="space-y-1.5 text-sm text-muted-foreground">
                        <li>· Opens on a win, never on your hardest spot</li>
                        <li>· Works toward what you are still building</li>
                      </ul>
                      <Button
                        className="mt-auto w-full"
                        onClick={() => {
                          setPracticeMode('smart');
                          const first = studentSubjects(student)[0];
                          buildSmartPlan(smartPlan ? smartSubject : first);
                        }}
                      >
                        Let Zaki choose <ArrowRight className="ml-1.5 h-4 w-4" />
                      </Button>
                    </CardContent>
                  </Card>
                </div>

                {mastered.some((m) => m.mastered_via_self_practice) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-secondary/60 p-4">
                    <MasteryPill status="mastered" />
                    <p className="text-sm text-muted-foreground">
                      You mastered these entirely on your own:{' '}
                      {mastered
                        .filter((m) => m.mastered_via_self_practice)
                        .map((m) => topicLabel(m.topic ?? ''))
                        .join(', ')}
                    </p>
                  </div>
                )}
              </>
            )}

            {practiceMode === 'free' && (
              <Card className="rounded-3xl border-2">
                <CardContent className="space-y-4 p-5">
                  <Button
                    variant="ghost"
                    className="-ml-2 text-muted-foreground"
                    onClick={() => setPracticeMode('choose')}
                  >
                    Both practice modes
                  </Button>
                  <SectionTitle
                    title="Free practice — you pick the topic"
                    hint="Practise anything, any time. Results still count toward your own mastery, and your teacher will see it was your own idea."
                  />
                  <div className="flex flex-wrap gap-2">
                    {studentSubjects(student).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setPracticeSubject(key);
                          setPracticeTopic('');
                        }}
                        className={cn(
                          'rounded-full border px-3.5 py-1.5 text-sm font-bold transition-all duration-150 ease-out-quart',
                          practiceSubject === key
                            ? `${SUBJECTS[key].bg} border-transparent text-white`
                            : 'border-border bg-card',
                        )}
                      >
                        {SUBJECTS[key].emoji} {SUBJECTS[key].label}
                      </button>
                    ))}
                  </div>
                  <TopicPicker
                    subject={practiceSubject}
                    value={practiceTopic}
                    onChange={setPracticeTopic}
                  />
                  <Button size="lg" onClick={startSelfPractice} disabled={buildingPractice}>
                    {buildingPractice ? (
                      <Spinner label="Building your practice set..." />
                    ) : (
                      <>
                        <Sparkles className="mr-1.5 h-4 w-4" /> Start practising
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            )}

            {practiceMode === 'smart' && (
              <Card className="rounded-3xl border-2 border-primary/35">
                <CardContent className="space-y-4 p-5">
                  <Button
                    variant="ghost"
                    className="-ml-2 text-muted-foreground"
                    onClick={() => setPracticeMode('choose')}
                  >
                    Both practice modes
                  </Button>
                  <SectionTitle
                    title="Smart Practice — Zaki sets the order"
                    hint="Zaki opens on something you already handle well and works gradually toward what you are still building. You are never dropped straight onto your hardest spot."
                  />

                  <div className="flex flex-wrap gap-2">
                    {studentSubjects(student).map((key) => (
                      <button
                        key={key}
                        type="button"
                        disabled={planningSmart || buildingSmart}
                        onClick={() => buildSmartPlan(key)}
                        className={cn(
                          'rounded-full border px-3.5 py-1.5 text-sm font-bold transition-all duration-150 ease-out-quart disabled:opacity-60',
                          smartSubject === key
                            ? `${SUBJECTS[key].bg} border-transparent text-white`
                            : 'border-border bg-card',
                        )}
                      >
                        {SUBJECTS[key].emoji} {SUBJECTS[key].label}
                      </button>
                    ))}
                  </div>

                  {planningSmart ? (
                    <div className="rounded-2xl border border-primary/25 bg-primary/5 p-5">
                      <Spinner label="Zaki is working out a good order for you..." />
                    </div>
                  ) : smartPlan ? (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4">
                        <img
                          src={ASSETS.mascot}
                          alt=""
                          aria-hidden
                          className="h-10 w-10 shrink-0 object-contain"
                        />
                        <p className="min-w-[12rem] flex-1 text-sm font-medium text-foreground">
                          {smartPlan.opening}
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2">
                          <ListOrdered className="h-4 w-4 text-primary" />
                          <p className="font-display text-sm font-bold">
                            Your order for this round
                          </p>
                        </div>
                        {smartPlan.steps.map((step, i) => (
                          <div
                            key={step.topic_id}
                            className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-border bg-card p-4"
                          >
                            <span className="tabular flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary font-display font-bold">
                              {i + 1}
                            </span>
                            <div className="min-w-[10rem] flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-display font-bold">
                                  {topicLabel(step.topic_id)}
                                </p>
                                <Badge
                                  variant="secondary"
                                  className="rounded-full text-[11px]"
                                >
                                  {SMART_TIERS[step.tier].label}
                                </Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">{step.reason}</p>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <Button size="lg" onClick={startSmartPractice} disabled={buildingSmart}>
                          {buildingSmart ? (
                            <Spinner label="Zaki is writing your questions..." />
                          ) : (
                            <>
                              <Play className="mr-1.5 h-4 w-4" /> Start with step 1
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          className="!bg-transparent hover:!bg-transparent"
                          onClick={() => buildSmartPlan(smartSubject)}
                          disabled={buildingSmart}
                        >
                          <RefreshCw className="mr-1.5 h-4 w-4" /> Plan a different order
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <EmptyState
                      title="Pick a subject and Zaki will plan the order"
                      body="Zaki looks at your own record in that subject, finds a comfortable place to start, and builds up from there."
                    />
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}