/**
 * Teacher console.
 *
 * Shows only this teacher's own students. Class-wide defaults live at the top and
 * every student inherits them; a student carrying individual exceptions is drawn
 * in the accent colour instead of neutral.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Info, Plus, Settings2, Sparkles, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
  AttemptRow,
  ClassSettingsRow,
  DEFAULT_DIFFICULTY,
  DEFAULT_HOMEWORK_MIX,
  HomeworkMix,
  MasteryRow,
  MistakeResolutionRow,
  SUBJECTS,
  SUBJECT_ORDER,
  StudentRow,
  SubjectKey,
  buildConceptFlags,
  classHomeworkMix,
  client,
  effectiveFocus,
  errorText,
  guidingAttemptsFor,
  hasIndividualExceptions,
  isMixComplete,
  loadMistakeResolutions,
  mixToFields,
  parseList,
  studentHomeworkMix,
  studentSubjects,
  studentsInClass,
  topicLabel,
} from '@/lib/zaki';
import {
  DifficultySlider,
  HomeworkMixControls,
  MixSummary,
} from '@/components/homework-mix';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AppShell,
  EmptyState,
  FocusPicker,
  LoadingRows,
  SectionTitle,
  SignInPanel,
  SubjectBadge,
  useAuth,
} from '@/components/zaki-ui';

export const TEACHER_TABS = [
  { to: '/teacher', label: 'Students' },
  { to: '/teacher/homework', label: 'Homework' },
  { to: '/teacher/exam', label: 'Build an exam' },
  { to: '/teacher/lesson', label: "Today's lesson" },
  { to: '/teacher/rewards', label: 'Rewards' },
];

const AVATARS = ['🦊', '🐨', '🦉', '🐢', '🦁', '🐼', '🐝', '🦄'];

/**
 * Every named class this teacher owns, plus whichever one is on screen.
 *
 * A teacher may run several classes, so this loads the whole list. Students
 * created before classes existed carry no `class_id`; they belong to the first
 * class, which is what `firstClassId` is for.
 */
export function useClassSettings(enabled: boolean) {
  const [classes, setClasses] = useState<ClassSettingsRow[]>([]);
  const [activeClassId, setActiveClassId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const res = await client.entities.class_settings.query({ sort: 'created_at', limit: 50 });
      let items = (res?.data?.items ?? []) as ClassSettingsRow[];
      if (!items.length) {
        const created = await client.entities.class_settings.create({
          data: {
            class_name: 'My class',
            default_focus: JSON.stringify([]),
            guiding_attempts: 2,
            show_improving_to_students: true,
            ...mixToFields(DEFAULT_HOMEWORK_MIX),
            hw_difficulty: DEFAULT_DIFFICULTY,
          },
        });
        const row = (created?.data ?? null) as ClassSettingsRow | null;
        items = row ? [row] : [];
      }
      setClasses(items);
      setActiveClassId((prev) =>
        prev && items.some((row) => row.id === prev) ? prev : items[0]?.id ?? null,
      );
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    load();
  }, [load]);

  const settings = useMemo(
    () => classes.find((row) => row.id === activeClassId) ?? classes[0] ?? null,
    [activeClassId, classes],
  );

  /** Replace one class in place, so the other classes keep their own values. */
  const setSettings = useCallback((next: ClassSettingsRow | null) => {
    if (!next) return;
    setClasses((prev) => prev.map((row) => (row.id === next.id ? next : row)));
  }, []);

  return {
    settings,
    setSettings,
    classes,
    activeClassId,
    setActiveClassId,
    firstClassId: classes[0]?.id ?? null,
    loading,
    reload: load,
  };
}

