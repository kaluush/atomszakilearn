/**
 * Full per-student view for the teacher.
 *
 * Everything about one child in one place: exam history with both versions,
 * strengths and still-improving topics, what differs from the class defaults,
 * the practice timeline, and effort in class versus effort at home.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Clock,
  Eye,
  EyeOff,
  History,
  Home,
  RefreshCw,
  Repeat,
  School,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { cn } from '@/lib/utils';
import {
  ActivityRow,
  AttemptRow,
  CelebrationRow,
  ConceptFlag,
  ExamRow,
  LessonRow,
  MasteryRow,
  MistakeResolutionRow,
  SUBJECTS,
  StudentRow,
  buildConceptFlags,
  client,
  effectiveFocus,
  errorText,
  guidingAttemptsFor,
  loadMistakeResolutions,
  parseQuestions,
  resolveConceptFlag,
  studentSubjects,
  topicLabel,
} from '@/lib/zaki';
import { StudentMixOverride } from '@/components/homework-mix';
import {
  AppShell,
  EmptyState,
  JourneyPath,
  LoadingRows,
  MasteryPill,
  QuestionReviewItem,
  SectionTitle,
  SignInPanel,
  SubjectBadge,
  useAuth,
} from '@/components/zaki-ui';
import { TEACHER_TABS, useClassSettings } from './Teacher';

export default function TeacherStudent() {
  const { id } = useParams<{ id: string }>();
  const { state } = useAuth();
  const authed = state === 'authenticated';
  const { settings } = useClassSettings(authed);

  const [student, setStudent] = useState<StudentRow | null>(null);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [mastery, setMastery] = useState<MasteryRow[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [celebrations, setCelebrations] = useState<CelebrationRow[]>([]);
  const [resolutions, setResolutions] = useState<MistakeResolutionRow[]>([]);
  const [resolvingConcept, setResolvingConcept] = useState<string | null>(null);
  const [resolveNote, setResolveNote] = useState('');
  const [savingResolution, setSavingResolution] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!authed || !id) return;
    setLoading(true);
    try {
      const studentRes = await client.entities.students.get({ id });
      setStudent((studentRes?.data ?? null) as StudentRow | null);
      const numericId = Number(id);
      const [examRes, masteryRes, attemptRes, activityRes, lessonRes, celebrationRes] =
        await Promise.all([
          client.entities.exams.query({
            query: { student_id: numericId },
            sort: '-created_at',
            limit: 30,
          }),
          client.entities.mastery_records.query({ query: { student_id: numericId }, limit: 100 }),
          client.entities.exam_attempts.query({
            query: { student_id: numericId },
            sort: '-created_at',
            limit: 150,
          }),
          client.entities.activity_logs.query({
            query: { student_id: numericId },
            sort: '-created_at',
            limit: 80,
          }),
          client.entities.lessons.query({
            query: { student_id: numericId },
            sort: '-created_at',
            limit: 30,
          }),
          client.entities.celebrations.query({
            query: { student_id: numericId },
            sort: '-created_at',
            limit: 30,
          }),
        ]);
      setExams((examRes?.data?.items ?? []) as ExamRow[]);
      setMastery((masteryRes?.data?.items ?? []) as MasteryRow[]);
      setAttempts((attemptRes?.data?.items ?? []) as AttemptRow[]);
      setActivities((activityRes?.data?.items ?? []) as ActivityRow[]);
      setLessons((lessonRes?.data?.items ?? []) as LessonRow[]);
      setCelebrations((celebrationRes?.data?.items ?? []) as CelebrationRow[]);
      setResolutions(await loadMistakeResolutions(numericId));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [authed, id]);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Same conceptual mistake across several differently worded questions,
   * folded together with everything this teacher has already handled.
   */
  const conceptFlags = useMemo(
    () => buildConceptFlags(attempts, resolutions),
    [attempts, resolutions],
  );
  const activeFlags = useMemo(() => conceptFlags.filter((f) => f.active), [conceptFlags]);
  const handledFlags = useMemo(
    () => conceptFlags.filter((f) => !f.active && f.handledCount > 0),
    [conceptFlags],
  );

  /** Mark one flag handled in person. The recurrence history is never erased. */
  const markHandled = useCallback(
    async (flag: ConceptFlag) => {
      if (!student) return;
      setSavingResolution(true);
      try {
        await resolveConceptFlag(student.id, flag, resolveNote);
        setResolutions(await loadMistakeResolutions(student.id));
        setResolvingConcept(null);
        setResolveNote('');
        toast.success('Marked as handled. It stays in this student\u2019s quiet history.');
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setSavingResolution(false);
      }
    },
    [resolveNote, student],
  );

  /** In-class effort versus at-home self-practice effort. */
  const effortSplit = useMemo(() => {
    const inClass = activities.filter((a) => a.kind === 'in_class' || a.kind === 'exam');
    const atHome = activities.filter((a) => a.kind === 'self_practice' || a.kind === 'homework');
    const sum = (rows: ActivityRow[]) => rows.reduce((total, r) => total + (r.minutes ?? 0), 0);
    return {
      inClassSessions: inClass.length,
      inClassMinutes: sum(inClass),
      homeSessions: atHome.length,
      homeMinutes: sum(atHome),
    };
  }, [activities]);

  const regenerationTotal = useMemo(
    () => lessons.reduce((total, lesson) => total + (lesson.regen_count ?? 0), 0),
    [lessons],
  );

  /** Gaps in the routine are worth a parent check-in. */
  const routineGap = useMemo(() => {
    const days = Array.from(new Set(activities.map((a) => a.day_label).filter(Boolean)));
    if (activities.length >= 3 && days.length <= 1) {
      return 'All recorded practice sits on a single day. Worth asking at home whether the normal routine got disrupted.';
    }
    const evening = activities.filter((a) => a.time_of_day === 'evening').length;
    if (activities.length >= 4 && evening === 0) {
      return 'No evening practice recorded at all — the at-home half of the routine may have stopped.';
    }
    return null;
  }, [activities]);

  const savePatch = useCallback(
    async (patch: Partial<StudentRow>) => {
      if (!student) return;
      try {
        const res = await client.entities.students.update({
          id: String(student.id),
          data: patch,
        });
        setStudent((res?.data ?? { ...student, ...patch }) as StudentRow);
        toast.success('Saved as an individual exception for this student.');
      } catch (error) {
        toast.error(errorText(error));
      }
    },
    [student],
  );

  if (state === 'loading' || loading) {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <LoadingRows rows={4} />
      </AppShell>
    );
  }

  if (!authed) {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <SignInPanel blurb="Sign in to open this student's full record." />
      </AppShell>
    );
  }

  if (!student) {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <EmptyState
          title="Student not found"
          body="This profile may have been removed, or it belongs to another teacher's roster."
        />
      </AppShell>
    );
  }

  const focus = effectiveFocus(student, settings);
  const mastered = mastery.filter((m) => m.status === 'mastered');
  const improving = mastery.filter((m) => m.status !== 'mastered');

  return (
    <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start gap-4 rounded-3xl border-2 border-border bg-card p-5">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-secondary text-3xl">
            {student.avatar || '🙂'}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl">{student.name}</h1>
            <p className="text-sm text-muted-foreground">
              Grade {student.grade || '—'} · username {student.login_username || '—'}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {studentSubjects(student).map((key) => (
                <SubjectBadge key={key} subject={key} size="sm" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-mastered/10 px-4 py-2.5">
              <p className="tabular font-display text-xl font-bold text-mastered">
                {mastered.length}
              </p>
              <p className="text-[11px] font-semibold text-muted-foreground">Mastered</p>
            </div>
            <div className="rounded-2xl bg-improving/10 px-4 py-2.5">
              <p className="tabular font-display text-xl font-bold text-improving">
                {improving.length}
              </p>
              <p className="text-[11px] font-semibold text-muted-foreground">Improving</p>
            </div>
            <div className="rounded-2xl bg-secondary px-4 py-2.5">
              <p className="tabular font-display text-xl font-bold">{exams.length}</p>
              <p className="text-[11px] font-semibold text-muted-foreground">Exams</p>
            </div>
          </div>
        </div>

        {activeFlags.length > 0 && (
          <div className="space-y-3 rounded-3xl border-2 border-destructive/30 bg-destructive/10 p-5">
            <div className="flex gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
              <div>
                <h3 className="font-display text-base font-bold">Step in personally</h3>
                <p className="mt-1 text-sm">
                  {student.name} has missed the same underlying idea across several differently
                  worded questions. Zaki has stopped trying to fix these on its own, and the student
                  has not been told about it.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {activeFlags.map((flag) => (
                <div key={flag.concept} className="rounded-2xl border-2 border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">{flag.concept}</span>
                    {flag.occurrence > 1 && (
                      <Badge className="rounded-full bg-improving text-white text-[11px]">
                        <Repeat className="mr-1 h-3 w-3" aria-hidden />
                        Came back — flag #{flag.occurrence}
                      </Badge>
                    )}
                    <span className="tabular text-xs font-semibold text-muted-foreground">
                      {flag.missesSinceHandled} missed since last handled · {flag.totalMisses} in
                      total
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="ml-auto !bg-transparent hover:!bg-transparent"
                      onClick={() =>
                        setResolvingConcept(
                          resolvingConcept === flag.concept ? null : flag.concept,
                        )
                      }
                    >
                      <Check className="mr-1.5 h-4 w-4" />
                      {resolvingConcept === flag.concept ? 'Cancel' : 'Resolved'}
                    </Button>
                  </div>

                  {flag.handledCount > 0 && (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      You handled this {flag.handledCount === 1 ? 'once' : `${flag.handledCount} times`}{' '}
                      before
                      {flag.lastNote ? ` — last note: ${flag.lastNote}` : ''}.
                    </p>
                  )}

                  {resolvingConcept === flag.concept && (
                    <div className="mt-3 space-y-2">
                      <Label htmlFor={`note-${flag.concept}`}>
                        How did you address it? (optional, teacher-only)
                      </Label>
                      <Input
                        id={`note-${flag.concept}`}
                        value={resolveNote}
                        onChange={(e) => setResolveNote(e.target.value)}
                        placeholder="Sat with her and reworked it on the board"
                      />
                      <Button
                        size="sm"
                        disabled={savingResolution}
                        onClick={() => markHandled(flag)}
                      >
                        {savingResolution ? 'Saving...' : 'Mark as handled'}
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        This clears the alert but keeps the history. If the same idea comes back it
                        returns as a recurrence, not a fresh count.
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {handledFlags.length > 0 && (
          <div className="rounded-3xl border-2 border-border bg-secondary/40 p-5">
            <h3 className="flex items-center gap-2 font-display text-base font-bold">
              <History className="h-4 w-4" /> Quietly handled before
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Kept on record so a returning idea is recognised as a recurrence.
            </p>
            <ul className="mt-2.5 space-y-1.5 text-sm">
              {handledFlags.map((flag) => (
                <li key={flag.concept} className="flex flex-wrap items-center gap-2">
                  <Check className="h-3.5 w-3.5 shrink-0 text-mastered" aria-hidden />
                  <span className="font-semibold">{flag.concept}</span>
                  <span className="tabular text-xs text-muted-foreground">
                    handled {flag.handledCount}×{' '}
                    {flag.missesSinceHandled > 0
                      ? `· ${flag.missesSinceHandled} new slip${flag.missesSinceHandled === 1 ? '' : 's'} since`
                      : '· quiet since'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Tabs defaultValue="progress">
          <TabsList className="flex-wrap">
            <TabsTrigger value="progress">Progress</TabsTrigger>
            <TabsTrigger value="exams">Exams</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="differences">Vs. class</TabsTrigger>
          </TabsList>

          {/* Progress */}
          <TabsContent value="progress" className="mt-5 space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="rounded-3xl border-2 sm:col-span-2">
                <CardContent className="p-5">
                  <SectionTitle
                    title="Own journey"
                    hint="Every bar is this student measured against their own earlier attempts."
                  />
                  {mastery.length ? (
                    <JourneyPath records={[...mastered, ...improving]} />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No topics tracked yet. Send an exam or flag today's lesson to get started.
                    </p>
                  )}
                </CardContent>
              </Card>

              <div className="space-y-4">
                <Card className="rounded-3xl border-2">
                  <CardContent className="space-y-2.5 p-5">
                    <h3 className="font-display text-base font-bold">Effort, in class vs. at home</h3>
                    <div className="space-y-2.5">
                      <div>
                        <div className="flex items-center gap-2 text-sm">
                          <School className="h-4 w-4 text-primary" />
                          <span className="font-semibold">In class</span>
                          <span className="tabular ml-auto text-muted-foreground">
                            {effortSplit.inClassSessions} sessions · {effortSplit.inClassMinutes} min
                          </span>
                        </div>
                        <Progress
                          value={
                            effortSplit.inClassMinutes + effortSplit.homeMinutes
                              ? (effortSplit.inClassMinutes /
                                  (effortSplit.inClassMinutes + effortSplit.homeMinutes)) *
                                100
                              : 0
                          }
                          className="mt-1.5 h-2.5"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 text-sm">
                          <Home className="h-4 w-4 text-subject-math" />
                          <span className="font-semibold">At home</span>
                          <span className="tabular ml-auto text-muted-foreground">
                            {effortSplit.homeSessions} sessions · {effortSplit.homeMinutes} min
                          </span>
                        </div>
                        <Progress
                          value={
                            effortSplit.inClassMinutes + effortSplit.homeMinutes
                              ? (effortSplit.homeMinutes /
                                  (effortSplit.inClassMinutes + effortSplit.homeMinutes)) *
                                100
                              : 0
                          }
                          className="mt-1.5 h-2.5"
                        />
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      A fairer read on struggling-but-trying versus capable-but-not-practising.
                    </p>
                  </CardContent>
                </Card>

                <Card className="rounded-3xl border-2">
                  <CardContent className="space-y-2 p-5">
                    <h3 className="flex items-center gap-2 font-display text-base font-bold">
                      <RefreshCw className="h-4 w-4" /> Explanation regenerations
                    </h3>
                    <p className="tabular font-display text-3xl font-bold text-primary">
                      {regenerationTotal}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {regenerationTotal >= 3
                        ? 'High effort without the idea landing. Worth a personal follow-up.'
                        : 'Low so far — explanations seem to be landing.'}
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>

            {mastered.some((m) => m.mastered_via_self_practice) && (
              <Card className="rounded-3xl border-2 border-primary/25 bg-primary/5">
                <CardContent className="flex flex-wrap items-center gap-3 p-5">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <p className="text-sm font-semibold">Mastered through self-practice:</p>
                  <div className="flex flex-wrap gap-2">
                    {mastered
                      .filter((m) => m.mastered_via_self_practice)
                      .map((m) => (
                        <Badge key={m.id} className="rounded-full">
                          {topicLabel(m.topic ?? '')}
                        </Badge>
                      ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {celebrations.length > 0 && (
              <Card className="rounded-3xl border-2">
                <CardContent className="space-y-2.5 p-5">
                  <h3 className="font-display text-base font-bold">Celebrations sent</h3>
                  {celebrations.slice(0, 5).map((c) => (
                    <div key={c.id} className="rounded-2xl bg-accent/40 p-3 text-sm">
                      <span className="font-semibold capitalize">{c.from_role}</span>
                      {c.topic ? ` · ${topicLabel(c.topic)}` : ''} — {c.message}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Exams with both versions */}
          <TabsContent value="exams" className="mt-5">
            {exams.length === 0 ? (
              <EmptyState
                title="No exams yet"
                body="Draft one from this student's own history and it will show up here with full version history."
              />
            ) : (
              <Accordion type="single" collapsible className="space-y-3">
                {exams.map((exam) => {
                  const aiQuestions = parseQuestions(exam.ai_version);
                  const finalQuestions = parseQuestions(exam.current_version);
                  return (
                    <AccordionItem
                      key={exam.id}
                      value={String(exam.id)}
                      className="rounded-3xl border-2 border-border bg-card px-5"
                    >
                      <AccordionTrigger className="hover:no-underline">
                        <div className="flex flex-1 flex-wrap items-center gap-2 pr-3 text-left">
                          <span className="font-display font-bold">{exam.title}</span>
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            {exam.status}
                          </Badge>
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            {exam.delivery === 'print' ? 'printed paper' : 'in app'}
                          </Badge>
                          {exam.edited_by_teacher ? (
                            <Badge className="rounded-full text-[11px]">Teacher edited</Badge>
                          ) : (
                            <Badge variant="secondary" className="rounded-full text-[11px]">
                              As Zaki drafted
                            </Badge>
                          )}
                          {exam.status === 'completed' && (
                            <span className="tabular ml-auto text-sm font-bold">
                              {exam.score}/{exam.total}
                            </span>
                          )}
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-4 pb-5">
                        <p className="text-xs text-muted-foreground">{exam.version_note}</p>
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2 rounded-2xl bg-secondary/50 p-4">
                            <h4 className="flex items-center gap-1.5 font-display text-sm font-bold">
                              <History className="h-4 w-4" /> Zaki's original draft
                            </h4>
                            {aiQuestions.length ? (
                              <ol className="space-y-2">
                                {aiQuestions.map((q, qi) => (
                                  <QuestionReviewItem
                                    key={q.id}
                                    index={qi + 1}
                                    passage={q.passage}
                                    prompt={q.prompt}
                                    choices={q.choices}
                                    rtl={SUBJECTS[exam.subject]?.rtl}
                                  />
                                ))}
                              </ol>
                            ) : (
                              <p className="text-sm text-muted-foreground">Not recorded.</p>
                            )}
                          </div>
                          <div className="space-y-2 rounded-2xl bg-primary/5 p-4">
                            <h4 className="font-display text-sm font-bold">What went out</h4>
                            {finalQuestions.length ? (
                              <ol className="space-y-2">
                                {finalQuestions.map((q, qi) => (
                                  <QuestionReviewItem
                                    key={q.id}
                                    index={qi + 1}
                                    passage={q.passage}
                                    prompt={q.prompt}
                                    choices={q.choices}
                                    rtl={SUBJECTS[exam.subject]?.rtl}
                                  />
                                ))}
                              </ol>
                            ) : (
                              <p className="text-sm text-muted-foreground">Not recorded.</p>
                            )}
                          </div>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            )}
          </TabsContent>

          {/* Practice timeline — teacher only */}
          <TabsContent value="timeline" className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-secondary/60 p-4">
              <EyeOff className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                This detailed timeline is teacher-only. Parents see a plain-language summary instead.
              </p>
            </div>

            {routineGap && (
              <div className="flex gap-2.5 rounded-2xl border-2 border-improving/40 bg-improving/10 p-4">
                <Clock className="mt-0.5 h-4.5 w-4.5 shrink-0 text-improving" />
                <p className="text-sm font-medium">{routineGap}</p>
              </div>
            )}

            {activities.length === 0 ? (
              <EmptyState
                title="Nothing logged yet"
                body="Once this student takes an exam or practises on their own, each session lands here with the day and rough time."
              />
            ) : (
              <Card className="rounded-3xl border-2">
                <CardContent className="divide-y divide-border p-0">
                  {activities.map((activity) => (
                    <div key={activity.id} className="flex flex-wrap items-center gap-3 p-4">
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-white',
                          activity.kind === 'self_practice'
                            ? 'bg-subject-math'
                            : activity.kind === 'homework'
                              ? 'bg-subject-arabic'
                              : 'bg-primary',
                        )}
                      >
                        {activity.kind === 'self_practice' ? (
                          <Home className="h-4 w-4" />
                        ) : (
                          <School className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {activity.topic ? topicLabel(activity.topic) : 'General practice'}
                          <span className="ml-2 font-normal text-muted-foreground">
                            {activity.kind === 'self_practice'
                              ? 'self-practice'
                              : activity.kind === 'homework'
                                ? 'homework'
                                : activity.kind === 'exam'
                                  ? 'exam'
                                  : 'in class'}
                          </span>
                        </p>
                        {activity.detail && (
                          <p className="text-xs text-muted-foreground">{activity.detail}</p>
                        )}
                      </div>
                      <span className="tabular ml-auto text-xs font-semibold text-muted-foreground">
                        {activity.day_label} · {activity.time_of_day} {activity.clock}
                        {activity.minutes ? ` · ${activity.minutes} min` : ''}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* What is different for this student */}
          <TabsContent value="differences" className="mt-5 space-y-4">
            <Card className="rounded-3xl border-2">
              <CardContent className="space-y-4 p-5">
                <SectionTitle
                  title="Different from the class"
                  hint="Class defaults are inherited. Anything below is an exception layered on top for this student only."
                />

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 rounded-2xl bg-secondary/50 p-4">
                    <h4 className="font-display text-sm font-bold">Inherited from the class</h4>
                    {focus.classDefaults.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {focus.classDefaults.map((topicId) => (
                          <Badge key={topicId} variant="secondary" className="rounded-full">
                            {topicLabel(topicId)}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No class-wide focus topics set yet.
                      </p>
                    )}
                  </div>
                  <div className="space-y-2 rounded-2xl bg-accent/40 p-4">
                    <h4 className="font-display text-sm font-bold">This student's exceptions</h4>
                    {focus.exceptions.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {focus.exceptions.map((topicId) => (
                          <Badge key={topicId} className="rounded-full">
                            {topicLabel(topicId)}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Following class defaults only.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="student-guiding">Guiding questions before Zaki explains</Label>
                    <Input
                      id="student-guiding"
                      type="number"
                      min={0}
                      max={5}
                      value={student.guiding_attempts ?? 0}
                      onChange={(e) => savePatch({ guiding_attempts: Number(e.target.value) || 0 })}
                      className="tabular"
                    />
                    <p className="text-xs text-muted-foreground">
                      0 follows the class setting. Currently effective:{' '}
                      {guidingAttemptsFor(student, settings)}.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label>Show the still-improving list to this student</Label>
                    <Select
                      value={student.show_improving || 'inherit'}
                      onValueChange={(value) => savePatch({ show_improving: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="inherit">Follow the class setting</SelectItem>
                        <SelectItem value="show">Always show</SelectItem>
                        <SelectItem value="hide">Hide from this student</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Eye className="h-3.5 w-3.5" /> Weak areas are not hidden from students by
                      default.
                    </p>
                  </div>
                </div>

                <StudentMixOverride student={student} settings={settings} onSave={savePatch} />

                {student.starting_point && (
                  <div className="rounded-2xl bg-secondary/50 p-4">
                    <h4 className="font-display text-sm font-bold">Starting point you gave Zaki</h4>
                    <p className="mt-1 text-sm text-muted-foreground">{student.starting_point}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {improving.length > 0 && (
              <Card className="rounded-3xl border-2">
                <CardContent className="space-y-2.5 p-5">
                  <h3 className="font-display text-base font-bold">Still improving</h3>
                  {improving.map((record) => (
                    <div
                      key={record.id}
                      className="flex flex-wrap items-center gap-2 rounded-2xl bg-improving/10 p-3"
                    >
                      <span className="text-sm font-semibold">
                        {topicLabel(record.topic ?? '')}
                      </span>
                      <MasteryPill status={record.status} />
                      {record.last_concept_missed && (
                        <span className="text-xs text-muted-foreground">
                          last slip: {record.last_concept_missed}
                        </span>
                      )}
                      <span className="tabular ml-auto text-xs font-semibold text-muted-foreground">
                        {record.correct_count ?? 0}/{record.attempt_count ?? 0} own tries
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}