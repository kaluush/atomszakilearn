/**
 * Parent view.
 *
 * Deliberately simpler than the teacher console: a plain-language summary of what
 * the child did today, an instant celebration message that lands on the child's
 * screen right now, and a reward the parent sets for their own child.
 * The detailed practice timeline is intentionally not shown here.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Gift, Heart, Send, Sparkles, Wand2 } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  ASSETS,
  ActivityRow,
  AiDraftOption,
  CelebrationRow,
  IncentiveRow,
  MasteryRow,
  StudentRow,
  client,
  draftCelebrationOptions,
  errorText,
  generateParentSummaryOptions,
  topicLabel,
} from '@/lib/zaki';
import {
  AiOptionReview,
  AppShell,
  EmptyState,
  LoadingRows,
  MasteryPill,
  SectionTitle,
  SignInPanel,
  Spinner,
  SubjectBadge,
  TutorMarkdown,
  WeeklyStreakCard,
  useAuth,
} from '@/components/zaki-ui';
import { NewStudentDialog } from './Teacher';

const PARENT_TABS = [
  { to: '/parent', label: 'My child' },
  { to: '/student', label: 'Student view' },
  { to: '/teacher', label: 'Teacher view' },
];

export default function Parent() {
  const { state } = useAuth();
  const authed = state === 'authenticated';

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [studentId, setStudentId] = useState('');
  const [mastery, setMastery] = useState<MasteryRow[]>([]);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [celebrations, setCelebrations] = useState<CelebrationRow[]>([]);
  const [incentives, setIncentives] = useState<IncentiveRow[]>([]);
  const [loading, setLoading] = useState(true);

  // AI notes and messages arrive as options; the parent chooses what is used.
  const [summary, setSummary] = useState('');
  const [summaryOptions, setSummaryOptions] = useState<AiDraftOption<string>[]>([]);
  const [summaryChoiceId, setSummaryChoiceId] = useState<string | null>(null);
  const [summarising, setSummarising] = useState(false);

  const [message, setMessage] = useState('');
  const [extraContext, setExtraContext] = useState('');
  const [options, setOptions] = useState<AiDraftOption<string>[]>([]);
  const [messageChoiceId, setMessageChoiceId] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);

  const [goal, setGoal] = useState('');
  const [reward, setReward] = useState('');
  const [savingReward, setSavingReward] = useState(false);

  const student = students.find((s) => String(s.id) === studentId) ?? null;

  const loadRoster = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const res = await client.entities.students.query({ sort: 'created_at', limit: 60 });
      const list = (res?.data?.items ?? []) as StudentRow[];
      setStudents(list);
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

  const loadChild = useCallback(async () => {
    if (!student) return;
    setSummary('');
    setSummaryOptions([]);
    setSummaryChoiceId(null);
    try {
      const [masteryRes, activityRes, celebrationRes, incentiveRes] = await Promise.all([
        client.entities.mastery_records.query({ query: { student_id: student.id }, limit: 100 }),
        client.entities.activity_logs.query({
          query: { student_id: student.id },
          sort: '-created_at',
          limit: 40,
        }),
        client.entities.celebrations.query({
          query: { student_id: student.id },
          sort: '-created_at',
          limit: 20,
        }),
        client.entities.incentives.query({ query: { student_id: student.id }, limit: 20 }),
      ]);
      setMastery((masteryRes?.data?.items ?? []) as MasteryRow[]);
      setActivities((activityRes?.data?.items ?? []) as ActivityRow[]);
      setCelebrations((celebrationRes?.data?.items ?? []) as CelebrationRow[]);
      setIncentives((incentiveRes?.data?.items ?? []) as IncentiveRow[]);
    } catch (error) {
      toast.error(errorText(error));
    }
  }, [student]);

  useEffect(() => {
    loadChild();
  }, [loadChild]);

  const mastered = mastery.filter((m) => m.status === 'mastered');
  const improving = mastery.filter((m) => m.status !== 'mastered');
  const latestMasteredTopic = mastered.length ? topicLabel(mastered[0].topic ?? '') : '';

  const writeSummary = useCallback(async () => {
    if (!student) return;
    setSummarising(true);
    setSummary('');
    setSummaryChoiceId(null);
    try {
      const drafts = await generateParentSummaryOptions({
        studentName: student.name,
        activities,
        mastered: mastered.map((m) => topicLabel(m.topic ?? '')),
        improving: improving.map((m) => topicLabel(m.topic ?? '')),
      });
      setSummaryOptions(drafts);
      toast.success('Two drafts ready — pick the one you want to keep.');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSummarising(false);
    }
  }, [activities, improving, mastered, student]);

  const draftOptions = useCallback(async () => {
    if (!student) return;
    setDrafting(true);
    setMessageChoiceId(null);
    try {
      const drafts = await draftCelebrationOptions({
        studentName: student.name,
        topic: latestMasteredTopic || 'their effort today',
        fromRole: 'parent',
        extraContext: extraContext.trim() || undefined,
      });
      setOptions(drafts);
      toast.success('Drafts ready — nothing is sent until you choose one.');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setDrafting(false);
    }
  }, [extraContext, latestMasteredTopic, student]);

  /** Lands on the child's screen the moment it is sent. */
  const sendCelebration = useCallback(
    async (text: string, aiDrafted: boolean) => {
      if (!student || !text.trim()) {
        toast.error('Write a message or pick one of the drafts.');
        return;
      }
      setSending(true);
      try {
        await client.entities.celebrations.create({
          data: {
            student_id: student.id,
            subject: mastered[0]?.subject ?? '',
            topic: mastered[0]?.topic ?? '',
            kind: 'instant_message',
            message: text.trim(),
            from_role: 'parent',
            ai_drafted: aiDrafted,
            seen_by_student: false,
            public_shoutout: false,
            hide_score: true,
          },
        });
        toast.success(`Sent to ${student.name}'s screen right now.`);
        setMessage('');
        setOptions([]);
        setMessageChoiceId(null);
        loadChild();
      } catch (error) {
        toast.error(errorText(error));
      } finally {
        setSending(false);
      }
    },
    [loadChild, mastered, student],
  );

  const saveReward = useCallback(async () => {
    if (!student || !goal.trim() || !reward.trim()) {
      toast.error('Describe both the goal and the reward.');
      return;
    }
    setSavingReward(true);
    try {
      await client.entities.incentives.create({
        data: {
          student_id: student.id,
          owner_role: 'parent',
          kind: 'reward',
          goal: goal.trim(),
          incentive: reward.trim(),
          effort_based: true,
          active: true,
        },
      });
      toast.success('Reward set for your child.');
      setGoal('');
      setReward('');
      loadChild();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSavingReward(false);
    }
  }, [goal, loadChild, reward, student]);

  if (state === 'loading' || loading) {
    return (
      <AppShell tabs={PARENT_TABS} roleLabel="Parent">
        <LoadingRows rows={3} />
      </AppShell>
    );
  }

  if (!authed) {
    return (
      <AppShell tabs={PARENT_TABS} roleLabel="Parent">
        <SignInPanel blurb="Sign in to see a plain-language note about your child's day." />
      </AppShell>
    );
  }

  if (!students.length) {
    return (
      <AppShell tabs={PARENT_TABS} roleLabel="Parent">
        <EmptyState
          title="No child profile yet"
          body="You can create your child's profile here. A teacher will then approve the link before anything is shared."
          action={<NewStudentDialog onCreated={loadRoster} asParent />}
        />
      </AppShell>
    );
  }

  return (
    <AppShell tabs={PARENT_TABS} roleLabel="Parent">
      <div className="space-y-6">
        <Card className="rounded-3xl border-2">
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-secondary text-2xl">
              {student?.avatar || '🙂'}
            </span>
            <div className="min-w-[10rem] flex-1">
              <h1 className="font-display text-2xl">{student?.name}</h1>
              <p className="text-sm text-muted-foreground">
                Grade {student?.grade || '—'}
                {student?.parent_link_status === 'pending' && ' · link waiting on teacher approval'}
              </p>
            </div>
            <div className="min-w-44">
              <Label className="text-xs">Child</Label>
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
            <NewStudentDialog onCreated={loadRoster} asParent />
          </CardContent>
        </Card>

        {/* Plain-language summary */}
        <section>
          <SectionTitle
            title="What happened today"
            hint="In plain words, with nothing about other children."
            action={
              <Button onClick={writeSummary} disabled={summarising}>
                {summarising ? (
                  <Spinner label="Writing your note..." />
                ) : (
                  <>
                    <Wand2 className="mr-1.5 h-4 w-4" /> Write today's note
                  </>
                )}
              </Button>
            }
          />
          <Card className="rounded-3xl border-2">
            <CardContent className="space-y-4 p-5">
              {summary ? (
                <div className="rounded-2xl bg-primary/5 p-4">
                  <TutorMarkdown text={summary} />
                </div>
              ) : summaryOptions.length > 0 ? (
                <AiOptionReview
                  title="Two notes from Zaki — keep the one you prefer"
                  options={summaryOptions}
                  selectedId={summaryChoiceId}
                  onSelect={(option) => {
                    setSummary(option.value);
                    setSummaryChoiceId(option.id);
                  }}
                  renderPreview={(option) => <TutorMarkdown text={option.value} />}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Tap the button above and Zaki will turn this week's work into a short note you can
                  read in under a minute.
                </p>
              )}

              <WeeklyStreakCard activities={activities} />

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-mastered/10 p-4">
                  <p className="text-sm font-bold">Now mastered</p>
                  {mastered.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {mastered.map((m) => (
                        <Badge key={m.id} className="rounded-full bg-mastered text-white">
                          {topicLabel(m.topic ?? '')}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">Nothing yet — early days.</p>
                  )}
                </div>
                <div className="rounded-2xl bg-improving/10 p-4">
                  <p className="text-sm font-bold">Still improving</p>
                  {improving.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {improving.map((m) => (
                        <Badge key={m.id} variant="secondary" className="rounded-full">
                          {topicLabel(m.topic ?? '')}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">Nothing flagged right now.</p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-secondary/60 p-4">
                <p className="text-sm font-semibold">Easy five minutes at home</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {improving.length
                    ? `Ask ${student?.name} to teach you ${topicLabel(
                        improving[0].topic ?? '',
                      )} out loud. Explaining it back is the fastest way to make it stick.`
                    : `Ask ${student?.name} which question felt hardest today, and let them walk you through how they worked it out.`}
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Instant celebration */}
        <section>
          <SectionTitle
            title="Send a celebration right now"
            hint="It appears on your child's screen the moment you send it — no waiting until you get home."
          />
          <Card className="rounded-3xl border-2 border-accent-foreground/30 bg-accent/30">
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-wrap items-center gap-3">
                <img
                  src={ASSETS.masteryBadge}
                  alt=""
                  aria-hidden
                  className="h-14 w-14 object-contain"
                />
                <p className="text-sm font-medium text-accent-foreground">
                  {latestMasteredTopic
                    ? `${student?.name} just mastered ${latestMasteredTopic}.`
                    : `Nothing mastered yet — you can still send ${student?.name} a note about their effort.`}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="parent-message">Your message</Label>
                <Textarea
                  id="parent-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="I saw how long you stuck with that one. Really proud of you."
                  className="min-h-24 rounded-2xl bg-card"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="extra-context">Anything to blend in? (optional)</Label>
                <Input
                  id="extra-context"
                  value={extraContext}
                  onChange={(e) => setExtraContext(e.target.value)}
                  placeholder="Remind them bedtime is at eight tonight"
                  className="bg-card"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={() => sendCelebration(message, !!messageChoiceId)}
                  disabled={sending}
                >
                  <Send className="mr-1.5 h-4 w-4" /> Send to their screen
                </Button>
                <Button
                  variant="outline"
                  className="!bg-transparent hover:!bg-transparent"
                  onClick={draftOptions}
                  disabled={drafting}
                >
                  {drafting ? (
                    <Spinner label="Drafting options..." />
                  ) : (
                    <>
                      <Sparkles className="mr-1.5 h-4 w-4" /> Let Zaki draft options
                    </>
                  )}
                </Button>
              </div>

              {options.length > 0 && (
                <AiOptionReview
                  title="Pick one, edit it, or ask for new drafts"
                  options={options}
                  selectedId={messageChoiceId}
                  onSelect={(option) => {
                    setMessage(option.value);
                    setMessageChoiceId(option.id);
                    toast.success('Loaded into your message box — edit it or send it.');
                  }}
                  renderPreview={(option) => <p className="text-sm">{option.value}</p>}
                />
              )}

              {celebrations.length > 0 && (
                <div className="space-y-2 rounded-2xl bg-card p-4">
                  <p className="text-sm font-bold">Already sent</p>
                  {celebrations.slice(0, 4).map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <Heart
                        className={cn(
                          'h-3.5 w-3.5',
                          c.seen_by_student ? 'text-muted-foreground' : 'text-destructive',
                        )}
                      />
                      <span className="text-muted-foreground">{c.message}</span>
                      <Badge variant="secondary" className="ml-auto rounded-full text-[10px]">
                        {c.seen_by_student ? 'seen' : 'on their screen now'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Parent-defined reward */}
        <section>
          <SectionTitle
            title="Set a reward for your child"
            hint="Tied to practice goals you choose. Effort counts more than the raw score."
          />
          <Card className="rounded-3xl border-2">
            <CardContent className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="parent-goal">The goal</Label>
                  <Input
                    id="parent-goal"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder="Practise on your own four evenings this week"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="parent-reward">The reward</Label>
                  <Input
                    id="parent-reward"
                    value={reward}
                    onChange={(e) => setReward(e.target.value)}
                    placeholder="Saturday morning at the pool"
                  />
                </div>
              </div>
              <Button onClick={saveReward} disabled={savingReward}>
                <Gift className="mr-1.5 h-4 w-4" /> Set this reward
              </Button>

              {incentives.filter((i) => i.owner_role === 'parent').length > 0 && (
                <div className="space-y-2">
                  {incentives
                    .filter((i) => i.owner_role === 'parent')
                    .map((incentive) => (
                      <div key={incentive.id} className="rounded-2xl bg-secondary/60 p-3.5 text-sm">
                        <span className="font-semibold">{incentive.goal}</span> →{' '}
                        {incentive.incentive}
                        {incentive.effort_based && (
                          <Badge variant="secondary" className="ml-2 rounded-full text-[10px]">
                            effort based
                          </Badge>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <p className="rounded-2xl bg-secondary/50 p-4 text-xs text-muted-foreground">
          The minute-by-minute practice timeline stays with the teacher. This view is deliberately
          the short version.
        </p>
      </div>
    </AppShell>
  );
}