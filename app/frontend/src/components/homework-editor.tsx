/**
 * Teacher-facing homework editing surface.
 *
 * Everything Zaki writes arrives here as an editable draft. The teacher can
 * reword, delete, duplicate, reorder, ask for a sharper version or regenerate
 * an item — and regeneration deliberately keeps the item's purpose, so a Mastery
 * check on adverbs comes back as another Mastery check on adverbs.
 */
import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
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
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  DIFFICULTY_MAX,
  DIFFICULTY_MIN,
  HOMEWORK_SOURCES,
  HOMEWORK_SOURCE_ORDER,
  HomeworkMix,
  SubjectKey,
  categoriesForSubject,
  difficultyLabel,
  topicLabel,
} from '@/lib/zaki';
import {
  GRADING_LABELS,
  HomeworkGrading,
  HomeworkQuestion,
  HomeworkQuestionSource,
  mixesMatch,
  questionMetaLabel,
  renumber,
  sourceLabel,
} from '@/lib/homework';
import { MixSummary } from '@/components/homework-mix';
import { QuestionReviewItem, Spinner } from '@/components/zaki-ui';

const GRADING_ORDER: HomeworkGrading[] = ['auto', 'ai', 'teacher'];

/** Why this question exists, in the compact form the teacher reads at a glance. */
export function QuestionMetaBadge({ question }: { question: HomeworkQuestion }) {
  const tone =
    question.source === 'teacher'
      ? 'bg-secondary text-secondary-foreground'
      : question.source === 'mastery'
        ? 'bg-mastered/15 text-mastered'
        : question.source === 'improving'
          ? 'bg-improving/15 text-improving'
          : 'bg-primary/10 text-primary';
  return (
    <span
      className={cn(
        'rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]',
        tone,
      )}
    >
      {questionMetaLabel(question)}
    </span>
  );
}

function blankQuestion(subject: SubjectKey, index: number): HomeworkQuestion {
  const firstTopic = categoriesForSubject(subject)[0]?.topics[0]?.id ?? '';
  return {
    id: `q${index + 1}`,
    topic_id: firstTopic,
    concept: 'general skill',
    prompt: '',
    answer: '',
    explanation: '',
    source: 'teacher',
    grading: 'auto',
    difficulty: 3,
    origin: 'teacher',
  };
}

