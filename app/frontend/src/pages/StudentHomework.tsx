/**
 * The student's homework area.
 *
 * A child sees only their own frozen version. Work is saved as they go, so
 * closing the tab or losing connection never loses answers — they come back to
 * exactly where they were. Submitting is the only action that ends the attempt,
 * and it always asks first.
 *
 * Nothing here compares a child to anyone else. Results speak about their own
 * work, and a returned homework leads with the teacher's note.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  ListChecks,
  PenLine,
  RotateCcw,
  Save,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  StudentRow,
  SUBJECTS,
  client,
  errorText,
} from '@/lib/zaki';
import {
  AnswerZone,
  AppShell,
  EmptyState,
  LoadingRows,
  PassagePanel,
  QuestionStem,
  SectionTitle,
  SignInPanel,
  Spinner,
  SubjectBadge,
  choiceLetter,
  useAuth,
} from '@/components/zaki-ui';
import {
  HomeworkAnswer,
  HomeworkAssignmentRow,
  HomeworkQuestion,
  HomeworkVersionRow,
  VersionStatus,
  correctCount,
  daysUntil,
  gradeSubmission,
  loadAssignments,
  logHomeworkEvent,
  parseAnswers,
  parseHomeworkQuestions,
  pendingCount,
} from '@/lib/homework';
import { STUDENT_TABS } from './Student';

type Shelf = 'todo' | 'done' | 'returned';

const SHELF_LABELS: Record<Shelf, string> = {
  todo: 'To do',
  done: 'Handed in',
  returned: 'Returned',
};

interface HomeworkItem {
  version: HomeworkVersionRow;
  assignment: HomeworkAssignmentRow;
  questions: HomeworkQuestion[];
}

function shelfOf(status: VersionStatus): Shelf {
  if (status === 'graded') return 'returned';
  if (status === 'submitted' || status === 'needs_review') return 'done';
  return 'todo';
}

/** Due-date wording that nudges without shaming. */
function dueLine(dueDate?: string): { text: string; tone: string } | null {
  const left = daysUntil(dueDate);
  if (left === null) return null;
  if (left < 0) return { text: `${Math.abs(left)} day(s) past the due date`, tone: 'text-improving' };
  if (left === 0) return { text: 'Due today', tone: 'text-improving' };
  if (left <= 2) return { text: `Due in ${left} day(s)`, tone: 'text-improving' };
  return { text: `Due in ${left} days`, tone: 'text-muted-foreground' };
}

