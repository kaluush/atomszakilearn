/**
 * Teacher homework: the shelves, and the workflow that creates homework.
 *
 * The teacher stays in charge of the educational decisions — what the homework
 * is about, how hard it is, how long it should take, and the exact wording. Zaki
 * only carries the workload of writing per-child versions, and everything it
 * writes lands in an editable draft first.
 *
 * The one hard rule here: assigning freezes a snapshot per student. After that,
 * changing the class mix, a student override or a difficulty setting must never
 * alter homework a child already received.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  AttemptRow,
  ClassSettingsRow,
  LessonRow,
  MasteryRow,
  MIX_INCOMPLETE_MESSAGE,
  StudentRow,
  SUBJECTS,
  SubjectKey,
  categoriesForSubject,
  client,
  difficultyFor,
  difficultyLabel,
  errorText,
  isMixComplete,
  mixToFields,
  studentHomeworkMix,
  studentsInClass,
} from '@/lib/zaki';
import {
  AppShell,
  EmptyState,
  LoadingRows,
  SectionTitle,
  SignInPanel,
  Spinner,
  SubjectBadge,
  useAuth,
} from '@/components/zaki-ui';
import {
  AiOfferNote,
  HomeworkQuestionList,
  MixCompare,
  VersionPreview,
} from '@/components/homework-editor';
import { MixSummary } from '@/components/homework-mix';
import {
  BUCKET_LABELS,
  DELIVERY_LABELS,
  HOMEWORK_MODES,
  HomeworkAssignmentRow,
  HomeworkBucket,
  HomeworkDelivery,
  HomeworkMode,
  HomeworkQuestion,
  HomeworkVersionRow,
  StudentVersionDraft,
  VERSION_STATUS_LABELS,
  VersionStatus,
  bucketsFor,
  buildStudentVersions,
  daysUntil,
  generateCommonQuestions,
  generatePersonalisedQuestions,
  improveQuestion,
  learningSignals,
  loadAssignments,
  loadVersions,
  logHomeworkEvent,
  mixFromQuestions,
  parseHomeworkQuestions,
  parseStudentIds,
  printWorksheets,
  proposeRebalance,
  regenerateQuestion,
  renumber,
  serialiseQuestions,
  todayIso,
} from '@/lib/homework';
import { TEACHER_TABS, useClassSettings } from './Teacher';

const BUCKET_ORDER: HomeworkBucket[] = [
  'drafts',
  'assigned',
  'due',
  'submitted',
  'needs_review',
  'completed',
];

type Screen = 'list' | 'build';
type BuildStep = 'basics' | 'questions' | 'settings' | 'preview';

const STEP_ORDER: BuildStep[] = ['basics', 'questions', 'settings', 'preview'];
const STEP_LABELS: Record<BuildStep, string> = {
  basics: 'What it is',
  questions: 'Questions',
  settings: 'Who and when',
  preview: 'Preview and send',
};

/** Shape of the draft being built on screen. */
interface BuildState {
  id: number | null;
  title: string;
  subject: SubjectKey;
  mode: HomeworkMode;
  instructions: string;
  targetMinutes: number;
  personalisedCount: number;
  commonQuestions: HomeworkQuestion[];
  topics: string[];
  studentIds: number[];
  assignedDate: string;
  dueDate: string;
  attempts: number;
  delivery: HomeworkDelivery;
  requireApproval: boolean;
}

function emptyBuild(subject: SubjectKey): BuildState {
  return {
    id: null,
    title: '',
    subject,
    mode: 'hybrid',
    instructions: '',
    targetMinutes: 20,
    personalisedCount: 5,
    commonQuestions: [],
    topics: [],
    studentIds: [],
    assignedDate: todayIso(),
    dueDate: '',
    attempts: 1,
    delivery: 'app',
    requireApproval: true,
  };
}

