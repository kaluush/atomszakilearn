/**
 * Homework Mix and difficulty controls.
 *
 * The one rule that shapes this file: moving a category never moves any other
 * category. If the teacher raises Mastery from 10 to 20, the total becomes
 * 110% and is shown in red until the teacher themselves brings it back to 100.
 * There is no hidden normalisation and no redistribution anywhere.
 */
import { ReactNode, useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import {
  ClassSettingsRow,
  DEFAULT_DIFFICULTY,
  HOMEWORK_MIX_TARGET,
  HOMEWORK_SOURCES,
  HOMEWORK_SOURCE_ORDER,
  HomeworkMix,
  HomeworkSource,
  MIX_INCOMPLETE_MESSAGE,
  StudentRow,
  classHomeworkMix,
  difficultyLabel,
  DIFFICULTY_MAX,
  DIFFICULTY_MIN,
  isMixComplete,
  mixTotal,
  mixToFields,
  setMixValue,
  studentHomeworkMix,
} from '@/lib/zaki';

/** The running total, plus the reason Save is blocked when it is not 100%. */
export function MixTotal({ mix, className }: { mix: HomeworkMix; className?: string }) {
  const total = mixTotal(mix);
  const complete = isMixComplete(mix);

  return (
    <div className={cn('space-y-1.5', className)}>
      <div
        className={cn(
          'flex items-center justify-between rounded-2xl border-2 px-4 py-2.5',
          complete
            ? 'border-mastered/40 bg-mastered/10'
            : 'border-destructive/40 bg-destructive/10',
        )}
      >
        <span className="text-sm font-bold uppercase tracking-wide text-muted-foreground">
          Total
        </span>
        <span
          className={cn(
            'tabular font-display text-xl font-bold',
            complete ? 'text-mastered' : 'text-destructive',
          )}
        >
          {total}%
          {complete && <Check className="ml-1.5 inline h-5 w-5" aria-hidden />}
        </span>
      </div>
      {!complete && (
        <p role="status" className="text-xs font-semibold text-destructive">
          {MIX_INCOMPLETE_MESSAGE}
        </p>
      )}
    </div>
  );
}

/**
 * Four independent percentage sliders. Each one edits only its own category.
 */
export function HomeworkMixControls({
  mix,
  onChange,
  disabled = false,
}: {
  mix: HomeworkMix;
  onChange: (next: HomeworkMix) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-4">
      {HOMEWORK_SOURCE_ORDER.map((key) => {
        const meta = HOMEWORK_SOURCES[key];
        const value = mix[key] || 0;
        return (
          <div key={key} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor={`mix-${key}`} className={cn('text-sm font-bold', meta.accent)}>
                {meta.label}
              </Label>
              <span className="tabular font-display text-base font-bold">{value}%</span>
            </div>
            <Slider
              id={`mix-${key}`}
              value={[value]}
              min={0}
              max={100}
              step={5}
              disabled={disabled}
              aria-label={`${meta.label} percentage`}
              onValueChange={(next) => onChange(setMixValue(mix, key as HomeworkSource, next[0]))}
            />
            <p className="text-xs text-muted-foreground">{meta.blurb}</p>
          </div>
        );
      })}
      <MixTotal mix={mix} />
    </div>
  );
}

/**
 * Difficulty, kept apart from the mix on purpose. For personalised homework
 * this is relative to each student's own level.
 */
export function DifficultySlider({
  value,
  onChange,
  disabled = false,
  hint,
}: {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor="difficulty" className="text-sm font-bold">
          Difficulty
        </Label>
        <span className="tabular font-display text-base font-bold">{difficultyLabel(value)}</span>
      </div>
      <Slider
        id="difficulty"
        value={[value]}
        min={DIFFICULTY_MIN}
        max={DIFFICULTY_MAX}
        step={1}
        disabled={disabled}
        aria-label="Homework difficulty"
        onValueChange={(next) => onChange(next[0])}
      />
      <div className="flex justify-between text-xs font-semibold text-muted-foreground">
        <span>Easy</span>
        <span>Hard</span>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Shown on a student who currently follows the class default. */
export function InheritedNotice({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl bg-secondary/60 px-3.5 py-2.5 text-xs font-medium text-muted-foreground">
      {children}
    </p>
  );
}

export function ResetToClassDefaultButton({
  onReset,
  disabled = false,
}: {
  onReset: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={disabled}
      onClick={onReset}
      className="!bg-transparent hover:!bg-transparent"
    >
      <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset to Class Default
    </Button>
  );
}

/** Compact read-only summary, e.g. "40 / 30 / 20 / 10". */
export function MixSummary({ mix, className }: { mix: HomeworkMix; className?: string }) {
  return (
    <span className={cn('tabular text-sm font-semibold', className)}>
      {HOMEWORK_SOURCE_ORDER.map((key) => mix[key] || 0).join(' / ')}
    </span>
  );
}

/**
 * One student's Homework Mix and difficulty.
 *
 * A student inherits the class by default. Turning the override on gives them
 * their own copy, which is edited under the same exact-100% rule as the class.
 * Changing one child never touches another child or the class default.
 */
export function StudentMixOverride({
  student,
  settings,
  onSave,
}: {
  student: StudentRow;
  settings: ClassSettingsRow | null;
  onSave: (patch: Partial<StudentRow>) => Promise<void>;
}) {
  const classMix = classHomeworkMix(settings);
  const classDifficulty = settings?.hw_difficulty ?? DEFAULT_DIFFICULTY;
  const { mix: effectiveMix, inherited } = studentHomeworkMix(student, settings);

  const [overriding, setOverriding] = useState(!inherited);
  const [mix, setMix] = useState<HomeworkMix>(effectiveMix);
  const [difficulty, setDifficulty] = useState(
    student.hw_difficulty && student.hw_difficulty > 0 ? student.hw_difficulty : classDifficulty,
  );
  const [saving, setSaving] = useState(false);

  // Re-sync when a different student is opened or the class default moves.
  useEffect(() => {
    const next = studentHomeworkMix(student, settings);
    setOverriding(!next.inherited);
    setMix(next.mix);
    setDifficulty(
      student.hw_difficulty && student.hw_difficulty > 0
        ? student.hw_difficulty
        : settings?.hw_difficulty ?? DEFAULT_DIFFICULTY,
    );
  }, [settings, student]);

  const complete = isMixComplete(mix);

  const saveOverride = async () => {
    if (!complete) return;
    setSaving(true);
    try {
      await onSave({
        hw_mix_override: true,
        ...mixToFields(mix),
        hw_difficulty: difficulty,
      });
    } finally {
      setSaving(false);
    }
  };

  /** Hand the student back to the class default without touching anyone else. */
  const resetToClassDefault = async () => {
    setSaving(true);
    try {
      await onSave({
        hw_mix_override: false,
        ...mixToFields({ today: 0, improving: 0, past: 0, mastery: 0 }),
        hw_difficulty: 0,
      });
      setOverriding(false);
      setMix(classMix);
      setDifficulty(classDifficulty);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border-2 border-dashed border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-display text-sm font-bold">Homework Mix for {student.name}</h4>
          <p className="text-xs text-muted-foreground">
            Class default is <MixSummary mix={classMix} className="text-xs" /> at{' '}
            {difficultyLabel(classDifficulty)}.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Switch
            id={`mix-override-${student.id}`}
            checked={overriding}
            disabled={saving}
            onCheckedChange={(checked) => {
              setOverriding(checked);
              if (checked) {
                // Start from the class values so the teacher edits from a valid 100%.
                setMix(classMix);
                setDifficulty(classDifficulty);
              }
            }}
          />
          <Label htmlFor={`mix-override-${student.id}`} className="text-sm">
            Own mix
          </Label>
        </div>
      </div>

      {overriding ? (
        <>
          <HomeworkMixControls mix={mix} onChange={setMix} disabled={saving} />
          <div className="rounded-2xl bg-secondary/60 p-4">
            <DifficultySlider
              value={difficulty}
              onChange={setDifficulty}
              disabled={saving}
              hint="Relative to this student's own level, not to the rest of the class."
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={saveOverride} disabled={!complete || saving}>
              {saving ? 'Saving...' : 'Save this student’s mix'}
            </Button>
            <ResetToClassDefaultButton onReset={resetToClassDefault} disabled={saving} />
          </div>
        </>
      ) : (
        <InheritedNotice>
          Following the class default. Turn on “Own mix” to give {student.name} a different balance —
          the class and every other student stay exactly as they are.
        </InheritedNotice>
      )}
    </div>
  );
}

export { HOMEWORK_MIX_TARGET };