/** Full edit form for one question, including its metadata. */
function QuestionEditDialog({
  open,
  question,
  subject,
  onClose,
  onSave,
}: {
  open: boolean;
  question: HomeworkQuestion | null;
  subject: SubjectKey;
  onClose: () => void;
  onSave: (next: HomeworkQuestion) => void;
}) {
  const [draft, setDraft] = useState<HomeworkQuestion | null>(question);
  const [choiceText, setChoiceText] = useState('');

  useEffect(() => {
    setDraft(question);
    setChoiceText((question?.choices ?? []).join('\n'));
  }, [question]);

  if (!draft) return null;

  const patch = (values: Partial<HomeworkQuestion>) =>
    setDraft((prev) => (prev ? { ...prev, ...values } : prev));

  const submit = () => {
    const choices = choiceText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    onSave({
      ...draft,
      prompt: draft.prompt.trim(),
      answer: draft.answer.trim(),
      choices: choices.length >= 2 ? choices : undefined,
      grading: choices.length >= 2 ? 'auto' : draft.grading,
      passage: draft.passage?.trim() ? draft.passage.trim() : undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit question</DialogTitle>
          <DialogDescription>
            Your wording wins. Zaki will not rewrite this question again unless you ask it to.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="q-passage">Material the child reads first (optional)</Label>
            <Textarea
              id="q-passage"
              value={draft.passage ?? ''}
              onChange={(event) => patch({ passage: event.target.value })}
              placeholder="A short text, a dialogue, data lines, or the setup facts of a word problem."
              className="min-h-24"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="q-prompt">The question</Label>
            <Textarea
              id="q-prompt"
              value={draft.prompt}
              onChange={(event) => patch({ prompt: event.target.value })}
              placeholder="Which word is the adverb in this sentence?"
              className="min-h-20"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="q-choices">Choices, one per line (leave empty for a written answer)</Label>
            <Textarea
              id="q-choices"
              value={choiceText}
              onChange={(event) => setChoiceText(event.target.value)}
              className="min-h-20"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="q-answer">Expected answer</Label>
              <Input
                id="q-answer"
                value={draft.answer}
                onChange={(event) => patch({ answer: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="q-concept">Concept label</Label>
              <Input
                id="q-concept"
                value={draft.concept}
                onChange={(event) => patch({ concept: event.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="q-explanation">Explanation for the child</Label>
            <Textarea
              id="q-explanation"
              value={draft.explanation}
              onChange={(event) => patch({ explanation: event.target.value })}
              className="min-h-20"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Topic</Label>
              <Select value={draft.topic_id} onValueChange={(value) => patch({ topic_id: value })}>
                <SelectTrigger className="rounded-2xl border-2">
                  <SelectValue placeholder="Choose a topic" />
                </SelectTrigger>
                <SelectContent>
                  {categoriesForSubject(subject).flatMap((category) =>
                    category.topics.map((topic) => (
                      <SelectItem key={topic.id} value={topic.id}>
                        {category.label} · {topic.label}
                      </SelectItem>
                    )),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Where it comes from</Label>
              <Select
                value={draft.source}
                onValueChange={(value) => patch({ source: value as HomeworkQuestionSource })}
              >
                <SelectTrigger className="rounded-2xl border-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="teacher">Teacher (common core)</SelectItem>
                  {HOMEWORK_SOURCE_ORDER.map((key) => (
                    <SelectItem key={key} value={key}>
                      {HOMEWORK_SOURCES[key].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>How it is marked</Label>
              <Select
                value={draft.grading}
                onValueChange={(value) => patch({ grading: value as HomeworkGrading })}
              >
                <SelectTrigger className="rounded-2xl border-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GRADING_ORDER.map((key) => (
                    <SelectItem key={key} value={key}>
                      {GRADING_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Difficulty</Label>
              <Select
                value={String(draft.difficulty)}
                onValueChange={(value) => patch({ difficulty: Number(value) })}
              >
                <SelectTrigger className="rounded-2xl border-2">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from(
                    { length: DIFFICULTY_MAX - DIFFICULTY_MIN + 1 },
                    (_, i) => DIFFICULTY_MIN + i,
                  ).map((value) => (
                    <SelectItem key={value} value={String(value)}>
                      {difficultyLabel(value)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={submit} disabled={!draft.prompt.trim()}>
            Save question
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The editable question list. Order, wording and metadata are all the
 * teacher's; the AI buttons are offers, never automatic actions.
 */
export function HomeworkQuestionList({
  questions,
  subject,
  onChange,
  onImprove,
  onRegenerate,
  busyId,
  allowAdd = true,
}: {
  questions: HomeworkQuestion[];
  subject: SubjectKey;
  onChange: (next: HomeworkQuestion[]) => void;
  onImprove?: (question: HomeworkQuestion) => void;
  onRegenerate?: (question: HomeworkQuestion) => void;
  busyId?: string | null;
  allowAdd?: boolean;
}) {
  const [editing, setEditing] = useState<HomeworkQuestion | null>(null);

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(renumber(next));
  };

  const duplicate = (index: number) => {
    const next = [...questions];
    next.splice(index + 1, 0, { ...questions[index] });
    onChange(renumber(next));
  };

  const remove = (index: number) =>
    onChange(renumber(questions.filter((_, i) => i !== index)));

  return (
    <div className="space-y-3">
      {questions.length === 0 ? (
        <p className="rounded-2xl bg-secondary/60 p-4 text-sm text-muted-foreground">
          No questions yet. Add one yourself, or let Zaki draft some for you to edit.
        </p>
      ) : (
        <ol className="space-y-3">
          {questions.map((question, index) => (
            <li key={`${question.id}-${index}`}>
              <Card className="rounded-2xl border-2">
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular text-xs font-bold text-muted-foreground">
                      {index + 1}.
                    </span>
                    <QuestionMetaBadge question={question} />
                    <Badge variant="secondary" className="rounded-full text-[10px]">
                      {GRADING_LABELS[question.grading]}
                    </Badge>
                    {question.origin === 'ai' && (
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        Zaki drafted
                      </Badge>
                    )}
                    {question.student_id && (
                      <Badge variant="outline" className="rounded-full text-[10px]">
                        personalised
                      </Badge>
                    )}
                    <span className="ml-auto text-[11px] font-semibold text-muted-foreground">
                      {topicLabel(question.topic_id)}
                    </span>
                  </div>

                  {question.passage && (
                    <div className="border-l-[3px] border-dashed border-improving/60 bg-improving/[0.06] py-1.5 pl-3">
                      <p className="line-clamp-3 whitespace-pre-line text-xs leading-5 text-muted-foreground">
                        {question.passage}
                      </p>
                    </div>
                  )}
                  <p className="text-sm font-semibold leading-snug">{question.prompt}</p>
                  {question.choices?.length && (
                    <ul className="flex flex-wrap gap-1.5">
                      {question.choices.map((choice) => (
                        <li
                          key={choice}
                          className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-secondary-foreground"
                        >
                          {choice}
                        </li>
                      ))}
                    </ul>
                  )}
                  {question.answer && (
                    <p className="text-xs text-muted-foreground">
                      <span className="font-semibold">Expected:</span> {question.answer}
                    </p>
                  )}

                  {busyId === question.id ? (
                    <Spinner label="Zaki is working on this question..." />
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="!bg-transparent hover:!bg-transparent"
                        onClick={() => setEditing(question)}
                      >
                        <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="!bg-transparent hover:!bg-transparent"
                        onClick={() => duplicate(index)}
                      >
                        <Copy className="mr-1 h-3.5 w-3.5" /> Duplicate
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="!bg-transparent hover:!bg-transparent"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="!bg-transparent hover:!bg-transparent"
                        onClick={() => move(index, 1)}
                        disabled={index === questions.length - 1}
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      {onImprove && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="!bg-transparent hover:!bg-transparent"
                          onClick={() => onImprove(question)}
                        >
                          <Wand2 className="mr-1 h-3.5 w-3.5" /> Improve
                        </Button>
                      )}
                      {onRegenerate && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="!bg-transparent hover:!bg-transparent"
                          onClick={() => onRegenerate(question)}
                        >
                          <RefreshCw className="mr-1 h-3.5 w-3.5" /> Regenerate
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="!bg-transparent text-destructive hover:!bg-transparent"
                        onClick={() => remove(index)}
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      )}

      {allowAdd && (
        <Button
          variant="outline"
          className="!bg-transparent hover:!bg-transparent"
          onClick={() => setEditing(blankQuestion(subject, questions.length))}
        >
          <Plus className="mr-1.5 h-4 w-4" /> Add a question
        </Button>
      )}

      <QuestionEditDialog
        open={!!editing}
        question={editing}
        subject={subject}
        onClose={() => setEditing(null)}
        onSave={(next) => {
          const exists = questions.some((question) => question.id === next.id);
          onChange(renumber(exists ? questions.map((q) => (q.id === next.id ? next : q)) : [...questions, next]));
          setEditing(null);
        }}
      />
    </div>
  );
}

/**
 * Target mix against what the draft actually became after hand editing.
 *
 * The teacher's edits are never silently undone. Rebalancing is an offer they
 * can preview, accept, or ignore in favour of their own version.
 */
export function MixCompare({
  target,
  current,
  onRebalance,
  rebalancing = false,
}: {
  target: HomeworkMix;
  current: HomeworkMix;
  onRebalance?: () => void;
  rebalancing?: boolean;
}) {
  const matched = mixesMatch(target, current);
  return (
    <div className="space-y-3 rounded-2xl border-2 border-dashed border-border p-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Target mix
          </p>
          <MixSummary mix={target} />
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Current draft
          </p>
          <MixSummary mix={current} className={matched ? undefined : 'text-improving'} />
        </div>
        {!matched && onRebalance && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto !bg-transparent hover:!bg-transparent"
            onClick={onRebalance}
            disabled={rebalancing}
          >
            <Scale className="mr-1.5 h-3.5 w-3.5" />
            {rebalancing ? 'Preparing a proposal...' : 'Rebalance to Target'}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {matched
          ? 'This draft matches the balance you asked for.'
          : 'Your edits moved the balance. Nothing was changed for you — rebalancing only proposes changes you preview first.'}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {HOMEWORK_SOURCE_ORDER.map((key) => (
          <span
            key={key}
            className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground"
          >
            {HOMEWORK_SOURCES[key].label}: {target[key] || 0}% → {current[key] || 0}%
          </span>
        ))}
      </div>
    </div>
  );
}

/** Read-only look at exactly what one child will receive. */
export function VersionPreview({
  questions,
  subject,
  emptyBody = 'Nothing generated for this student yet.',
}: {
  questions: HomeworkQuestion[];
  subject: SubjectKey;
  emptyBody?: string;
}) {
  if (!questions.length) {
    return <p className="text-sm text-muted-foreground">{emptyBody}</p>;
  }
  return (
    <ol className="space-y-2">
      {questions.map((question, index) => (
        <div key={`${question.id}-${index}`} className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <QuestionMetaBadge question={question} />
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {sourceLabel(question.source) === 'TEACHER' ? 'common' : 'personalised'}
            </span>
          </div>
          <QuestionReviewItem
            index={index + 1}
            passage={question.passage}
            prompt={question.prompt}
            choices={question.choices}
            rtl={subject === 'arabic'}
          />
        </div>
      ))}
    </ol>
  );
}

/** Small header used above AI actions so the review rule stays visible. */
export function AiOfferNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-primary/[0.07] p-3.5 text-xs text-muted-foreground">
      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
      <span>{children}</span>
    </p>
  );
}