/**
 * Homework results and marking for one assignment.
 *
 * This is where a teacher sees who handed in, reads what each child actually
 * wrote, settles anything Zaki could not decide on its own, and returns the work
 * with a note. It also covers printed homework, where the child worked on paper
 * and the teacher records the outcome by hand — no scanning, no OCR.
 *
 * The version each child received is read straight from their frozen snapshot,
 * so opening this page months later still shows the homework they really got.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  FileText,
  Printer,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  StudentRow,
  client,
  difficultyLabel,
  errorText,
} from '@/lib/zaki';
import {
  AppShell,
  EmptyState,
  LoadingRows,
  PassagePanel,
  SectionTitle,
  SignInPanel,
  SubjectBadge,
  useAuth,
} from '@/components/zaki-ui';
import { QuestionMetaBadge } from '@/components/homework-editor';
import {
  DELIVERY_LABELS,
  HOMEWORK_MODES,
  HomeworkAnswer,
  HomeworkAssignmentRow,
  HomeworkQuestion,
  HomeworkVersionRow,
  VERSION_STATUS_LABELS,
  VersionStatus,
  correctCount,
  logHomeworkEvent,
  parseAnswers,
  parseHomeworkQuestions,
  pendingCount,
  printWorksheets,
} from '@/lib/homework';
import { TEACHER_TABS, useClassSettings } from './Teacher';

/** One question with the child's answer and the current verdict. */
function MarkingRow({
  index,
  question,
  answer,
  onMark,
  rtl,
}: {
  index: number;
  question: HomeworkQuestion;
  answer?: HomeworkAnswer;
  onMark: (correct: boolean, feedback: string) => void;
  rtl: boolean;
}) {
  const [note, setNote] = useState(answer?.feedback ?? '');
  const settled = answer && answer.correct !== null && !answer.awaiting_approval;
  const needsTeacher = !answer || answer.correct === null || answer.awaiting_approval;

  return (
    <li className="space-y-3 rounded-2xl border-2 border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="tabular text-xs font-bold text-muted-foreground">{index}.</span>
        <QuestionMetaBadge question={question} />
        {settled && (
          <Badge
            className={cn(
              'rounded-full text-[11px] text-white',
              answer?.correct ? 'bg-mastered' : 'bg-improving',
            )}
          >
            {answer?.correct ? 'Correct' : 'Still improving'}
          </Badge>
        )}
        {answer?.awaiting_approval && (
          <Badge variant="outline" className="rounded-full text-[11px]">
            Zaki suggests {answer.correct ? 'correct' : 'not yet'} — your call
          </Badge>
        )}
        {answer?.teacher_marked && (
          <Badge variant="secondary" className="rounded-full text-[11px]">
            You marked this
          </Badge>
        )}
      </div>

      <PassagePanel text={question.passage} rtl={rtl} label="Material" />
      <p dir={rtl ? 'rtl' : undefined} className="text-sm font-semibold leading-snug">
        {question.prompt}
      </p>

      <div className="rounded-2xl bg-secondary/50 p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          What the child wrote
        </p>
        <p dir={rtl ? 'rtl' : undefined} className="mt-1 whitespace-pre-line text-sm">
          {answer?.answer?.trim() || 'Nothing written.'}
        </p>
      </div>

      {question.answer && (
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold">Expected:</span> {question.answer}
        </p>
      )}
      {answer?.feedback && (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden />
          {answer.feedback}
        </p>
      )}

      {needsTeacher && (
        <div className="space-y-2.5">
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="A short note for this answer (optional)"
            className="min-h-16 rounded-2xl"
            aria-label="Note for this answer"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onMark(true, note)}>
              <ThumbsUp className="mr-1.5 h-3.5 w-3.5" /> Got it
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="!bg-transparent hover:!bg-transparent"
              onClick={() => onMark(false, note)}
            >
              <ThumbsDown className="mr-1.5 h-3.5 w-3.5" /> Not yet
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function TeacherHomeworkResults() {
  const { id } = useParams<{ id: string }>();
  const { state } = useAuth();
  const authed = state === 'authenticated';
  const { settings } = useClassSettings(authed);

  const [assignment, setAssignment] = useState<HomeworkAssignmentRow | null>(null);
  const [versions, setVersions] = useState<HomeworkVersionRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('');
  const [paperScore, setPaperScore] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!authed || !id) return;
    setLoading(true);
    try {
      const [assignmentRes, versionRes, studentRes] = await Promise.all([
        client.entities.homework_assignments.get({ id }),
        client.entities.homework_versions.query({
          query: { homework_id: Number(id) },
          limit: 200,
        }),
        client.entities.students.query({ sort: '-created_at', limit: 60 }),
      ]);
      setAssignment((assignmentRes?.data ?? null) as HomeworkAssignmentRow | null);
      setVersions((versionRes?.data?.items ?? []) as HomeworkVersionRow[]);
      setStudents((studentRes?.data?.items ?? []) as StudentRow[]);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [authed, id]);

  useEffect(() => {
    load();
  }, [load]);

  const openVersion = useMemo(
    () => versions.find((version) => version.id === openId) ?? null,
    [openId, versions],
  );
  const openStudent = useMemo(
    () => students.find((student) => student.id === openVersion?.student_id) ?? null,
    [openVersion, students],
  );

  useEffect(() => {
    setFeedback(openVersion?.teacher_feedback ?? '');
    setPaperScore(
      openVersion?.entered_on_paper && openVersion.score ? String(openVersion.score) : '',
    );
  }, [openVersion]);

  const questions = useMemo(
    () => parseHomeworkQuestions(openVersion?.questions),
    [openVersion],
  );
  const answers = useMemo(() => parseAnswers(openVersion?.answers), [openVersion]);

  /** Settle one answer by hand. A human decision always wins over an AI verdict. */
  const markOne = async (question: HomeworkQuestion, correct: boolean, note: string) => {
    if (!openVersion) return;
    const next: HomeworkAnswer[] = questions.map((item) => {
      const existing = answers.find((entry) => entry.question_id === item.id);
      if (item.id !== question.id) {
        return (
          existing ?? {
            question_id: item.id,
            answer: '',
            grading: item.grading,
            correct: null,
          }
        );
      }
      return {
        question_id: item.id,
        answer: existing?.answer ?? '',
        grading: item.grading,
        correct,
        feedback: note.trim() || existing?.feedback,
        awaiting_approval: false,
        teacher_marked: true,
      };
    });

    const pending = pendingCount(next);
    const status: VersionStatus = pending > 0 ? 'needs_review' : 'graded';
    try {
      await client.entities.homework_versions.update({
        id: String(openVersion.id),
        data: {
          answers: JSON.stringify(next),
          score: correctCount(next),
          total: questions.length,
          status,
        },
      });
      setVersions((prev) =>
        prev.map((version) =>
          version.id === openVersion.id
            ? {
                ...version,
                answers: JSON.stringify(next),
                score: correctCount(next),
                total: questions.length,
                status,
              }
            : version,
        ),
      );
    } catch (error) {
      toast.error(errorText(error));
    }
  };

  /** Return the work with a note. This is what makes it visible as "returned". */
  const returnWork = async () => {
    if (!openVersion || !openStudent || !assignment) return;
    setSaving(true);
    try {
      const pending = pendingCount(answers);
      if (pending > 0) {
        toast.error(`${pending} answer(s) still need your decision.`);
        return;
      }
      await client.entities.homework_versions.update({
        id: String(openVersion.id),
        data: { status: 'graded', teacher_feedback: feedback },
      });
      await logHomeworkEvent({
        student_id: openStudent.id,
        subject: assignment.subject,
        event: 'returned',
        title: assignment.title,
        note: `${openVersion.score ?? correctCount(answers)}/${questions.length}`,
      });
      toast.success(`Returned to ${openStudent.name}.`);
      await load();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  /**
   * Printed homework: the child worked on paper, so the teacher types the result
   * in. Deliberately manual — there is no scanning or handwriting recognition.
   */
  const savePaperResult = async () => {
    if (!openVersion || !openStudent || !assignment) return;
    const score = Number(paperScore);
    if (!Number.isFinite(score) || score < 0 || score > questions.length) {
      toast.error(`Enter a score between 0 and ${questions.length}.`);
      return;
    }
    setSaving(true);
    try {
      await client.entities.homework_versions.update({
        id: String(openVersion.id),
        data: {
          status: 'graded',
          score,
          total: questions.length,
          entered_on_paper: true,
          teacher_feedback: feedback,
          submitted_at: new Date().toISOString(),
        },
      });
      await logHomeworkEvent({
        student_id: openStudent.id,
        subject: assignment.subject,
        event: 'paper_result',
        title: assignment.title,
        note: `${score}/${questions.length} on paper`,
      });
      toast.success('Paper result recorded.');
      await load();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  const printOne = () => {
    if (!assignment || !openVersion || !openStudent) return;
    const ok = printWorksheets({
      title: assignment.title,
      className: settings?.class_name ?? 'My class',
      subject: assignment.subject,
      instructions: assignment.instructions,
      assignedDate: assignment.assigned_date,
      dueDate: assignment.due_date,
      sheets: [{ studentName: openStudent.name, questions }],
    });
    if (!ok) toast.error('Your browser blocked the print window. Allow pop-ups and try again.');
  };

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
        <SignInPanel blurb="Sign in to review your students' homework." />
      </AppShell>
    );
  }

  if (!assignment) {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <EmptyState
          title="Homework not found"
          body="This homework may have been removed, or it belongs to another teacher."
          action={
            <Link to="/teacher/homework">
              <Button>Back to homework</Button>
            </Link>
          }
        />
      </AppShell>
    );
  }

  const handedIn = versions.filter(
    (version) => version.status === 'submitted' || version.status === 'needs_review' || version.status === 'graded',
  ).length;
  const rtl = assignment.subject === 'arabic';

  return (
    <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
      <div className="space-y-6">
        <Link
          to="/teacher/homework"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to homework
        </Link>

        <SectionTitle
          title={assignment.title}
          hint={assignment.instructions || 'No extra instructions were given.'}
        />

        <div className="flex flex-wrap items-center gap-2 rounded-3xl border-2 border-border bg-card p-4">
          <SubjectBadge subject={assignment.subject} size="sm" />
          <Badge variant="secondary" className="rounded-full text-[11px]">
            {HOMEWORK_MODES[assignment.mode ?? 'teacher'].label}
          </Badge>
          {assignment.delivery && (
            <Badge variant="outline" className="rounded-full text-[11px]">
              {DELIVERY_LABELS[assignment.delivery]}
            </Badge>
          )}
          {assignment.hw_difficulty ? (
            <Badge variant="outline" className="rounded-full text-[11px]">
              {difficultyLabel(assignment.hw_difficulty)}
            </Badge>
          ) : null}
          <span className="tabular ml-auto text-sm font-semibold text-muted-foreground">
            {handedIn} of {versions.length} handed in
          </span>
        </div>

        {versions.length > 0 && (
          <Progress value={Math.round((handedIn / versions.length) * 100)} className="h-2.5" />
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {versions.map((version) => {
            const student = students.find((row) => row.id === version.student_id);
            const status = (version.status ?? 'assigned') as VersionStatus;
            const versionAnswers = parseAnswers(version.answers);
            const waiting = pendingCount(versionAnswers);
            return (
              <Card
                key={version.id}
                className={cn(
                  'rounded-3xl border-2 transition-shadow duration-200 ease-out-quart hover:md:shadow-lg',
                  openId === version.id && 'border-primary',
                )}
              >
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base font-bold">
                      {student?.avatar ? `${student.avatar} ` : ''}
                      {student?.name ?? `Student ${version.student_id}`}
                    </p>
                    <Badge
                      className={cn(
                        'rounded-full text-[11px]',
                        status === 'graded'
                          ? 'bg-mastered text-white'
                          : status === 'needs_review'
                            ? 'bg-improving text-white'
                            : status === 'submitted'
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-secondary text-secondary-foreground',
                      )}
                    >
                      {VERSION_STATUS_LABELS[status]}
                    </Badge>
                    {version.entered_on_paper && (
                      <Badge variant="outline" className="rounded-full text-[11px]">
                        on paper
                      </Badge>
                    )}
                  </div>

                  <p className="tabular text-xs text-muted-foreground">
                    {status === 'graded' || status === 'needs_review'
                      ? `${version.score ?? 0} of ${version.total ?? 0} right`
                      : `${parseHomeworkQuestions(version.questions).length} questions`}
                    {version.session_count ? ` · ${version.session_count} session(s)` : ''}
                    {version.revision_count ? ` · ${version.revision_count} revision(s)` : ''}
                  </p>

                  {waiting > 0 && (
                    <p className="text-xs font-semibold text-improving">
                      {waiting} answer(s) need you
                    </p>
                  )}

                  <Button
                    size="sm"
                    variant={openId === version.id ? 'default' : 'outline'}
                    className={openId === version.id ? undefined : '!bg-transparent hover:!bg-transparent'}
                    onClick={() => setOpenId(openId === version.id ? null : version.id)}
                  >
                    <FileText className="mr-1.5 h-3.5 w-3.5" />
                    {openId === version.id ? 'Close' : 'Open their version'}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {openVersion && openStudent && (
          <Card className="rounded-3xl border-2 border-primary/30">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 font-display">
                {openStudent.name}'s homework
                <Badge variant="secondary" className="rounded-full text-[11px]">
                  {VERSION_STATUS_LABELS[(openVersion.status ?? 'assigned') as VersionStatus]}
                </Badge>
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto !bg-transparent hover:!bg-transparent"
                  onClick={printOne}
                >
                  <Printer className="mr-1.5 h-3.5 w-3.5" /> Print this version
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="rounded-2xl bg-secondary/50 p-3.5 text-xs text-muted-foreground">
                This is the exact homework {openStudent.name} received. It stays as it was sent, even
                if your class mix or difficulty has changed since.
              </p>

              <ol className="space-y-3">
                {questions.map((question, index) => (
                  <MarkingRow
                    key={question.id}
                    index={index + 1}
                    question={question}
                    answer={answers.find((entry) => entry.question_id === question.id)}
                    onMark={(correct, note) => markOne(question, correct, note)}
                    rtl={rtl}
                  />
                ))}
              </ol>

              <div className="space-y-2">
                <Label htmlFor="hw-feedback">A note back to {openStudent.name}</Label>
                <Textarea
                  id="hw-feedback"
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  placeholder="You handled the tricky ones well. Let's look at question 4 together tomorrow."
                  className="min-h-20 rounded-2xl"
                />
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <Button onClick={returnWork} disabled={saving}>
                  <Send className="mr-1.5 h-4 w-4" /> Return with this note
                </Button>

                {assignment.delivery !== 'app' && (
                  <div className="flex flex-wrap items-end gap-2 rounded-2xl border-2 border-dashed border-border p-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="hw-paper" className="text-xs">
                        Paper result out of {questions.length}
                      </Label>
                      <Input
                        id="hw-paper"
                        type="number"
                        min={0}
                        max={questions.length}
                        value={paperScore}
                        onChange={(event) => setPaperScore(event.target.value)}
                        className="w-24"
                      />
                    </div>
                    <Button
                      variant="outline"
                      className="!bg-transparent hover:!bg-transparent"
                      onClick={savePaperResult}
                      disabled={saving}
                    >
                      <Check className="mr-1.5 h-4 w-4" /> Record paper result
                    </Button>
                  </div>
                )}
              </div>

              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <X className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                Printed work is typed in by you. ZakiLearn does not scan or read handwriting.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}