/** One row on the shelves. */
function AssignmentCard({
  assignment,
  versions,
  onOpen,
  onEdit,
  onPrint,
}: {
  assignment: HomeworkAssignmentRow;
  versions: HomeworkVersionRow[];
  onOpen: () => void;
  onEdit: () => void;
  onPrint: () => void;
}) {
  const mine = versions.filter((version) => version.homework_id === assignment.id);
  const done = mine.filter(
    (version) => version.status === 'graded' || version.status === 'submitted',
  ).length;
  const left = daysUntil(assignment.due_date);
  const isDraft = assignment.status !== 'assigned';

  return (
    <Card className="rounded-3xl border-2 transition-shadow duration-200 ease-out-quart hover:md:shadow-lg">
      <CardContent className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <SubjectBadge subject={assignment.subject} size="sm" />
          <Badge variant="secondary" className="rounded-full text-[11px]">
            {HOMEWORK_MODES[assignment.mode ?? 'teacher'].label}
          </Badge>
          {isDraft ? (
            <Badge variant="outline" className="rounded-full text-[11px]">
              Draft
            </Badge>
          ) : (
            <Badge className="rounded-full bg-mastered text-[11px] text-white">Assigned</Badge>
          )}
          {!isDraft && left !== null && (
            <span
              className={cn(
                'ml-auto text-xs font-semibold',
                left < 0 ? 'text-destructive' : left <= 2 ? 'text-improving' : 'text-muted-foreground',
              )}
            >
              {left < 0 ? `${Math.abs(left)} day(s) overdue` : left === 0 ? 'Due today' : `Due in ${left} day(s)`}
            </span>
          )}
        </div>

        <div>
          <h3 className="font-display text-lg font-bold leading-snug">{assignment.title}</h3>
          {assignment.instructions && (
            <p className="line-clamp-2 text-sm text-muted-foreground">{assignment.instructions}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="tabular">{mine.length || parseStudentIds(assignment.student_ids).length} student(s)</span>
          {!isDraft && <span className="tabular">{done} handed in</span>}
          {assignment.target_minutes ? (
            <span className="tabular">about {assignment.target_minutes} min</span>
          ) : null}
          {assignment.delivery && <span>{DELIVERY_LABELS[assignment.delivery]}</span>}
        </div>

        {!isDraft && mine.length > 0 && (
          <Progress value={Math.round((done / mine.length) * 100)} className="h-2" />
        )}

        <div className="flex flex-wrap gap-2">
          {isDraft ? (
            <Button size="sm" onClick={onEdit}>
              Continue editing
            </Button>
          ) : (
            <Button size="sm" onClick={onOpen}>
              Results and marking
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="!bg-transparent hover:!bg-transparent"
            onClick={onPrint}
          >
            <Printer className="mr-1.5 h-3.5 w-3.5" /> Print
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TeacherHomework() {
  const { state } = useAuth();
  const authed = state === 'authenticated';
  const navigate = useNavigate();
  const { settings, classes, activeClassId, setActiveClassId, firstClassId } =
    useClassSettings(authed);

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [mastery, setMastery] = useState<MasteryRow[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [assignments, setAssignments] = useState<HomeworkAssignmentRow[]>([]);
  const [versions, setVersions] = useState<HomeworkVersionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [screen, setScreen] = useState<Screen>('list');
  const [bucket, setBucket] = useState<HomeworkBucket>('assigned');
  const [step, setStep] = useState<BuildStep>('basics');
  const [build, setBuild] = useState<BuildState>(emptyBuild('english'));

  const [drafts, setDrafts] = useState<StudentVersionDraft[]>([]);
  const [previewStudentId, setPreviewStudentId] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [busyQuestionId, setBusyQuestionId] = useState<string | null>(null);
  const [rebalancing, setRebalancing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingCount, setAddingCount] = useState(3);

  const classStudents = useMemo(
    () =>
      settings ? studentsInClass(students, settings.id, firstClassId ?? undefined) : [],
    [firstClassId, settings, students],
  );

  const selected = useMemo(
    () => classStudents.filter((student) => build.studentIds.includes(student.id)),
    [build.studentIds, classStudents],
  );

  const loadAll = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [studentRes, masteryRes, lessonRes, attemptRes, assignmentList, versionList] =
        await Promise.all([
          client.entities.students.query({ sort: '-created_at', limit: 60 }),
          client.entities.mastery_records.query({ limit: 400 }),
          client.entities.lessons.query({ sort: '-created_at', limit: 80 }),
          client.entities.exam_attempts.query({ limit: 400 }),
          loadAssignments(),
          loadVersions(),
        ]);
      setStudents((studentRes?.data?.items ?? []) as StudentRow[]);
      setMastery((masteryRes?.data?.items ?? []) as MasteryRow[]);
      setLessons((lessonRes?.data?.items ?? []) as LessonRow[]);
      setAttempts((attemptRes?.data?.items ?? []) as AttemptRow[]);
      setAssignments(assignmentList);
      setVersions(versionList);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [authed]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const visibleAssignments = useMemo(
    () =>
      assignments.filter(
        (assignment) =>
          (!settings || !assignment.class_id || assignment.class_id === settings.id) &&
          bucketsFor(assignment, versions).includes(bucket),
      ),
    [assignments, bucket, settings, versions],
  );

  const bucketCounts = useMemo(() => {
    const counts = {} as Record<HomeworkBucket, number>;
    BUCKET_ORDER.forEach((key) => {
      counts[key] = assignments.filter(
        (assignment) =>
          (!settings || !assignment.class_id || assignment.class_id === settings.id) &&
          bucketsFor(assignment, versions).includes(key),
      ).length;
    });
    return counts;
  }, [assignments, settings, versions]);

  /* ------------------------------------------------------------- build flow */

  const patch = (values: Partial<BuildState>) => setBuild((prev) => ({ ...prev, ...values }));

  const startNew = () => {
    setBuild({ ...emptyBuild(build.subject), studentIds: classStudents.map((s) => s.id) });
    setDrafts([]);
    setPreviewStudentId(null);
    setStep('basics');
    setScreen('build');
  };

  const editDraft = (assignment: HomeworkAssignmentRow) => {
    setBuild({
      id: assignment.id,
      title: assignment.title,
      subject: assignment.subject,
      mode: assignment.mode ?? 'hybrid',
      instructions: assignment.instructions ?? '',
      targetMinutes: assignment.target_minutes ?? 20,
      personalisedCount: assignment.personalized_count ?? 5,
      commonQuestions: parseHomeworkQuestions(assignment.common_questions),
      topics: assignment.topic ? assignment.topic.split(',').filter(Boolean) : [],
      studentIds: parseStudentIds(assignment.student_ids),
      assignedDate: assignment.assigned_date ?? todayIso(),
      dueDate: assignment.due_date ?? '',
      attempts: assignment.attempts_allowed ?? 1,
      delivery: assignment.delivery ?? 'app',
      requireApproval: assignment.ai_grading_approval !== false,
    });
    setDrafts([]);
    setPreviewStudentId(null);
    setStep('basics');
    setScreen('build');
  };

  /** Class mix is the target unless a student has their own. Nothing is auto-fixed. */
  const classMix = studentHomeworkMix(null, settings).mix;
  const classDifficulty = difficultyFor(null, settings).value;

  const addAiCommonQuestions = async () => {
    if (!build.topics.length) {
      toast.error('Choose at least one topic first.');
      return;
    }
    setGenerating(true);
    try {
      const fresh = await generateCommonQuestions({
        subject: build.subject,
        topics: build.topics,
        count: addingCount,
        difficulty: classDifficulty,
        instructions: build.instructions,
        existing: build.commonQuestions,
      });
      patch({ commonQuestions: renumber([...build.commonQuestions, ...fresh]) });
      toast.success(`${fresh.length} draft question(s) added. Edit anything you like.`);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setGenerating(false);
    }
  };

  const improveOne = async (question: HomeworkQuestion) => {
    setBusyQuestionId(question.id);
    try {
      const better = await improveQuestion(question, build.subject);
      patch({
        commonQuestions: build.commonQuestions.map((item) =>
          item.id === question.id ? better : item,
        ),
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusyQuestionId(null);
    }
  };

  const regenerateOne = async (question: HomeworkQuestion) => {
    setBusyQuestionId(question.id);
    try {
      const fresh = await regenerateQuestion(question, build.subject);
      patch({
        commonQuestions: build.commonQuestions.map((item) =>
          item.id === question.id ? fresh : item,
        ),
      });
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusyQuestionId(null);
    }
  };

  /** Build the exact version every selected child would receive. */
  const generateVersions = async () => {
    if (!selected.length) {
      toast.error('Choose at least one student.');
      return;
    }
    if (build.mode !== 'teacher' && !isMixComplete(classMix)) {
      toast.error(MIX_INCOMPLETE_MESSAGE);
      return;
    }
    setGenerating(true);
    setProgress({ done: 0, total: selected.length });
    try {
      const result = await buildStudentVersions({
        mode: build.mode,
        students: selected,
        settings,
        subject: build.subject,
        commonQuestions: build.mode === 'ai' ? [] : build.commonQuestions,
        personalisedCount: build.mode === 'teacher' ? 0 : build.personalisedCount,
        instructions: build.instructions,
        data: { mastery, lessons, attempts },
        onProgress: (done, total) => setProgress({ done, total }),
      });
      setDrafts(result);
      setPreviewStudentId(result[0]?.student.id ?? null);
      const failed = result.filter((draft) => draft.error);
      if (failed.length) {
        toast.error(`${failed.length} student version(s) need a retry. The rest are ready.`);
      } else {
        toast.success('Every version is ready to review.');
      }
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setGenerating(false);
    }
  };

  const retryOne = async (draft: StudentVersionDraft) => {
    setBusyQuestionId(`student-${draft.student.id}`);
    try {
      const signals = learningSignals(draft.student, build.subject, { mastery, lessons, attempts });
      const core = build.mode === 'ai' ? [] : build.commonQuestions;
      const personalised = await generatePersonalisedQuestions({
        student: draft.student,
        subject: build.subject,
        mix: draft.mix,
        difficulty: draft.difficulty,
        count: build.personalisedCount,
        signals,
        instructions: build.instructions,
        avoid: core.map((question) => question.prompt),
      });
      setDrafts((prev) =>
        prev.map((item) =>
          item.student.id === draft.student.id
            ? { ...item, questions: renumber([...core, ...personalised]), error: undefined }
            : item,
        ),
      );
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusyQuestionId(null);
    }
  };

  const rebalanceOne = async (draft: StudentVersionDraft) => {
    setRebalancing(true);
    try {
      const signals = learningSignals(draft.student, build.subject, { mastery, lessons, attempts });
      const proposed = await proposeRebalance({
        questions: draft.questions,
        target: draft.mix,
        subject: build.subject,
        student: draft.student,
        signals,
        difficulty: draft.difficulty,
        instructions: build.instructions,
      });
      setDrafts((prev) =>
        prev.map((item) =>
          item.student.id === draft.student.id ? { ...item, questions: proposed } : item,
        ),
      );
      toast.success('Proposal ready. Review it before you send.');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setRebalancing(false);
    }
  };

  /** Save without sending. Drafts are never visible to students. */
  const saveDraft = async (): Promise<number | null> => {
    if (!build.title.trim()) {
      toast.error('Give this homework a title.');
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        class_id: settings?.id ?? 0,
        title: build.title.trim(),
        subject: build.subject,
        topic: build.topics.join(','),
        instructions: build.instructions,
        mode: build.mode,
        status: 'draft',
        common_questions: serialiseQuestions(build.commonQuestions),
        question_count: build.commonQuestions.length + (build.mode === 'teacher' ? 0 : build.personalisedCount),
        target_minutes: build.targetMinutes,
        personalized_count: build.mode === 'teacher' ? 0 : build.personalisedCount,
        ...mixToFields(classMix),
        hw_difficulty: classDifficulty,
        student_ids: JSON.stringify(build.studentIds),
        assigned_date: build.assignedDate,
        due_date: build.dueDate,
        attempts_allowed: build.attempts,
        delivery: build.delivery,
        ai_grading_approval: build.requireApproval,
      };
      let id = build.id;
      if (id) {
        await client.entities.homework_assignments.update({ id: String(id), data: payload });
      } else {
        const created = await client.entities.homework_assignments.create({ data: payload });
        id = Number((created?.data as { id?: number })?.id ?? 0) || null;
        patch({ id });
      }
      await loadAll();
      toast.success('Saved as a draft. Students cannot see it yet.');
      return id;
    } catch (error) {
      toast.error(errorText(error));
      return null;
    } finally {
      setSaving(false);
    }
  };

  /**
   * Send it. Each student's questions are written down exactly as previewed, so
   * this version stays historically true no matter what changes later.
   */
  const assignNow = async () => {
    if (!drafts.length) {
      toast.error('Generate the versions first so you can see what each child gets.');
      return;
    }
    const ready = drafts.filter((draft) => !draft.error && draft.questions.length > 0);
    if (!ready.length) {
      toast.error('No version is ready to send yet.');
      return;
    }
    setSaving(true);
    try {
      const id = await saveDraftSilently();
      if (!id) return;
      await client.entities.homework_assignments.update({
        id: String(id),
        data: { status: 'assigned', assigned_date: build.assignedDate || todayIso() },
      });

      for (const draft of ready) {
        // eslint-disable-next-line no-await-in-loop
        await client.entities.homework_versions.create({
          data: {
            homework_id: id,
            student_id: draft.student.id,
            questions: serialiseQuestions(draft.questions),
            status: 'assigned' as VersionStatus,
            answers: '[]',
            score: 0,
            total: draft.questions.length,
            attempt_no: 0,
            session_count: 0,
            active_minutes: 0,
            revision_count: 0,
            teacher_feedback: '',
            entered_on_paper: false,
          },
        });
        // eslint-disable-next-line no-await-in-loop
        await logHomeworkEvent({
          student_id: draft.student.id,
          subject: build.subject,
          event: 'assigned',
          title: build.title,
          note: `${draft.questions.length} questions, ${difficultyLabel(draft.difficulty)}${
            build.dueDate ? `, due ${build.dueDate}` : ''
          }`,
        });
      }

      if (build.delivery !== 'app') printAll(ready);
      toast.success(`Sent to ${ready.length} student(s).`);
      setScreen('list');
      setBucket('assigned');
      await loadAll();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  /** Same as saveDraft without the toast, used inside the assign flow. */
  const saveDraftSilently = async (): Promise<number | null> => {
    const payload = {
      class_id: settings?.id ?? 0,
      title: build.title.trim(),
      subject: build.subject,
      topic: build.topics.join(','),
      instructions: build.instructions,
      mode: build.mode,
      common_questions: serialiseQuestions(build.commonQuestions),
      question_count: drafts[0]?.questions.length ?? build.commonQuestions.length,
      target_minutes: build.targetMinutes,
      personalized_count: build.mode === 'teacher' ? 0 : build.personalisedCount,
      ...mixToFields(classMix),
      hw_difficulty: classDifficulty,
      student_ids: JSON.stringify(drafts.map((draft) => draft.student.id)),
      assigned_date: build.assignedDate,
      due_date: build.dueDate,
      attempts_allowed: build.attempts,
      delivery: build.delivery,
      ai_grading_approval: build.requireApproval,
    };
    if (build.id) {
      await client.entities.homework_assignments.update({ id: String(build.id), data: payload });
      return build.id;
    }
    const created = await client.entities.homework_assignments.create({
      data: { ...payload, status: 'draft' },
    });
    const id = Number((created?.data as { id?: number })?.id ?? 0) || null;
    patch({ id });
    return id;
  };

  const printAll = (ready: StudentVersionDraft[]) => {
    const ok = printWorksheets({
      title: build.title || 'Homework',
      className: settings?.class_name ?? 'My class',
      subject: build.subject,
      instructions: build.instructions,
      assignedDate: build.assignedDate,
      dueDate: build.dueDate,
      sheets: ready.map((draft) => ({
        studentName: draft.student.name,
        questions: draft.questions,
      })),
    });
    if (!ok) toast.error('Your browser blocked the print window. Allow pop-ups and try again.');
  };

  const printAssignment = (assignment: HomeworkAssignmentRow) => {
    const mine = versions.filter((version) => version.homework_id === assignment.id);
    const sheets = mine.length
      ? mine.map((version) => ({
          studentName: students.find((s) => s.id === version.student_id)?.name ?? 'Student',
          questions: parseHomeworkQuestions(version.questions),
        }))
      : [
          {
            studentName: '____________________',
            questions: parseHomeworkQuestions(assignment.common_questions),
          },
        ];
    const ok = printWorksheets({
      title: assignment.title,
      className: settings?.class_name ?? 'My class',
      subject: assignment.subject,
      instructions: assignment.instructions,
      assignedDate: assignment.assigned_date,
      dueDate: assignment.due_date,
      sheets,
    });
    if (!ok) toast.error('Your browser blocked the print window. Allow pop-ups and try again.');
  };

  /* ---------------------------------------------------------------- guards */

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
        <SignInPanel blurb="Sign in to set homework for your own students." />
      </AppShell>
    );
  }

  /* ------------------------------------------------------------------ build */

  if (screen === 'build') {
    const previewDraft = drafts.find((draft) => draft.student.id === previewStudentId) ?? null;
    const stepIndex = STEP_ORDER.indexOf(step);
    const showCommon = build.mode !== 'ai';

    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              className="!bg-transparent hover:!bg-transparent"
              onClick={() => setScreen('list')}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to homework
            </Button>
            <div className="ml-auto flex flex-wrap gap-1.5">
              {STEP_ORDER.map((key, index) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStep(key)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold transition-colors duration-150 ease-out-quart',
                    index === stepIndex
                      ? 'bg-primary text-primary-foreground'
                      : index < stepIndex
                        ? 'bg-mastered/15 text-mastered'
                        : 'bg-secondary text-muted-foreground',
                  )}
                >
                  {index + 1}. {STEP_LABELS[key]}
                </button>
              ))}
            </div>
          </div>

          {step === 'basics' && (
            <Card className="rounded-3xl border-2">
              <CardHeader>
                <CardTitle className="font-display">What is this homework?</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="hw-title">Title</Label>
                    <Input
                      id="hw-title"
                      value={build.title}
                      onChange={(event) => patch({ title: event.target.value })}
                      placeholder="Adverbs and adjectives, week 3"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Subject</Label>
                    <Select
                      value={build.subject}
                      onValueChange={(value) =>
                        patch({ subject: value as SubjectKey, topics: [], commonQuestions: [] })
                      }
                    >
                      <SelectTrigger className="rounded-2xl border-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(SUBJECTS) as SubjectKey[]).map((key) => (
                          <SelectItem key={key} value={key}>
                            {SUBJECTS[key].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>How should it be built?</Label>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {(Object.keys(HOMEWORK_MODES) as HomeworkMode[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => patch({ mode: key })}
                        className={cn(
                          'rounded-2xl border-2 p-3.5 text-left transition-all duration-150 ease-out-quart',
                          build.mode === key
                            ? 'border-primary bg-primary/10'
                            : 'border-border bg-background hover:md:border-primary/50',
                        )}
                      >
                        <p className="font-display text-sm font-bold">{HOMEWORK_MODES[key].label}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {HOMEWORK_MODES[key].blurb}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="hw-instructions">Instructions for the child</Label>
                  <Textarea
                    id="hw-instructions"
                    value={build.instructions}
                    onChange={(event) => patch({ instructions: event.target.value })}
                    placeholder="Read each question carefully. Show your working for the last two."
                    className="min-h-20"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="hw-minutes">About how long should it take? (minutes)</Label>
                    <Input
                      id="hw-minutes"
                      type="number"
                      min={5}
                      max={120}
                      value={build.targetMinutes}
                      onChange={(event) => patch({ targetMinutes: Number(event.target.value) })}
                    />
                  </div>
                  {build.mode !== 'teacher' && (
                    <div className="space-y-2">
                      <Label htmlFor="hw-personalised">Personalised questions per child</Label>
                      <Input
                        id="hw-personalised"
                        type="number"
                        min={1}
                        max={20}
                        value={build.personalisedCount}
                        onChange={(event) =>
                          patch({ personalisedCount: Number(event.target.value) })
                        }
                      />
                    </div>
                  )}
                </div>

                {build.mode !== 'teacher' && (
                  <div className="space-y-2 rounded-2xl bg-secondary/50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Homework Mix used for personalisation
                    </p>
                    <MixSummary mix={classMix} />
                    <p className="text-xs text-muted-foreground">
                      Class default from {settings?.class_name ?? 'your class'}, at{' '}
                      {difficultyLabel(classDifficulty)}. Any student with their own mix or
                      difficulty keeps it.
                    </p>
                    {!isMixComplete(classMix) && (
                      <p className="text-xs font-semibold text-destructive">
                        {MIX_INCOMPLETE_MESSAGE}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  <Button onClick={() => setStep('questions')} disabled={!build.title.trim()}>
                    Next <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 'questions' && (
            <Card className="rounded-3xl border-2">
              <CardHeader>
                <CardTitle className="font-display">
                  {showCommon ? 'Your common questions' : 'Personalisation only'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {!showCommon ? (
                  <p className="rounded-2xl bg-secondary/60 p-4 text-sm text-muted-foreground">
                    In AI Personalized mode every child gets their own questions, so there is no
                    common list to write here. You will still review each version before it is sent.
                  </p>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label>Topics this homework covers</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {categoriesForSubject(build.subject).flatMap((category) =>
                          category.topics.map((topic) => {
                            const on = build.topics.includes(topic.id);
                            return (
                              <button
                                key={topic.id}
                                type="button"
                                onClick={() =>
                                  patch({
                                    topics: on
                                      ? build.topics.filter((id) => id !== topic.id)
                                      : [...build.topics, topic.id],
                                  })
                                }
                                className={cn(
                                  'rounded-full border-2 px-3 py-1 text-xs font-semibold transition-colors duration-150 ease-out-quart',
                                  on
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-border bg-background text-muted-foreground hover:md:border-primary/50',
                                )}
                              >
                                {topic.label}
                              </button>
                            );
                          }),
                        )}
                      </div>
                    </div>

                    <AiOfferNote>
                      Zaki can draft questions for you, but nothing is sent until you have read it.
                      Edit the wording, delete what you do not want, and reorder freely.
                    </AiOfferNote>

                    <div className="flex flex-wrap items-end gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="hw-add-count">How many drafts?</Label>
                        <Input
                          id="hw-add-count"
                          type="number"
                          min={1}
                          max={10}
                          value={addingCount}
                          onChange={(event) => setAddingCount(Number(event.target.value))}
                          className="w-24"
                        />
                      </div>
                      <Button onClick={addAiCommonQuestions} disabled={generating}>
                        {generating ? (
                          <Spinner label="Drafting..." />
                        ) : (
                          <>
                            <Sparkles className="mr-1.5 h-4 w-4" /> Ask Zaki for drafts
                          </>
                        )}
                      </Button>
                    </div>

                    <HomeworkQuestionList
                      questions={build.commonQuestions}
                      subject={build.subject}
                      onChange={(next) => patch({ commonQuestions: next })}
                      onImprove={improveOne}
                      onRegenerate={regenerateOne}
                      busyId={busyQuestionId}
                    />
                  </>
                )}

                <div className="flex flex-wrap justify-between gap-2">
                  <Button
                    variant="outline"
                    className="!bg-transparent hover:!bg-transparent"
                    onClick={() => setStep('basics')}
                  >
                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="!bg-transparent hover:!bg-transparent"
                      onClick={saveDraft}
                      disabled={saving}
                    >
                      <Save className="mr-1.5 h-4 w-4" /> Save draft
                    </Button>
                    <Button onClick={() => setStep('settings')}>
                      Next <ArrowRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 'settings' && (
            <Card className="rounded-3xl border-2">
              <CardHeader>
                <CardTitle className="font-display">Who gets it, and when</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Label>Students</Label>
                    <Button
                      size="sm"
                      variant="outline"
                      className="!bg-transparent hover:!bg-transparent"
                      onClick={() => patch({ studentIds: classStudents.map((s) => s.id) })}
                    >
                      <Users className="mr-1.5 h-3.5 w-3.5" /> Whole class
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="!bg-transparent hover:!bg-transparent"
                      onClick={() => patch({ studentIds: [] })}
                    >
                      Clear
                    </Button>
                  </div>
                  {classStudents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No students in this class yet.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {classStudents.map((student) => {
                        const on = build.studentIds.includes(student.id);
                        const mix = studentHomeworkMix(student, settings);
                        const diff = difficultyFor(student, settings);
                        return (
                          <label
                            key={student.id}
                            className={cn(
                              'flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-3 transition-colors duration-150 ease-out-quart',
                              on ? 'border-primary bg-primary/[0.07]' : 'border-border bg-background',
                            )}
                          >
                            <Checkbox
                              checked={on}
                              onCheckedChange={(checked) =>
                                patch({
                                  studentIds: checked
                                    ? [...build.studentIds, student.id]
                                    : build.studentIds.filter((id) => id !== student.id),
                                })
                              }
                              className="mt-0.5"
                            />
                            <span>
                              <span className="block text-sm font-semibold">
                                {student.avatar ? `${student.avatar} ` : ''}
                                {student.name}
                              </span>
                              <span className="block text-[11px] text-muted-foreground">
                                {mix.inherited ? 'class mix' : 'own mix'} ·{' '}
                                {diff.inherited ? 'class difficulty' : 'own difficulty'} ·{' '}
                                {difficultyLabel(diff.value)}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="hw-assigned">Assigned date</Label>
                    <Input
                      id="hw-assigned"
                      type="date"
                      value={build.assignedDate}
                      onChange={(event) => patch({ assignedDate: event.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="hw-due">Due date</Label>
                    <Input
                      id="hw-due"
                      type="date"
                      value={build.dueDate}
                      onChange={(event) => patch({ dueDate: event.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="hw-attempts">Attempts allowed</Label>
                    <Input
                      id="hw-attempts"
                      type="number"
                      min={1}
                      max={5}
                      value={build.attempts}
                      onChange={(event) => patch({ attempts: Number(event.target.value) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>How it reaches them</Label>
                    <Select
                      value={build.delivery}
                      onValueChange={(value) => patch({ delivery: value as HomeworkDelivery })}
                    >
                      <SelectTrigger className="rounded-2xl border-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(DELIVERY_LABELS) as HomeworkDelivery[]).map((key) => (
                          <SelectItem key={key} value={key}>
                            {DELIVERY_LABELS[key]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl bg-secondary/50 p-4">
                  <Switch
                    id="hw-approval"
                    checked={build.requireApproval}
                    onCheckedChange={(checked) => patch({ requireApproval: checked })}
                  />
                  <div>
                    <Label htmlFor="hw-approval" className="cursor-pointer">
                      I approve AI marks before students see them
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Multiple choice and other exact answers are always marked instantly. This only
                      affects written answers Zaki evaluates.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap justify-between gap-2">
                  <Button
                    variant="outline"
                    className="!bg-transparent hover:!bg-transparent"
                    onClick={() => setStep('questions')}
                  >
                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
                  </Button>
                  <Button onClick={() => setStep('preview')} disabled={!build.studentIds.length}>
                    Next <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 'preview' && (
            <div className="space-y-5">
              <Card className="rounded-3xl border-2">
                <CardHeader>
                  <CardTitle className="font-display">
                    Exactly what each child will receive
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <AiOfferNote>
                    Nothing is sent until you press Send. Once you do, each child's questions are
                    written down as they are here, so later changes to your mix or difficulty never
                    rewrite homework a child already got.
                  </AiOfferNote>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button onClick={generateVersions} disabled={generating}>
                      {generating ? (
                        <Spinner label={`Building ${progress.done}/${progress.total}...`} />
                      ) : (
                        <>
                          <RefreshCw className="mr-1.5 h-4 w-4" />
                          {drafts.length ? 'Rebuild all versions' : 'Build the versions'}
                        </>
                      )}
                    </Button>
                    {drafts.length > 0 && (
                      <>
                        <Button
                          variant="outline"
                          className="!bg-transparent hover:!bg-transparent"
                          onClick={() => printAll(drafts.filter((draft) => !draft.error))}
                        >
                          <Printer className="mr-1.5 h-4 w-4" /> Print all versions
                        </Button>
                        <Button onClick={assignNow} disabled={saving}>
                          <Send className="mr-1.5 h-4 w-4" /> Send to {drafts.filter((d) => !d.error).length}{' '}
                          student(s)
                        </Button>
                      </>
                    )}
                  </div>

                  {generating && progress.total > 0 && (
                    <Progress
                      value={Math.round((progress.done / progress.total) * 100)}
                      className="h-2"
                    />
                  )}

                  {drafts.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {drafts.map((draft) => (
                        <button
                          key={draft.student.id}
                          type="button"
                          onClick={() => setPreviewStudentId(draft.student.id)}
                          className={cn(
                            'rounded-full border-2 px-3 py-1 text-xs font-semibold transition-colors duration-150 ease-out-quart',
                            previewStudentId === draft.student.id
                              ? 'border-primary bg-primary text-primary-foreground'
                              : draft.error
                                ? 'border-destructive/60 bg-destructive/10 text-destructive'
                                : 'border-border bg-background text-muted-foreground',
                          )}
                        >
                          {draft.student.name}
                          {draft.error ? ' · needs retry' : ` · ${draft.questions.length}`}
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {previewDraft && (
                <Card className="rounded-3xl border-2">
                  <CardHeader>
                    <CardTitle className="flex flex-wrap items-center gap-2 font-display">
                      <Eye className="h-4.5 w-4.5" aria-hidden />
                      {previewDraft.student.name}
                      <Badge variant="secondary" className="rounded-full text-[11px]">
                        {difficultyLabel(previewDraft.difficulty)}
                      </Badge>
                      {previewDraft.inheritedMix ? (
                        <Badge variant="outline" className="rounded-full text-[11px]">
                          class mix
                        </Badge>
                      ) : (
                        <Badge className="rounded-full bg-improving text-[11px] text-white">
                          own mix
                        </Badge>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {previewDraft.error ? (
                      <div className="space-y-3 rounded-2xl bg-destructive/10 p-4">
                        <p className="text-sm font-semibold text-destructive">
                          {previewDraft.error}
                        </p>
                        <Button
                          size="sm"
                          onClick={() => retryOne(previewDraft)}
                          disabled={busyQuestionId === `student-${previewDraft.student.id}`}
                        >
                          {busyQuestionId === `student-${previewDraft.student.id}` ? (
                            <Spinner label="Retrying..." />
                          ) : (
                            'Retry this student only'
                          )}
                        </Button>
                      </div>
                    ) : (
                      <>
                        {build.mode !== 'teacher' && (
                          <MixCompare
                            target={previewDraft.mix}
                            current={mixFromQuestions(previewDraft.questions)}
                            onRebalance={() => rebalanceOne(previewDraft)}
                            rebalancing={rebalancing}
                          />
                        )}
                        <VersionPreview
                          questions={previewDraft.questions}
                          subject={build.subject}
                        />
                      </>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </AppShell>
    );
  }

  /* ------------------------------------------------------------------- list */

  return (
    <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
      <div className="space-y-6">
        <SectionTitle
          title="Homework"
          hint="Set one common homework, or let Zaki build a version for each child from their own record. You review everything before it goes out."
          action={
            <Button onClick={startNew}>
              <Plus className="mr-1.5 h-4 w-4" /> New homework
            </Button>
          }
        />

        {classes.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {classes.map((row: ClassSettingsRow) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setActiveClassId(row.id)}
                className={cn(
                  'rounded-full border-2 px-3.5 py-1.5 text-sm font-semibold transition-colors duration-150 ease-out-quart',
                  activeClassId === row.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground',
                )}
              >
                {row.class_name}
              </button>
            ))}
          </div>
        )}

        <Tabs value={bucket} onValueChange={(value) => setBucket(value as HomeworkBucket)}>
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl">
            {BUCKET_ORDER.map((key) => (
              <TabsTrigger key={key} value={key} className="rounded-xl text-xs sm:text-sm">
                {BUCKET_LABELS[key]}
                <span className="tabular ml-1.5 text-[11px] text-muted-foreground">
                  {bucketCounts[key] ?? 0}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {visibleAssignments.length === 0 ? (
          <EmptyState
            title={`Nothing in ${BUCKET_LABELS[bucket].toLowerCase()}`}
            body={
              bucket === 'drafts'
                ? 'Homework you save but have not sent will wait here.'
                : 'Once homework moves through this stage it will show up here.'
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {visibleAssignments.map((assignment) => (
              <AssignmentCard
                key={assignment.id}
                assignment={assignment}
                versions={versions}
                onOpen={() => navigate(`/teacher/homework/${assignment.id}`)}
                onEdit={() => editDraft(assignment)}
                onPrint={() => printAssignment(assignment)}
              />
            ))}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Statuses shown here follow each student's own version:{' '}
          {(Object.keys(VERSION_STATUS_LABELS) as VersionStatus[])
            .filter((key) => key !== 'draft')
            .map((key) => VERSION_STATUS_LABELS[key])
            .join(' · ')}
          .
        </p>
      </div>
    </AppShell>
  );
}