export default function Teacher() {
  const { state } = useAuth();
  const authed = state === 'authenticated';
  const {
    settings,
    setSettings,
    classes,
    activeClassId,
    setActiveClassId,
    firstClassId,
    reload: reloadSettings,
  } = useClassSettings(authed);

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [mastery, setMastery] = useState<MasteryRow[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [resolutions, setResolutions] = useState<MistakeResolutionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState<SubjectKey>('english');

  const loadAll = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [studentRes, masteryRes, attemptRes] = await Promise.all([
        client.entities.students.query({ sort: '-created_at', limit: 60 }),
        client.entities.mastery_records.query({ limit: 400 }),
        client.entities.exam_attempts.query({ query: { is_correct: false }, limit: 400 }),
      ]);
      setStudents((studentRes?.data?.items ?? []) as StudentRow[]);
      setMastery((masteryRes?.data?.items ?? []) as MasteryRow[]);
      setAttempts((attemptRes?.data?.items ?? []) as AttemptRow[]);
      setResolutions(await loadMistakeResolutions());
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [authed]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  /**
   * Concepts one student has missed repeatedly across reworded questions,
   * minus anything a teacher has already marked as handled in person.
   */
  const repeatFlags = useMemo(() => {
    const byStudent = new Map<number, AttemptRow[]>();
    attempts.forEach((attempt) => {
      if (!attempt.concept) return;
      byStudent.set(attempt.student_id, [...(byStudent.get(attempt.student_id) ?? []), attempt]);
    });
    const flags = new Map<number, string[]>();
    byStudent.forEach((rows, studentId) => {
      const concepts = buildConceptFlags(
        rows,
        resolutions.filter((r) => r.student_id === studentId),
      )
        .filter((flag) => flag.active)
        .map((flag) => flag.concept);
      if (concepts.length) flags.set(studentId, concepts);
    });
    return flags;
  }, [attempts, resolutions]);

  const masteryFor = useCallback(
    (studentId: number) => mastery.filter((m) => m.student_id === studentId),
    [mastery],
  );

  const saveClassDefaults = useCallback(
    async (patch: Partial<ClassSettingsRow>) => {
      if (!settings) return;
      try {
        const res = await client.entities.class_settings.update({
          id: String(settings.id),
          data: patch,
        });
        setSettings((res?.data ?? { ...settings, ...patch }) as ClassSettingsRow);
        toast.success('Class defaults saved. Every student inherits these.');
      } catch (error) {
        toast.error(errorText(error));
      }
    },
    [setSettings, settings],
  );

  /** Only the children sitting in the class currently on screen. */
  const classStudents = useMemo(
    () => studentsInClass(students, activeClassId ?? 0, firstClassId ?? 0),
    [activeClassId, firstClassId, students],
  );

  const classFocus = parseList(settings?.default_focus);

  const toggleClassTopic = (topicId: string) => {
    const next = classFocus.includes(topicId)
      ? classFocus.filter((id) => id !== topicId)
      : [...classFocus, topicId];
    saveClassDefaults({ default_focus: JSON.stringify(next) });
  };

  if (state === 'loading') {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <LoadingRows rows={4} />
      </AppShell>
    );
  }

  if (!authed) {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <SignInPanel blurb="Your teacher console shows only the students on your own roster." />
      </AppShell>
    );
  }

  return (
    <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
      <div className="space-y-8">
        {/* Class-wide defaults, inherited by everyone. */}
        <section>
          <SectionTitle
            title={settings?.class_name ?? 'My class'}
            hint="Defaults every student inherits. Individual exceptions layer on top of these."
            action={
              <div className="flex flex-wrap items-center gap-2">
                {classes.length > 1 && (
                  <Select
                    value={activeClassId ? String(activeClassId) : ''}
                    onValueChange={(value) => setActiveClassId(Number(value))}
                  >
                    <SelectTrigger className="h-10 w-[180px] rounded-2xl border-2">
                      <SelectValue placeholder="Choose a class" />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((row) => (
                        <SelectItem key={row.id} value={String(row.id)}>
                          {row.class_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <NewClassDialog
                  onCreated={(newId) => {
                    setActiveClassId(newId);
                    reloadSettings();
                  }}
                />
                <ClassSettingsDialog
                  settings={settings}
                  onSave={saveClassDefaults}
                  studentCount={classStudents.length}
                />
              </div>
            }
          />
          <Card className="rounded-3xl border-2">
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap gap-2">
                {SUBJECT_ORDER.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSubject(key)}
                    className={cn(
                      'rounded-full border px-3.5 py-1.5 text-sm font-bold transition-all duration-150 ease-out-quart',
                      subject === key
                        ? `${SUBJECTS[key].bg} border-transparent text-white`
                        : 'border-border bg-card hover:md:border-primary/40',
                    )}
                  >
                    {SUBJECTS[key].emoji} {SUBJECTS[key].label}
                  </button>
                ))}
              </div>
              <div>
                <Label className="mb-2 block">Default exam focus for the whole class</Label>
                <FocusPicker
                  subject={subject}
                  selected={classFocus.filter((id) => id.startsWith(subject.slice(0, 2)))}
                  onToggle={toggleClassTopic}
                  appliesToLabel={
                    classStudents.length
                      ? classStudents.map((s) => s.name).join(', ')
                      : 'no students in this class yet'
                  }
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-secondary/60 p-4">
                <div className="flex items-center gap-2">
                  <Label htmlFor="class-guiding" className="text-sm">
                    Guiding questions before Zaki explains
                  </Label>
                  <Input
                    id="class-guiding"
                    type="number"
                    min={1}
                    max={5}
                    value={settings?.guiding_attempts ?? 2}
                    onChange={(e) =>
                      saveClassDefaults({ guiding_attempts: Number(e.target.value) || 2 })
                    }
                    className="tabular w-16"
                  />
                </div>
                <div className="flex items-center gap-2.5">
                  <Switch
                    id="show-improving"
                    checked={settings?.show_improving_to_students !== false}
                    onCheckedChange={(checked) =>
                      saveClassDefaults({ show_improving_to_students: checked })
                    }
                  />
                  <Label htmlFor="show-improving" className="text-sm">
                    Students can see their own still-improving list
                  </Label>
                </div>
              </div>

              <ClassHomeworkMixPanel settings={settings} onSave={saveClassDefaults} />
            </CardContent>
          </Card>
        </section>

        {/* Roster. */}
        <section>
          <SectionTitle
            title="Your students"
            hint="Neutral means following class defaults only. Accent means this student has individual exceptions."
            action={<NewStudentDialog onCreated={loadAll} classId={activeClassId} />}
          />

          {loading ? (
            <LoadingRows rows={3} />
          ) : classStudents.length === 0 ? (
            <EmptyState
              title="No students in this class yet"
              body="Add a student profile with an avatar, grade and subjects. A parent can also create the profile and request to link with you."
              action={<NewStudentDialog onCreated={loadAll} classId={activeClassId} />}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {classStudents.map((student) => (
                <StudentCard
                  key={student.id}
                  student={student}
                  settings={settings}
                  mastery={masteryFor(student.id)}
                  repeatConcepts={repeatFlags.get(student.id) ?? []}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function StudentCard({
  student,
  settings,
  mastery,
  repeatConcepts,
}: {
  student: StudentRow;
  settings: ClassSettingsRow | null;
  mastery: MasteryRow[];
  repeatConcepts: string[];
}) {
  const exceptions = hasIndividualExceptions(student);
  const { exceptions: focusExceptions } = effectiveFocus(student, settings);
  const masteredCount = mastery.filter((m) => m.status === 'mastered').length;
  const improving = mastery.filter((m) => m.status !== 'mastered');
  const selfPractice = mastery.filter((m) => m.mastered_via_self_practice).length;

  const differences: string[] = [];
  if (focusExceptions.length)
    differences.push(`${focusExceptions.length} extra focus topic(s) beyond the class default`);
  if (student.guiding_attempts && student.guiding_attempts > 0)
    differences.push(`${student.guiding_attempts} guiding questions instead of the class setting`);
  if (student.show_improving === 'hide')
    differences.push('still-improving list hidden from this student');
  if (student.show_improving === 'show')
    differences.push('still-improving list always shown to this student');
  if (student.hw_mix_override) differences.push('own Homework Mix instead of the class default');
  if (student.hw_difficulty && student.hw_difficulty > 0)
    differences.push('own homework difficulty');

  const { mix: homeworkMix, inherited: mixInherited } = studentHomeworkMix(student, settings);

  return (
    <Card
      className={cn(
        'rounded-3xl border-2 transition-transform duration-200 ease-out-quart hover:md:-translate-y-0.5',
        exceptions ? 'border-accent-foreground/40 bg-accent/30' : 'border-border',
      )}
    >
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card text-2xl">
            {student.avatar || '🙂'}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/teacher/student/${student.id}`}
                className="font-display text-lg font-bold hover:underline"
              >
                {student.name}
              </Link>
              {exceptions ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex cursor-help items-center gap-1 rounded-full bg-accent-foreground/10 px-2 py-0.5 text-[11px] font-bold text-accent-foreground">
                      <Info className="h-3 w-3" /> Has exceptions
                    </span>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <p className="font-semibold">Different from the class:</p>
                    <ul className="mt-1 list-disc pl-4 text-xs">
                      {differences.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </TooltipContent>
                </Tooltip>
              ) : (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                  Class defaults
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Grade {student.grade || '—'}
              {student.parent_link_status === 'pending' && ' · parent link waiting on approval'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {studentSubjects(student).map((key) => (
            <SubjectBadge key={key} subject={key} size="sm" />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-mastered/10 p-2.5">
            <p className="tabular font-display text-lg font-bold text-mastered">{masteredCount}</p>
            <p className="text-[11px] font-semibold text-muted-foreground">Mastered</p>
          </div>
          <div className="rounded-2xl bg-improving/10 p-2.5">
            <p className="tabular font-display text-lg font-bold text-improving">
              {improving.length}
            </p>
            <p className="text-[11px] font-semibold text-muted-foreground">Improving</p>
          </div>
          <div className="rounded-2xl bg-secondary p-2.5">
            <p className="tabular font-display text-lg font-bold">{selfPractice}</p>
            <p className="text-[11px] font-semibold text-muted-foreground">Via self-practice</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-secondary/60 px-3.5 py-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Homework Mix
          </span>
          <span className="flex items-center gap-2">
            <MixSummary mix={homeworkMix} />
            <span className="text-[11px] font-semibold text-muted-foreground">
              {mixInherited ? 'class default' : 'own mix'}
            </span>
          </span>
        </div>

        {repeatConcepts.length > 0 && (
          <div className="flex gap-2 rounded-2xl bg-destructive/10 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <p className="text-xs font-medium">
              Step in personally: the same idea keeps slipping — {repeatConcepts.slice(0, 2).join('; ')}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button size="sm" asChild>
            <Link to={`/teacher/student/${student.id}`}>Open full view</Link>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="!bg-transparent hover:!bg-transparent"
            asChild
          >
            <Link to={`/teacher/exam?student=${student.id}`}>
              <Sparkles className="mr-1.5 h-3.5 w-3.5" /> Draft an exam
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Class default Homework Mix and difficulty.
 *
 * Edits are held locally so the teacher can pass through an invalid total while
 * thinking. Saving is blocked until the four categories land on exactly 100%,
 * and nothing is ever redistributed on their behalf.
 */
function ClassHomeworkMixPanel({
  settings,
  onSave,
}: {
  settings: ClassSettingsRow | null;
  onSave: (patch: Partial<ClassSettingsRow>) => Promise<void>;
}) {
  const savedMix = classHomeworkMix(settings);
  const savedDifficulty = settings?.hw_difficulty ?? DEFAULT_DIFFICULTY;

  const [mix, setMix] = useState<HomeworkMix>(savedMix);
  const [difficulty, setDifficulty] = useState(savedDifficulty);
  const [saving, setSaving] = useState(false);

  // Reload the panel when the teacher switches to a different class.
  useEffect(() => {
    setMix(classHomeworkMix(settings));
    setDifficulty(settings?.hw_difficulty ?? DEFAULT_DIFFICULTY);
  }, [settings]);

  const complete = isMixComplete(mix);
  const savedKey = `${JSON.stringify(savedMix)}|${savedDifficulty}`;
  const draftKey = `${JSON.stringify(mix)}|${difficulty}`;
  const dirty = savedKey !== draftKey;

  const save = async () => {
    if (!complete) return;
    setSaving(true);
    try {
      await onSave({ ...mixToFields(mix), hw_difficulty: difficulty });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 rounded-2xl border-2 border-dashed border-border p-4 sm:p-5">
      <div>
        <h3 className="font-display text-base font-bold">Default Homework Mix</h3>
        <p className="text-sm text-muted-foreground">
          Where homework comes from, set once for the class. You decide the balance; Zaki chooses the
          concepts and questions inside each part for each child.
        </p>
      </div>

      <HomeworkMixControls mix={mix} onChange={setMix} disabled={saving} />

      <div className="rounded-2xl bg-secondary/60 p-4">
        <DifficultySlider
          value={difficulty}
          onChange={setDifficulty}
          disabled={saving}
          hint="Separate from the mix: the mix decides what homework is about, difficulty decides how hard it is. For personalised homework this is relative to each child's own level."
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={!complete || saving || !dirty}>
          {saving ? 'Saving...' : 'Save Homework Mix'}
        </Button>
        {dirty && complete && (
          <span className="text-xs font-semibold text-muted-foreground">Unsaved changes</span>
        )}
      </div>
    </div>
  );
}

/** A teacher can run several named classes. */
function NewClassDialog({ onCreated }: { onCreated: (newId: number) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      toast.error('Give the class a name.');
      return;
    }
    setSaving(true);
    try {
      const created = await client.entities.class_settings.create({
        data: {
          class_name: name.trim(),
          default_focus: JSON.stringify([]),
          guiding_attempts: 2,
          show_improving_to_students: true,
          ...mixToFields(DEFAULT_HOMEWORK_MIX),
          hw_difficulty: DEFAULT_DIFFICULTY,
        },
      });
      const row = (created?.data ?? null) as ClassSettingsRow | null;
      toast.success(`${name.trim()} created.`);
      setOpen(false);
      setName('');
      if (row?.id) onCreated(row.id);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="!bg-transparent hover:!bg-transparent">
          <Plus className="mr-1.5 h-4 w-4" /> New class
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a class</DialogTitle>
          <DialogDescription>
            Each class carries its own focus topics, guiding settings and Homework Mix.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="new-class-name">Class name</Label>
          <Input
            id="new-class-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Grade 4 English"
          />
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={saving}>
            {saving ? 'Creating...' : 'Create class'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ClassSettingsDialog({
  settings,
  onSave,
  studentCount,
}: {
  settings: ClassSettingsRow | null;
  onSave: (patch: Partial<ClassSettingsRow>) => Promise<void>;
  studentCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(settings?.class_name ?? 'My class');

  useEffect(() => {
    setName(settings?.class_name ?? 'My class');
  }, [settings?.class_name]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="!bg-transparent hover:!bg-transparent">
          <Settings2 className="mr-1.5 h-4 w-4" /> Class settings
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Class settings</DialogTitle>
          <DialogDescription>
            These apply to all {studentCount} student{studentCount === 1 ? '' : 's'} unless a student
            has their own exception.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="class-name">Class name</Label>
          <Input id="class-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <DialogFooter>
          <Button
            onClick={async () => {
              await onSave({ class_name: name.trim() || 'My class' });
              setOpen(false);
            }}
          >
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NewStudentDialog({
  onCreated,
  asParent = false,
  classId = null,
}: {
  onCreated: () => void;
  asParent?: boolean;
  /** Which class the new student joins. Parents create profiles outside a class. */
  classId?: number | null;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [username, setUsername] = useState('');
  const [subjects, setSubjects] = useState<SubjectKey[]>(['english']);
  const [startingPoint, setStartingPoint] = useState('');

  const toggleSubject = (key: SubjectKey) =>
    setSubjects((prev) => (prev.includes(key) ? prev.filter((s) => s !== key) : [...prev, key]));

  const submit = async () => {
    if (!name.trim()) {
      toast.error('Give the student a first name.');
      return;
    }
    setSaving(true);
    try {
      await client.entities.students.create({
        data: {
          name: name.trim(),
          avatar,
          grade: grade.trim(),
          subjects: (subjects.length ? subjects : ['english']).join(','),
          login_username:
            username.trim() || `${name.trim().toLowerCase().replace(/\s+/g, '')}${Date.now() % 1000}`,
          guiding_attempts: 0,
          focus_overrides: JSON.stringify([]),
          show_improving: 'inherit',
          parent_link_status: asParent ? 'pending' : 'none',
          created_by_role: asParent ? 'parent' : 'teacher',
          starting_point: startingPoint.trim(),
          class_id: classId ?? 0,
          // Everyone starts on the class Homework Mix; overrides are explicit.
          hw_mix_override: false,
          hw_difficulty: 0,
        },
      });
      toast.success(
        asParent
          ? `${name.trim()} created. A teacher can now approve the link request.`
          : `${name.trim()} added to your roster.`,
      );
      setOpen(false);
      setName('');
      setGrade('');
      setStartingPoint('');
      setUsername('');
      onCreated();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-1.5 h-4 w-4" /> Add a student
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create a student profile</DialogTitle>
          <DialogDescription>
            A lightweight profile, not a bare username. {asParent
              ? 'Because you are a parent, a teacher will need to approve the link.'
              : 'A parent can request to link to this profile later.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="student-name">First name</Label>
              <Input
                id="student-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Layla"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="student-grade">Grade or age</Label>
              <Input
                id="student-grade"
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                placeholder="Grade 4"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Avatar</Label>
            <div className="flex flex-wrap gap-2">
              {AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setAvatar(emoji)}
                  className={cn(
                    'h-11 w-11 rounded-2xl border-2 text-xl transition-transform duration-150 ease-out-quart active:scale-95',
                    avatar === emoji ? 'border-primary bg-primary/10' : 'border-border bg-card',
                  )}
                  aria-label={`Choose avatar ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Enrolled subjects</Label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_ORDER.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleSubject(key)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-sm font-semibold transition-all duration-150 ease-out-quart',
                    subjects.includes(key)
                      ? `${SUBJECTS[key].bg} border-transparent text-white`
                      : 'border-border bg-card',
                  )}
                >
                  {SUBJECTS[key].emoji} {SUBJECTS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="student-username">Login username</Label>
            <Input
              id="student-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="layla4"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="starting-point">Where should Zaki start? (no history yet)</Label>
            <Textarea
              id="starting-point"
              value={startingPoint}
              onChange={(e) => setStartingPoint(e.target.value)}
              placeholder="Reads fluently but struggles to summarise. Start at grade 3 comprehension."
              className="min-h-20"
            />
            <p className="text-xs text-muted-foreground">
              Used only for the first exam. From exam two onward Zaki adapts to this student's own
              results.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={submit} disabled={saving}>
            {saving ? 'Creating...' : 'Create profile'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { AVATARS };