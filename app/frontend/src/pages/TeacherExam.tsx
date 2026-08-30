/**
 * Exam builder.
 *
 * The AI drafts; the teacher reviews, edits, adds or removes questions, and only
 * then sends it. Both versions are stored: exactly what the AI produced and what
 * the teacher changed it to.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  FileText,
  HelpCircle,
  ListChecks,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  AiDraftOption,
  AttemptRow,
  ExamQuestion,
  ExamRow,
  SUBJECTS,
  StudentRow,
  SubjectKey,
  client,
  effectiveFocus,
  errorText,
  generateExamDraftOptions,
  parseQuestions,
  studentSubjects,
  topicLabel,
} from '@/lib/zaki';
import {
  AiOptionReview,
  AppShell,
  EmptyState,
  FocusPicker,
  LoadingRows,
  QuestionReviewItem,
  SectionTitle,
  SignInPanel,
  Spinner,
  choiceLetter,
  useAuth,
} from '@/components/zaki-ui';
import { TEACHER_TABS, useClassSettings } from './Teacher';

export default function TeacherExam() {
  const { state } = useAuth();
  const authed = state === 'authenticated';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { settings } = useClassSettings(authed);

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentId, setStudentId] = useState<string>(searchParams.get('student') ?? '');
  const [subject, setSubject] = useState<SubjectKey>('english');
  const [extraFocus, setExtraFocus] = useState<string[]>([]);
  const [questionCount, setQuestionCount] = useState(5);
  const [lowStakes, setLowStakes] = useState(false);
  const [delivery, setDelivery] = useState<'digital' | 'print'>('digital');
  const [loading, setLoading] = useState(true);
  const [drafting, setDrafting] = useState(false);
  const [aiVersion, setAiVersion] = useState<ExamQuestion[]>([]);
  const [draft, setDraft] = useState<ExamQuestion[]>([]);
  /** Zaki's drafts wait here until the teacher picks one to work on. */
  const [draftOptions, setDraftOptions] = useState<AiDraftOption<ExamQuestion[]>[]>([]);
  const [draftChoiceId, setDraftChoiceId] = useState<string | null>(null);
  const [weakConcepts, setWeakConcepts] = useState<string[]>([]);
  const [hasHistory, setHasHistory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pastExams, setPastExams] = useState<ExamRow[]>([]);

  const student = students.find((s) => String(s.id) === studentId) ?? null;

  useEffect(() => {
    if (!authed) return;
    (async () => {
      setLoading(true);
      try {
        const res = await client.entities.students.query({ sort: '-created_at', limit: 60 });
        const list = (res?.data?.items ?? []) as StudentRow[];
        setStudents(list);
        if (!studentId && list.length) setStudentId(String(list[0].id));
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  /** Pull this student's own mistake history — nothing about anyone else. */
  useEffect(() => {
    if (!student) return;
    setExtraFocus([]);
    setDraft([]);
    setAiVersion([]);
    setDraftOptions([]);
    setDraftChoiceId(null);
    const subjects = studentSubjects(student);
    if (!subjects.includes(subject)) setSubject(subjects[0]);
    (async () => {
      try {
        const [attemptRes, examRes] = await Promise.all([
          client.entities.exam_attempts.query({
            query: { student_id: student.id, is_correct: false },
            sort: '-created_at',
            limit: 60,
          }),
          client.entities.exams.query({
            query: { student_id: student.id },
            sort: '-created_at',
            limit: 20,
          }),
        ]);
        const attempts = (attemptRes?.data?.items ?? []) as AttemptRow[];
        const exams = (examRes?.data?.items ?? []) as ExamRow[];
        const counts = new Map<string, number>();
        attempts.forEach((a) => {
          if (a.concept) counts.set(a.concept, (counts.get(a.concept) ?? 0) + 1);
        });
        setWeakConcepts(
          Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([concept, count]) => `${concept} (missed ${count}x)`),
        );
        setPastExams(exams);
        setHasHistory(attempts.length > 0 || exams.some((e) => e.status === 'completed'));
      } catch (error) {
        toast.error(errorText(error));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.id, subject]);

  const focus = effectiveFocus(student, settings);
  const subjectPrefix = subject.slice(0, 2);
  const inheritedForSubject = focus.classDefaults.filter((id) => id.startsWith(subjectPrefix));
  const savedExceptions = focus.exceptions.filter((id) => id.startsWith(subjectPrefix));
  const activeFocus = Array.from(
    new Set([...inheritedForSubject, ...savedExceptions, ...extraFocus]),
  );

  const toggleExtra = (topicId: string) =>
    setExtraFocus((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId],
    );

  /** Save the picked exceptions onto the student so they persist. */
  const saveAsException = useCallback(async () => {
    if (!student || !extraFocus.length) return;
    const merged = Array.from(new Set([...focus.exceptions, ...extraFocus]));
    try {
      await client.entities.students.update({
        id: String(student.id),
        data: { focus_overrides: JSON.stringify(merged) },
      });
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id ? { ...s, focus_overrides: JSON.stringify(merged) } : s,
        ),
      );
      setExtraFocus([]);
      toast.success(`Saved as an individual exception for ${student.name}.`);
    } catch (error) {
      toast.error(errorText(error));
    }
  }, [extraFocus, focus.exceptions, student]);

  const runDraft = useCallback(async () => {
    if (!student) {
      toast.error('Pick a student first.');
      return;
    }
    setDrafting(true);
    setDraft([]);
    setAiVersion([]);
    setDraftChoiceId(null);
    try {
      const options = await generateExamDraftOptions({
        student,
        subject,
        focusTopics: activeFocus,
        questionCount,
        weakConcepts,
        startingPoint: student.starting_point,
        hasHistory,
        lowStakes,
      });
      setDraftOptions(options);
      toast.success('Zaki drafted options. Choose one to review and edit.');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setDrafting(false);
    }
  }, [activeFocus, hasHistory, lowStakes, questionCount, student, subject, weakConcepts]);

  const updateQuestion = (id: string, patch: Partial<ExamQuestion>) =>
    setDraft((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));

  const removeQuestion = (id: string) => setDraft((prev) => prev.filter((q) => q.id !== id));

  const addQuestion = () =>
    setDraft((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        topic_id: activeFocus[0] ?? '',
        concept: 'teacher written',
        passage: '',
        prompt: '',
        answer: '',
        explanation: '',
      },
    ]);

  const edited = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(aiVersion),
    [aiVersion, draft],
  );

  const sendExam = useCallback(
    async (status: 'draft' | 'sent') => {
      if (!student || !draft.length) return;
      const incomplete = draft.some((q) => !q.prompt.trim() || !q.answer.trim());
      if (incomplete) {
        toast.error('Every question needs a prompt and an answer before it can go out.');
        return;
      }
      setSaving(true);
      try {
        await client.entities.exams.create({
          data: {
            student_id: student.id,
            subject,
            title: `${SUBJECTS[subject].label} — ${
              lowStakes ? 'daily warm-up' : activeFocus.length ? topicLabel(activeFocus[0]) : 'review'
            }`,
            status,
            source: lowStakes ? 'daily' : 'ai',
            focus_topics: JSON.stringify(activeFocus),
            ai_version: JSON.stringify(aiVersion),
            current_version: JSON.stringify(draft),
            edited_by_teacher: edited,
            delivery,
            score: 0,
            total: draft.length,
            version_note: edited
              ? `Teacher changed ${Math.abs(draft.length - aiVersion.length)} question count and edited wording`
              : 'Sent exactly as Zaki drafted it',
          },
        });
        toast.success(
          status === 'sent'
            ? `Exam sent to ${student.name}. Both versions were saved.`
            : 'Saved as a draft with full version history.',
        );
        setDraft([]);
        setAiVersion([]);
        setDraftOptions([]);
        setDraftChoiceId(null);
        navigate(`/teacher/student/${student.id}`);
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setSaving(false);
      }
    },
    [activeFocus, aiVersion, delivery, draft, edited, lowStakes, navigate, student, subject],
  );

  if (state === 'loading') {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <LoadingRows rows={3} />
      </AppShell>
    );
  }

  if (!authed) {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <SignInPanel blurb="Sign in to draft exams for your own students." />
      </AppShell>
    );
  }

  return (
    <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
      <div className="space-y-6">
        <SectionTitle
          title="Build an exam"
          hint="Zaki drafts from this student's own past mistakes. You edit it, then you send it."
        />

        {loading ? (
          <LoadingRows rows={2} />
        ) : students.length === 0 ? (
          <EmptyState
            title="Add a student first"
            body="Exams are always built for one specific student, so there is nothing to draft yet."
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="space-y-4 lg:col-span-2">
              <Card className="rounded-3xl border-2">
                <CardContent className="space-y-4 p-5">
                  <div className="space-y-2">
                    <Label>Student</Label>
                    <Select value={studentId} onValueChange={setStudentId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pick a student" />
                      </SelectTrigger>
                      <SelectContent>
                        {students.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.avatar} {s.name} — grade {s.grade || '—'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Subject</Label>
                    <div className="flex flex-wrap gap-2">
                      {studentSubjects(student).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSubject(key)}
                          className={cn(
                            'rounded-full border px-3 py-1.5 text-sm font-bold transition-all duration-150 ease-out-quart',
                            subject === key
                              ? `${SUBJECTS[key].bg} border-transparent text-white`
                              : 'border-border bg-card',
                          )}
                        >
                          {SUBJECTS[key].emoji} {SUBJECTS[key].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-secondary/60 p-4">
                    {hasHistory ? (
                      <>
                        <p className="text-sm font-bold">This student's own weak spots</p>
                        {weakConcepts.length ? (
                          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                            {weakConcepts.map((concept) => (
                              <li key={concept}>• {concept}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-sm text-muted-foreground">
                            No repeated mistakes recorded yet.
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-bold">No history yet</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {student?.starting_point
                            ? `Starting from your note: "${student.starting_point}"`
                            : 'Add a starting point on the student profile so Zaki knows where to begin.'}
                        </p>
                        <p className="mt-1.5 text-xs text-muted-foreground">
                          From exam two onward Zaki adapts to real results.
                        </p>
                      </>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="q-count">Questions</Label>
                      <Input
                        id="q-count"
                        type="number"
                        min={3}
                        max={10}
                        value={questionCount}
                        onChange={(e) => setQuestionCount(Number(e.target.value) || 5)}
                        className="tabular"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Delivery</Label>
                      <Select
                        value={delivery}
                        onValueChange={(v) => setDelivery(v as 'digital' | 'print')}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="digital">In the app</SelectItem>
                          <SelectItem value="print">Printed paper</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 rounded-2xl bg-accent/50 p-3.5">
                    <Switch id="low-stakes" checked={lowStakes} onCheckedChange={setLowStakes} />
                    <Label htmlFor="low-stakes" className="text-sm">
                      Short daily low-stakes warm-up
                    </Label>
                  </div>

                  <Button onClick={runDraft} disabled={drafting} size="lg" className="w-full">
                    {drafting ? (
                      <Spinner label="Zaki is drafting options..." />
                    ) : (
                      <>
                        <Wand2 className="mr-1.5 h-4 w-4" /> Draft the exam
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              <Card className="rounded-3xl border-2">
                <CardContent className="space-y-3 p-5">
                  <Label>Topic focus</Label>
                  <FocusPicker
                    subject={subject}
                    selected={Array.from(new Set([...savedExceptions, ...extraFocus]))}
                    onToggle={toggleExtra}
                    inherited={inheritedForSubject}
                    appliesToLabel={student ? `${student.name} only` : undefined}
                  />
                  {extraFocus.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="!bg-transparent hover:!bg-transparent"
                      onClick={saveAsException}
                    >
                      Keep as an individual exception
                    </Button>
                  )}
                </CardContent>
              </Card>

              {pastExams.length > 0 && (
                <Card className="rounded-3xl border-2">
                  <CardContent className="space-y-2.5 p-5">
                    <Label className="flex items-center gap-1.5">
                      <FileText className="h-4 w-4" /> Exam history
                    </Label>
                    {pastExams.slice(0, 5).map((exam) => (
                      <div
                        key={exam.id}
                        className="flex flex-wrap items-center gap-2 rounded-2xl bg-secondary/50 p-3 text-sm"
                      >
                        <span className="font-semibold">{exam.title}</span>
                        <Badge variant="secondary" className="rounded-full text-[11px]">
                          {exam.status}
                        </Badge>
                        {exam.edited_by_teacher && (
                          <Badge className="rounded-full text-[11px]">Teacher edited</Badge>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Review and edit pane. */}
            <div className="lg:col-span-3">
              {draft.length === 0 && draftOptions.length > 0 ? (
                <AiOptionReview
                  title="Zaki's drafts — choose one to review and edit"
                  options={draftOptions}
                  selectedId={draftChoiceId}
                  onSelect={(option) => {
                    setAiVersion(option.value);
                    setDraft(option.value.map((q) => ({ ...q })));
                    setDraftChoiceId(option.id);
                    toast.success('Loaded for editing. Nothing goes out until you send it.');
                  }}
                  renderPreview={(option) => (
                    <ol className="space-y-2">
                      {option.value.map((question, qi) => (
                        <QuestionReviewItem
                          key={question.id}
                          index={qi + 1}
                          passage={question.passage}
                          prompt={question.prompt}
                          choices={question.choices}
                          rtl={SUBJECTS[subject].rtl}
                        />
                      ))}
                    </ol>
                  )}
                />
              ) : draft.length === 0 ? (
                <EmptyState
                  title="No draft yet"
                  body="Pick the focus topics, then let Zaki draft. Everything it writes arrives here as options you choose from, rewrite or delete."
                />
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-primary/25 bg-primary/5 p-4">
                    <Sparkles className="h-5 w-5 text-primary" />
                    <p className="text-sm font-semibold">
                      The draft you chose — review before it goes out.
                    </p>
                    {edited && <Badge className="rounded-full">You have made edits</Badge>}
                    <Button
                      size="sm"
                      variant="outline"
                      className="!bg-transparent hover:!bg-transparent"
                      onClick={() => setDraft(aiVersion.map((q) => ({ ...q })))}
                      disabled={!edited}
                    >
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Back to Zaki's version
                    </Button>
                    {draftOptions.length > 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setDraft([]);
                          setAiVersion([]);
                          setDraftChoiceId(null);
                        }}
                      >
                        See the other option
                      </Button>
                    )}
                  </div>

                  {draft.map((question, i) => (
                    <Card key={question.id} className="rounded-3xl border-2">
                      <CardContent className="space-y-3 p-5">
                        <div className="flex items-center gap-2">
                          <span className="tabular font-display text-sm font-bold text-muted-foreground">
                            Q{i + 1}
                          </span>
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            {topicLabel(question.topic_id) || 'unassigned topic'}
                          </Badge>
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            {question.concept}
                          </Badge>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="ml-auto h-8 w-8 text-destructive"
                            onClick={() => removeQuestion(question.id)}
                            aria-label={`Remove question ${i + 1}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>

                        <div className="rounded-2xl border-2 border-dashed border-improving/50 bg-improving/[0.07] p-3.5">
                          <Label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-improving">
                            <BookOpen className="h-3.5 w-3.5" /> Supporting material — optional
                          </Label>
                          <Textarea
                            value={question.passage ?? ''}
                            onChange={(e) =>
                              updateQuestion(question.id, { passage: e.target.value })
                            }
                            className="min-h-16 rounded-xl bg-background/85 text-sm leading-6"
                            placeholder="Reading passage, word-problem setup or data the student reads first. Leave empty if the question stands alone."
                            aria-label={`Supporting material for question ${i + 1}`}
                          />
                        </div>

                        <div className="rounded-2xl border-2 border-l-[6px] border-primary/30 border-l-primary bg-primary/[0.08] p-3.5">
                          <Label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                            <HelpCircle className="h-3.5 w-3.5" /> The question itself
                          </Label>
                          <Textarea
                            value={question.prompt}
                            onChange={(e) => updateQuestion(question.id, { prompt: e.target.value })}
                            className="min-h-16 rounded-xl bg-background/85 font-medium"
                            placeholder="Only the question, e.g. What is the main idea of this paragraph?"
                            aria-label={`Prompt for question ${i + 1}`}
                          />
                        </div>

                        {question.choices && (
                          <div className="rounded-2xl border-2 border-border bg-secondary/45 p-3.5">
                            <Label className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                              <ListChecks className="h-3.5 w-3.5" /> Answer choices
                            </Label>
                            <div className="space-y-2">
                              {question.choices.map((choice, ci) => (
                                <div key={ci} className="flex items-center gap-2">
                                  <span
                                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-border bg-card text-xs font-bold text-muted-foreground"
                                    aria-hidden
                                  >
                                    {choiceLetter(ci)}
                                  </span>
                                  <Input
                                    value={choice}
                                    onChange={(e) => {
                                      const next = [...(question.choices ?? [])];
                                      next[ci] = e.target.value;
                                      updateQuestion(question.id, { choices: next });
                                    }}
                                    className="bg-background/85"
                                    aria-label={`Choice ${ci + 1} for question ${i + 1}`}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label className="text-xs">Answer</Label>
                            <Input
                              value={question.answer}
                              onChange={(e) =>
                                updateQuestion(question.id, { answer: e.target.value })
                              }
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">Explanation shown after tutoring</Label>
                            <Input
                              value={question.explanation}
                              onChange={(e) =>
                                updateQuestion(question.id, { explanation: e.target.value })
                              }
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}

                  <Button
                    variant="outline"
                    className="w-full !bg-transparent hover:!bg-transparent"
                    onClick={addQuestion}
                  >
                    <Plus className="mr-1.5 h-4 w-4" /> Add my own question
                  </Button>

                  <div className="sticky bottom-4 flex flex-wrap gap-3 rounded-3xl border-2 border-border glass-panel p-4">
                    <Button size="lg" onClick={() => sendExam('sent')} disabled={saving}>
                      {delivery === 'print' ? (
                        <>
                          <Printer className="mr-1.5 h-4 w-4" /> Send as printed paper
                        </>
                      ) : (
                        <>
                          <Send className="mr-1.5 h-4 w-4" /> Send to {student?.name}
                        </>
                      )}
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      className="!bg-transparent hover:!bg-transparent"
                      onClick={() => sendExam('draft')}
                      disabled={saving}
                    >
                      Save as draft
                    </Button>
                    <p className="w-full text-xs text-muted-foreground">
                      Both Zaki's original and your edited version are stored with this exam.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}