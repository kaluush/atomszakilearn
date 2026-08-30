/**
 * Today's lesson and bring-your-own-material.
 *
 * The teacher either names a topic and lets Zaki build the lesson, or pastes
 * their own material with formatting preserved and optionally attaches an image.
 * Zaki always asks whether that material should count toward mastery tracking.
 */
import { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Lightbulb, Sparkles, Upload, Wand2 } from 'lucide-react';
import type { ChangeEvent, ClipboardEvent } from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  AiDraftOption,
  ExamQuestion,
  LessonRow,
  MATERIAL_BUCKET,
  MATERIAL_IMAGE_ATTR,
  SUBJECTS,
  SUBJECT_ORDER,
  StudentRow,
  SubjectKey,
  client,
  errorText,
  externaliseMaterialImages,
  generateExamDraftOptions,
  generateLessonExplanationOptions,
  materialImageKeys,
  materialPlainText,
  stripMaterialImageSrc,
  studentSubjects,
  suggestMaterialImprovements,
  topicLabel,
  uploadMaterialImage,
} from '@/lib/zaki';
import {
  AiOptionReview,
  AppShell,
  EmptyState,
  LoadingRows,
  MaterialHtml,
  QuestionReviewItem,
  SectionTitle,
  SignInPanel,
  Spinner,
  SubjectBadge,
  TopicPicker,
  TutorMarkdown,
  useAuth,
} from '@/components/zaki-ui';
import { TEACHER_TABS } from './Teacher';

/**
 * Minimal rich-text editor so headings, bold, colour and images survive the
 * paste. Image bytes never stay in the document: each one is uploaded to object
 * storage and only its key is kept, which keeps the lesson document far under
 * the 1 MB per-document limit.
 */