export default function StudentHomework() {
  const { state } = useAuth();
  const authed = state === 'authenticated';

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentId, setStudentId] = useState('');
  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [shelf, setShelf] = useState<Shelf>('todo');

  const [openId, setOpenId] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [savedAt, setSavedAt] = useState<string>('');
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const student = students.find((row) => String(row.id) === studentId) ?? null;

  const loadRoster = useCallback(async () => {
    if (!authed) return;
    try {
      const res = await client.entities.students.query({ sort: 'created_at', limit: 60 });
      const list = (res?.data?.items ?? []) as StudentRow[];
      setStudents(list);
      setStudentId((prev) => prev || (list[0] ? String(list[0].id) : ''));
    } catch (error) {
      toast.error(errorText(error));
    }
  }, [authed]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const loadHomework = useCallback(async () => {
    if (!student) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [versionRes, assignmentList] = await Promise.all([
        client.entities.homework_versions.query({
          query: { student_id: student.id },
          sort: '-created_at',
          limit: 100,
        }),
        loadAssignments(),
      ]);
      const versionRows = (versionRes?.data?.items ?? []) as HomeworkVersionRow[];
      const combined = versionRows
        .map((version) => {
          const assignment = assignmentList.find((row) => row.id === version.homework_id);
          if (!assignment || assignment.status !== 'assigned') return null;
          return {
            version,
            assignment,
            questions: parseHomeworkQuestions(version.questions),
          } satisfies HomeworkItem;
        })
        .filter((entry): entry is HomeworkItem => entry !== null);
      setItems(combined);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [student]);

  useEffect(() => {
    loadHomework();
  }, [loadHomework]);

  const open = useMemo(
    () => items.find((item) => item.version.id === openId) ?? null,
    [items, openId],
  );

  const visible = useMemo(
    () =>
      items.filter(
        (item) => shelfOf((item.version.status ?? 'assigned') as VersionStatus) === shelf,
      ),
    [items, shelf],
  );

  const shelfCounts = useMemo(() => {
    const counts: Record<Shelf, number> = { todo: 0, done: 0, returned: 0 };
    items.forEach((item) => {
      counts[shelfOf((item.version.status ?? 'assigned') as VersionStatus)] += 1;
    });
    return counts;
  }, [items]);

  /**
   * Open a homework and pick up exactly where the child left off. The first open
   * counts as a start; coming back later counts as another session, which is
   * what the teacher's Timeline shows.
   */
  const openHomework = async (item: HomeworkItem) => {
    const saved = parseAnswers(item.version.answers);
    const map: Record<string, string> = {};
    saved.forEach((entry) => {
      map[entry.question_id] = entry.answer;
    });
    setAnswers(map);
    setOpenId(item.version.id);
    setSavedAt('');

    const status = (item.version.status ?? 'assigned') as VersionStatus;
    if (status !== 'assigned' && status !== 'in_progress') return;

    const sessions = (item.version.session_count ?? 0) + 1;
    try {
      await client.entities.homework_versions.update({
        id: String(item.version.id),
        data: { status: 'in_progress', session_count: sessions },
      });
      setItems((prev) =>
        prev.map((entry) =>
          entry.version.id === item.version.id
            ? {
                ...entry,
                version: { ...entry.version, status: 'in_progress', session_count: sessions },
              }
            : entry,
        ),
      );
      await logHomeworkEvent({
        student_id: item.version.student_id,
        subject: item.assignment.subject,
        event: status === 'assigned' ? 'started' : 'resumed',
        title: item.assignment.title,
        session: sessions,
      });
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  /** Save progress without submitting. Answers are never lost on a reload. */
  const saveProgress = useCallback(
    async (silent = false) => {
      if (!open) return;
      const payload: HomeworkAnswer[] = open.questions.map((question) => ({
        question_id: question.id,
        answer: answers[question.id] ?? '',
        grading: question.grading,
        correct: null,
      }));
      try {
        await client.entities.homework_versions.update({
          id: String(open.version.id),
          data: { answers: JSON.stringify(payload), status: 'in_progress' },
        });
        setSavedAt(new Date().toLocaleTimeString());
        if (!silent) toast.success('Saved. You can come back to this any time.');
      } catch (error) {
        if (!silent) toast.error(errorText(error));
      }
    },
    [answers, open],
  );

  // A quiet autosave so a closed tab or a dropped connection costs nothing.
  useEffect(() => {
    if (!open || !Object.keys(answers).length) return;
    const timer = window.setTimeout(() => saveProgress(true), 2500);
    return () => window.clearTimeout(timer);
  }, [answers, open, saveProgress]);

  /** Submit once, on purpose, after confirming. */
  const submitHomework = async () => {
    if (!open || !student) return;
    setSubmitting(true);
    setConfirming(false);
    try {
      const given: HomeworkAnswer[] = open.questions.map((question) => ({
        question_id: question.id,
        answer: answers[question.id] ?? '',
        grading: question.grading,
        correct: null,
      }));
      const graded = await gradeSubmission({
        questions: open.questions,
        answers: given,
        subject: open.assignment.subject,
        requireApproval: open.assignment.ai_grading_approval !== false,
      });
      const attemptNo = (open.version.attempt_no ?? 0) + 1;
      const isRevision = attemptNo > 1;

      await client.entities.homework_versions.update({
        id: String(open.version.id),
        data: {
          answers: JSON.stringify(graded.answers),
          score: graded.score,
          total: graded.total,
          status: graded.status,
          attempt_no: attemptNo,
          revision_count: isRevision
            ? (open.version.revision_count ?? 0) + 1
            : open.version.revision_count ?? 0,
          submitted_at: new Date().toISOString(),
        },
      });

      await logHomeworkEvent({
        student_id: student.id,
        subject: open.assignment.subject,
        event: isRevision ? 'revised' : 'submitted',
        title: open.assignment.title,
        revision: isRevision ? (open.version.revision_count ?? 0) + 1 : undefined,
        minutes: open.assignment.target_minutes,
        note: `${graded.score}/${graded.total} settled${
          pendingCount(graded.answers) ? `, ${pendingCount(graded.answers)} for the teacher` : ''
        }`,
      });

      toast.success('Handed in. Nice work finishing it.');
      setOpenId(null);
      await loadHomework();
      setShelf('done');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSubmitting(false);
    }
  };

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
        <SignInPanel blurb="Sign in to see the homework your teacher set for you." />
      </AppShell>
    );
  }

  /* --------------------------------------------------------- one homework */

  if (open) {
    const answered = open.questions.filter((question) => (answers[question.id] ?? '').trim()).length;
    const rtl = SUBJECTS[open.assignment.subject].rtl;
    const attemptsAllowed = open.assignment.attempts_allowed ?? 1;
    const attemptsUsed = open.version.attempt_no ?? 0;
    const canSubmit = attemptsUsed < attemptsAllowed;

    return (
      <AppShell tabs={STUDENT_TABS} roleLabel="Student">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              className="!bg-transparent hover:!bg-transparent"
              onClick={async () => {
                await saveProgress(true);
                setOpenId(null);
              }}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" /> My homework
            </Button>
            {savedAt && (
              <span className="text-xs text-muted-foreground">Saved at {savedAt}</span>
            )}
            <span className="tabular ml-auto text-xs font-semibold text-muted-foreground">
              {answered} of {open.questions.length} answered
            </span>
          </div>

          <Progress
            value={Math.round((answered / Math.max(open.questions.length, 1)) * 100)}
            className="h-2.5"
          />

          <Card className="rounded-3xl border-2">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 font-display">
                <SubjectBadge subject={open.assignment.subject} size="sm" />
                {open.assignment.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {open.assignment.instructions && (
                <p className="rounded-2xl bg-secondary/60 p-3.5 text-sm">
                  {open.assignment.instructions}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Your answers save on their own as you go, so you can stop and come back.
              </p>
            </CardContent>
          </Card>

          <ol className="space-y-4">
            {open.questions.map((question, index) => (
              <li key={question.id}>
                <Card className="rounded-3xl border-2">
                  <CardContent className="space-y-4 p-5">
                    <p className="tabular text-xs font-bold text-muted-foreground">
                      Question {index + 1} of {open.questions.length}
                    </p>
                    <PassagePanel text={question.passage} rtl={rtl} />
                    <QuestionStem
                      text={question.prompt}
                      rtl={rtl}
                      label={question.passage ? 'Now answer this' : 'The question'}
                    />

                    {question.choices?.length ? (
                      <AnswerZone
                        label="Pick one answer"
                        icon={<ListChecks className="h-3.5 w-3.5" aria-hidden />}
                      >
                        <div className="grid gap-2.5">
                          {question.choices.map((choice, choiceIndex) => {
                            const picked = (answers[question.id] ?? '') === choice;
                            return (
                              <button
                                key={choice}
                                type="button"
                                dir={rtl ? 'rtl' : undefined}
                                onClick={() =>
                                  setAnswers((prev) => ({ ...prev, [question.id]: choice }))
                                }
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
                                  {choiceLetter(choiceIndex)}
                                </span>
                                <span>{choice}</span>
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
                          value={answers[question.id] ?? ''}
                          onChange={(event) =>
                            setAnswers((prev) => ({ ...prev, [question.id]: event.target.value }))
                          }
                          placeholder="Write your answer in your own words"
                          className="min-h-24 rounded-2xl bg-background"
                          aria-label={`Answer for question ${index + 1}`}
                        />
                      </AnswerZone>
                    )}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-3 rounded-3xl border-2 border-border bg-card p-4">
            <Button
              variant="outline"
              className="!bg-transparent hover:!bg-transparent"
              onClick={() => saveProgress(false)}
            >
              <Save className="mr-1.5 h-4 w-4" /> Save and finish later
            </Button>
            <Button onClick={() => setConfirming(true)} disabled={submitting || !canSubmit}>
              {submitting ? <Spinner label="Handing in..." /> : (
                <>
                  <Send className="mr-1.5 h-4 w-4" /> Hand it in
                </>
              )}
            </Button>
            <span className="text-xs text-muted-foreground">
              {canSubmit
                ? `Attempt ${attemptsUsed + 1} of ${attemptsAllowed}`
                : 'You have used all your attempts on this one.'}
            </span>
          </div>
        </div>

        <Dialog open={confirming} onOpenChange={setConfirming}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Hand in your homework?</DialogTitle>
              <DialogDescription>
                {answered < open.questions.length
                  ? `You have answered ${answered} of ${open.questions.length}. Anything left blank will be handed in empty.`
                  : 'You have answered every question. Nice.'}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                className="!bg-transparent hover:!bg-transparent"
                onClick={() => setConfirming(false)}
              >
                Keep working
              </Button>
              <Button onClick={submitHomework}>Yes, hand it in</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </AppShell>
    );
  }

  /* ------------------------------------------------------------- the shelves */

  return (
    <AppShell tabs={STUDENT_TABS} roleLabel="Student">
      <div className="space-y-6">
        <SectionTitle
          title="My homework"
          hint="Everything your teacher set for you. Work on it, save as you go, and hand it in when you are ready."
          action={
            students.length > 1 ? (
              <Select value={studentId} onValueChange={setStudentId}>
                <SelectTrigger className="w-48 rounded-2xl border-2">
                  <SelectValue placeholder="Choose a student" />
                </SelectTrigger>
                <SelectContent>
                  {students.map((row) => (
                    <SelectItem key={row.id} value={String(row.id)}>
                      {row.avatar ? `${row.avatar} ` : ''}
                      {row.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : undefined
          }
        />

        <Tabs value={shelf} onValueChange={(value) => setShelf(value as Shelf)}>
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl">
            {(Object.keys(SHELF_LABELS) as Shelf[]).map((key) => (
              <TabsTrigger key={key} value={key} className="rounded-xl">
                {SHELF_LABELS[key]}
                <span className="tabular ml-1.5 text-[11px] text-muted-foreground">
                  {shelfCounts[key]}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {visible.length === 0 ? (
          <EmptyState
            title={shelf === 'todo' ? 'Nothing to do right now' : `Nothing ${SHELF_LABELS[shelf].toLowerCase()} yet`}
            body={
              shelf === 'todo'
                ? 'When your teacher sets homework, it will show up here with everything you need.'
                : 'Homework will appear here once it moves to this stage.'
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {visible.map((item) => {
              const status = (item.version.status ?? 'assigned') as VersionStatus;
              const due = dueLine(item.assignment.due_date);
              const answered = parseAnswers(item.version.answers).filter((entry) =>
                entry.answer.trim(),
              ).length;
              const settled = correctCount(parseAnswers(item.version.answers));
              const waiting = pendingCount(parseAnswers(item.version.answers));

              return (
                <Card key={item.version.id} className="rounded-3xl border-2">
                  <CardContent className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubjectBadge subject={item.assignment.subject} size="sm" />
                      {status === 'in_progress' && (
                        <Badge variant="secondary" className="rounded-full text-[11px]">
                          Started
                        </Badge>
                      )}
                      {status === 'graded' && (
                        <Badge className="rounded-full bg-mastered text-[11px] text-white">
                          Returned
                        </Badge>
                      )}
                      {(status === 'submitted' || status === 'needs_review') && (
                        <Badge className="rounded-full bg-primary text-[11px] text-primary-foreground">
                          Handed in
                        </Badge>
                      )}
                      {due && shelf === 'todo' && (
                        <span className={cn('ml-auto text-xs font-semibold', due.tone)}>
                          <CalendarClock className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                          {due.text}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold leading-snug">
                      {item.assignment.title}
                    </h3>
                    {item.assignment.instructions && (
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {item.assignment.instructions}
                      </p>
                    )}

                    {shelf === 'todo' && (
                      <>
                        <p className="tabular text-xs text-muted-foreground">
                          {item.questions.length} questions
                          {item.assignment.target_minutes
                            ? ` · about ${item.assignment.target_minutes} min`
                            : ''}
                          {answered ? ` · ${answered} answered so far` : ''}
                        </p>
                        <Button size="sm" onClick={() => openHomework(item)}>
                          {status === 'in_progress' ? (
                            <>
                              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Carry on
                            </>
                          ) : (
                            <>
                              <BookOpenCheck className="mr-1.5 h-3.5 w-3.5" /> Start
                            </>
                          )}
                        </Button>
                      </>
                    )}

                    {shelf === 'done' && (
                      <p className="text-sm text-muted-foreground">
                        {waiting > 0
                          ? 'Handed in. Your teacher is reading the written parts.'
                          : `Handed in. ${settled} of ${item.questions.length} right on your own.`}
                      </p>
                    )}

                    {shelf === 'returned' && (
                      <div className="space-y-2.5">
                        {item.version.teacher_feedback && (
                          <div className="rounded-2xl bg-accent/60 p-3.5">
                            <p className="text-[11px] font-bold uppercase tracking-wide text-accent-foreground">
                              From your teacher
                            </p>
                            <p className="mt-1 text-sm text-accent-foreground">
                              {item.version.teacher_feedback}
                            </p>
                          </div>
                        )}
                        <p className="tabular flex items-center gap-1.5 text-sm font-semibold text-mastered">
                          <CheckCircle2 className="h-4 w-4" aria-hidden />
                          {item.version.score ?? 0} of {item.version.total ?? item.questions.length}{' '}
                          right on your own
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          className="!bg-transparent hover:!bg-transparent"
                          onClick={() => openHomework(item)}
                        >
                          <Check className="mr-1.5 h-3.5 w-3.5" /> Look at my answers
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}