function RichTextArea({
  html,
  onChange,
  onUploadingChange,
}: {
  html: string;
  onChange: (html: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const exec = (command: string, value?: string) => {
    document.execCommand(command, false, value);
  };

  /** Insert one stored image at the caret, carrying only its storage key. */
  const insertStoredImage = useCallback(
    (objectKey: string, url: string) => {
      const image = document.createElement('img');
      image.setAttribute(MATERIAL_IMAGE_ATTR, objectKey);
      image.setAttribute('src', url);
      image.setAttribute('alt', 'Lesson material image');
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        range.collapse(false);
        range.insertNode(image);
        range.setStartAfter(image);
        range.setEndAfter(image);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      const host = image.closest('[data-material-editor]') as HTMLDivElement | null;
      if (host) onChange(host.innerHTML);
    },
    [onChange],
  );

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      onUploadingChange?.(true);
      try {
        for (const file of files) {
          const { objectKey, url } = await uploadMaterialImage(file, file.name);
          insertStoredImage(objectKey, url);
        }
        toast.success(
          files.length === 1
            ? 'Image stored and placed in your material.'
            : `${files.length} images stored and placed in your material.`,
        );
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        onUploadingChange?.(false);
      }
    },
    [insertStoredImage, onUploadingChange],
  );

  /** Pasted images are intercepted so raw bytes never enter the document. */
  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLDivElement>) => {
      const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
        file.type.startsWith('image/'),
      );
      if (!files.length) return;
      event.preventDefault();
      uploadFiles(files);
    },
    [uploadFiles],
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {[
          { label: 'Title', command: 'formatBlock', value: 'H2' },
          { label: 'Subtitle', command: 'formatBlock', value: 'H3' },
          { label: 'Body', command: 'formatBlock', value: 'P' },
          { label: 'Bold', command: 'bold' },
          { label: 'Italic', command: 'italic' },
          { label: 'List', command: 'insertUnorderedList' },
        ].map((tool) => (
          <Button
            key={tool.label}
            type="button"
            size="sm"
            variant="outline"
            className="!bg-transparent hover:!bg-transparent"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec(tool.command, tool.value)}
          >
            {tool.label}
          </Button>
        ))}
        {['#0f766e', '#c2410c', '#6d28d9', '#15803d'].map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Colour text ${color}`}
            className="h-8 w-8 rounded-lg border-2 border-border"
            style={{ background: color }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec('foreColor', color)}
          />
        ))}
        <Label
          htmlFor="material-inline-image"
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border-2 border-border px-2.5 text-xs font-semibold transition-colors duration-150 ease-out-quart hover:md:border-primary/50"
        >
          <ImagePlus className="h-3.5 w-3.5" /> Image
        </Label>
        <input
          id="material-inline-image"
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            uploadFiles(files);
          }}
        />
      </div>
      <div
        contentEditable
        data-material-editor
        role="textbox"
        aria-multiline="true"
        aria-label="Your own lesson material"
        suppressContentEditableWarning
        onInput={(e) => onChange((e.target as HTMLDivElement).innerHTML)}
        onPaste={handlePaste}
        className="prose prose-sm min-h-48 max-w-none rounded-2xl border-2 border-border bg-card p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_img]:my-3 [&_img]:max-h-72 [&_img]:rounded-xl [&_img]:border [&_img]:border-border"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <p className="text-xs text-muted-foreground">
        Paste straight from your own documents — titles, subtitles, colour, bold and images are all
        kept as they are. Images are stored separately and the lesson only keeps a reference to
        them, so a picture-heavy lesson never bloats the document.
      </p>
    </div>
  );
}

export default function TeacherLesson() {
  const { state } = useAuth();
  const authed = state === 'authenticated';

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentId, setStudentId] = useState('0');
  const [subject, setSubject] = useState<SubjectKey>('english');
  const [topicId, setTopicId] = useState('');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [explanation, setExplanation] = useState('');
  const [practice, setPractice] = useState<ExamQuestion[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);

  const [materialHtml, setMaterialHtml] = useState('');
  const [appliesToMastery, setAppliesToMastery] = useState<'yes' | 'no' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // Nothing Zaki drafts is used until the teacher selects it.
  const [explanationOptions, setExplanationOptions] = useState<AiDraftOption<string>[]>([]);
  const [explanationChoiceId, setExplanationChoiceId] = useState<string | null>(null);
  const [explanationStyle, setExplanationStyle] = useState('steps');
  const [practiceOptions, setPracticeOptions] = useState<AiDraftOption<ExamQuestion[]>[]>([]);
  const [practiceChoiceId, setPracticeChoiceId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [studentRes, lessonRes] = await Promise.all([
        client.entities.students.query({ sort: '-created_at', limit: 60 }),
        client.entities.lessons.query({ sort: '-created_at', limit: 20 }),
      ]);
      setStudents((studentRes?.data?.items ?? []) as StudentRow[]);
      setLessons((lessonRes?.data?.items ?? []) as LessonRow[]);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [authed]);

  useEffect(() => {
    load();
  }, [load]);

  const plainMaterial = materialPlainText(materialHtml);

  const resetDrafts = useCallback(() => {
    setExplanation('');
    setPractice([]);
    setExplanationOptions([]);
    setExplanationChoiceId(null);
    setPracticeOptions([]);
    setPracticeChoiceId(null);
  }, []);

  /**
   * Draft options for today's lesson. Zaki writes several companion
   * explanations and several practice sets, and the teacher chooses which ones
   * are used — nothing is applied automatically.
   */
  const draftOptions = useCallback(
    async (materialText?: string) => {
      const label = topicId ? topicLabel(topicId) : 'the material below';
      setWorking(true);
      resetDrafts();
      try {
        const target = students.find((s) => String(s.id) === studentId);
        const [explanations, practiceSets] = await Promise.all([
          generateLessonExplanationOptions({
            subject,
            topic: label,
            grade: target?.grade,
            materialText,
          }),
          generateExamDraftOptions({
            student: target ?? ({ id: 0, name: 'the class' } as StudentRow),
            subject,
            focusTopics: topicId ? [topicId] : [],
            questionCount: 4,
            weakConcepts: [],
            hasHistory: false,
            startingPoint: `Practice set attached to today's lesson on ${label}`,
            materialText,
          }),
        ]);
        setExplanationOptions(explanations);
        setPracticeOptions(practiceSets);
        toast.success('Zaki drafted options. Pick the ones you want before publishing.');
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setWorking(false);
      }
    },
    [resetDrafts, studentId, students, subject, topicId],
  );

  /** Flag today's topic: Zaki drafts explanation and practice options. */
  const buildFromTopic = useCallback(async () => {
    if (!topicId) {
      toast.error('Pick the topic you taught today.');
      return;
    }
    await draftOptions();
  }, [draftOptions, topicId]);

  /** Build lesson options from the teacher's own pasted material. */
  const buildFromMaterial = useCallback(async () => {
    if (!plainMaterial && !materialHtml.includes(MATERIAL_IMAGE_ATTR)) {
      toast.error('Paste or write your material first.');
      return;
    }
    if (appliesToMastery === null) {
      toast.error('Tell Zaki whether this material should count toward mastery tracking.');
      return;
    }
    if (appliesToMastery === 'yes' && !topicId) {
      toast.error('Pick the topic this material belongs to so mastery can be attributed.');
      return;
    }
    await draftOptions(plainMaterial);
  }, [appliesToMastery, draftOptions, materialHtml, plainMaterial, topicId]);

  const askForImprovements = useCallback(async () => {
    if (!plainMaterial) {
      toast.error('Paste your material first.');
      return;
    }
    setWorking(true);
    try {
      setSuggestions(await suggestMaterialImprovements(plainMaterial));
      toast.success('Suggestions are options only — take them or leave them.');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setWorking(false);
    }
  }, [plainMaterial]);

  /**
   * Publish only what the teacher actually chose. Material images live in object
   * storage and the lesson document keeps just their references, so a
   * picture-heavy lesson stays far below the per-document size limit.
   */
  const publish = useCallback(
    async (source: 'ai_topic' | 'own_material') => {
      if (!explanation) {
        toast.error('Choose one of the drafted explanations first.');
        return;
      }
      try {
        const ownMaterial = source === 'own_material';
        // Any inline image bytes are moved into storage before saving.
        const safeMaterial = ownMaterial
          ? stripMaterialImageSrc(await externaliseMaterialImages(materialHtml))
          : '';
        const firstKey = materialImageKeys(safeMaterial)[0] ?? '';

        await client.entities.lessons.create({
          data: {
            student_id: Number(studentId),
            subject,
            topic: topicId,
            is_today: true,
            source,
            material_html: safeMaterial,
            material_image_bucket: firstKey ? MATERIAL_BUCKET : '',
            material_image_key: firstKey,
            applies_to_mastery: ownMaterial ? appliesToMastery === 'yes' : true,
            explanation,
            explanation_style: explanationStyle,
            regen_count: 0,
            practice_set: JSON.stringify(practice),
          },
        });
        toast.success(
          Number(studentId) === 0
            ? "Published to the whole class as today's lesson."
            : 'Published for that student.',
        );
        resetDrafts();
        setMaterialHtml('');
        setAppliesToMastery(null);
        setSuggestions([]);
        load();
      } catch (error) {
        toast.error(errorText(error));
      }
    },
    [
      appliesToMastery,
      explanation,
      explanationStyle,
      load,
      materialHtml,
      practice,
      resetDrafts,
      studentId,
      subject,
      topicId,
    ],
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
        <SignInPanel blurb="Sign in to flag today's topic or bring in your own material." />
      </AppShell>
    );
  }

  return (
    <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
      <div className="space-y-6">
        <SectionTitle
          title="Today's lesson"
          hint="Flag what you taught in class and Zaki becomes the companion explanation at home."
        />

        <Card className="rounded-3xl border-2">
          <CardContent className="grid gap-4 p-5 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Who is this for?</Label>
              <Select value={studentId} onValueChange={setStudentId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">The whole class</SelectItem>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.avatar} {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Subject</Label>
              <div className="flex flex-wrap gap-2">
                {SUBJECT_ORDER.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSubject(key);
                      setTopicId('');
                    }}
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
          </CardContent>
        </Card>

        <Tabs defaultValue="topic">
          <TabsList>
            <TabsTrigger value="topic">Name a topic</TabsTrigger>
            <TabsTrigger value="material">Bring my own material</TabsTrigger>
          </TabsList>

          <TabsContent value="topic" className="mt-5 space-y-4">
            <Card className="rounded-3xl border-2">
              <CardContent className="space-y-4 p-5">
                <Label>What did you teach today?</Label>
                <TopicPicker subject={subject} value={topicId} onChange={setTopicId} />
                <Button onClick={buildFromTopic} disabled={working} size="lg">
                  {working ? (
                    <Spinner label="Zaki is writing the lesson..." />
                  ) : (
                    <>
                      <Wand2 className="mr-1.5 h-4 w-4" /> Build lesson and practice
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
            <LessonDraftReview
              subject={subject}
              explanationOptions={explanationOptions}
              explanationChoiceId={explanationChoiceId}
              onChooseExplanation={(option) => {
                setExplanation(option.value);
                setExplanationChoiceId(option.id);
                setExplanationStyle(option.id);
              }}
              practiceOptions={practiceOptions}
              practiceChoiceId={practiceChoiceId}
              onChoosePractice={(option) => {
                setPractice(option.value);
                setPracticeChoiceId(option.id);
              }}
              canPublish={!!explanation}
              onPublish={() => publish('ai_topic')}
            />
          </TabsContent>

          <TabsContent value="material" className="mt-5 space-y-4">
            <Card className="rounded-3xl border-2">
              <CardContent className="space-y-4 p-5">
                <Label>Your material</Label>
                <RichTextArea
                  html={materialHtml}
                  onChange={setMaterialHtml}
                  onUploadingChange={setUploading}
                />
                {uploading && <Spinner label="Storing your image..." />}

                <div className="space-y-3 rounded-2xl bg-accent/40 p-4">
                  <Label>Should this material count toward mastery tracking?</Label>
                  <RadioGroup
                    value={appliesToMastery ?? ''}
                    onValueChange={(value) => setAppliesToMastery(value as 'yes' | 'no')}
                  >
                    <div className="flex items-start gap-2.5">
                      <RadioGroupItem value="yes" id="mastery-yes" className="mt-1" />
                      <Label htmlFor="mastery-yes" className="font-normal">
                        Yes — tie it to a topic so results move that student's mastery
                      </Label>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <RadioGroupItem value="no" id="mastery-no" className="mt-1" />
                      <Label htmlFor="mastery-no" className="font-normal">
                        No — this stands alone, results stay out of the record
                      </Label>
                    </div>
                  </RadioGroup>
                  {appliesToMastery === 'yes' && (
                    <div className="space-y-2 pt-1">
                      <Label className="text-xs">Which topic does it belong to?</Label>
                      <TopicPicker subject={subject} value={topicId} onChange={setTopicId} />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button onClick={buildFromMaterial} disabled={working} size="lg">
                    {working ? (
                      <Spinner label="Working through your material..." />
                    ) : (
                      <>
                        <Sparkles className="mr-1.5 h-4 w-4" /> Build lesson and exam from this
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="lg"
                    className="!bg-transparent hover:!bg-transparent"
                    onClick={askForImprovements}
                    disabled={working}
                  >
                    <Lightbulb className="mr-1.5 h-4 w-4" /> Suggest improvements to my material
                  </Button>
                </div>

                {suggestions.length > 0 && (
                  <div className="space-y-2 rounded-2xl bg-secondary/60 p-4">
                    <p className="text-sm font-bold">Options for improving your material</p>
                    <ul className="space-y-1.5 text-sm text-muted-foreground">
                      {suggestions.map((suggestion) => (
                        <li key={suggestion}>• {suggestion}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground">
                      Nothing here is applied automatically.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <LessonDraftReview
              subject={subject}
              explanationOptions={explanationOptions}
              explanationChoiceId={explanationChoiceId}
              onChooseExplanation={(option) => {
                setExplanation(option.value);
                setExplanationChoiceId(option.id);
                setExplanationStyle(option.id);
              }}
              practiceOptions={practiceOptions}
              practiceChoiceId={practiceChoiceId}
              onChoosePractice={(option) => {
                setPractice(option.value);
                setPracticeChoiceId(option.id);
              }}
              canPublish={!!explanation}
              onPublish={() => publish('own_material')}
            />
          </TabsContent>
        </Tabs>

        <section>
          <SectionTitle title="Published lessons" />
          {loading ? (
            <LoadingRows rows={2} />
          ) : lessons.length === 0 ? (
            <EmptyState
              title="Nothing published yet"
              body="Flag today's topic and it appears on your students' home screens straight away."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {lessons.map((lesson) => (
                <Card key={lesson.id} className="rounded-3xl border-2">
                  <CardContent className="space-y-2 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubjectBadge subject={lesson.subject} size="sm" />
                      <span className="font-semibold">
                        {lesson.topic ? topicLabel(lesson.topic) : 'Standalone material'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="secondary" className="rounded-full text-[11px]">
                        {lesson.student_id === 0 ? 'whole class' : 'one student'}
                      </Badge>
                      <Badge variant="secondary" className="rounded-full text-[11px]">
                        {lesson.source === 'own_material' ? 'your material' : 'Zaki built it'}
                      </Badge>
                      {lesson.applies_to_mastery ? (
                        <Badge className="rounded-full text-[11px]">counts toward mastery</Badge>
                      ) : (
                        <Badge variant="secondary" className="rounded-full text-[11px]">
                          stands alone
                        </Badge>
                      )}
                      {(lesson.regen_count ?? 0) > 0 && (
                        <Badge variant="secondary" className="rounded-full text-[11px]">
                          regenerated {lesson.regen_count}x
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

/**
 * Every AI-written part of a lesson is offered here as a labelled option. The
 * teacher chooses the explanation and the practice set; nothing Zaki drafted
 * reaches a student until it has been picked.
 */
function LessonDraftReview({
  subject,
  explanationOptions,
  explanationChoiceId,
  onChooseExplanation,
  practiceOptions,
  practiceChoiceId,
  onChoosePractice,
  canPublish,
  onPublish,
}: {
  subject: SubjectKey;
  explanationOptions: AiDraftOption<string>[];
  explanationChoiceId: string | null;
  onChooseExplanation: (option: AiDraftOption<string>) => void;
  practiceOptions: AiDraftOption<ExamQuestion[]>[];
  practiceChoiceId: string | null;
  onChoosePractice: (option: AiDraftOption<ExamQuestion[]>) => void;
  canPublish: boolean;
  onPublish: () => void;
}) {
  if (!explanationOptions.length && !practiceOptions.length) return null;
  const rtl = SUBJECTS[subject].rtl;

  return (
    <div className="space-y-4">
      <AiOptionReview
        title="Companion explanation — pick the one you want"
        options={explanationOptions}
        selectedId={explanationChoiceId}
        onSelect={onChooseExplanation}
        renderPreview={(option) => <TutorMarkdown text={option.value} rtl={rtl} />}
      />

      <AiOptionReview
        title="Linked practice set — pick the one you want"
        options={practiceOptions}
        selectedId={practiceChoiceId}
        onSelect={onChoosePractice}
        renderPreview={(option) => (
          <ol className="space-y-2">
            {option.value.map((question, qi) => (
              <QuestionReviewItem
                key={question.id}
                index={qi + 1}
                passage={question.passage}
                prompt={question.prompt}
                choices={question.choices}
                rtl={rtl}
              />
            ))}
          </ol>
        )}
      />

      <Card className="rounded-3xl border-2 border-primary/25">
        <CardContent className="flex flex-wrap items-center gap-3 p-5">
          <Sparkles className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <p className="min-w-[12rem] flex-1 text-sm text-muted-foreground">
            {canPublish
              ? 'Only the drafts you selected will be published.'
              : 'Choose an explanation above before publishing.'}
          </p>
          <Button size="lg" onClick={onPublish} disabled={!canPublish}>
            <Upload className="mr-1.5 h-4 w-4" /> Publish as today&apos;s lesson
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}