/**
 * Rewards, consequences and shout-outs.
 *
 * Two independent shout-out categories — effort and outstanding quality — and a
 * teacher can celebrate a named student publicly without ever revealing a score.
 */
import { useCallback, useEffect, useState } from 'react';
import { Gift, Megaphone, ShieldAlert, Star, Trophy } from 'lucide-react';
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
  CelebrationRow,
  IncentiveRow,
  StudentRow,
  client,
  errorText,
  topicLabel,
} from '@/lib/zaki';
import {
  AppShell,
  EmptyState,
  LoadingRows,
  SectionTitle,
  SignInPanel,
  useAuth,
} from '@/components/zaki-ui';
import { TEACHER_TABS } from './Teacher';

export default function TeacherRewards() {
  const { state } = useAuth();
  const authed = state === 'authenticated';

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [incentives, setIncentives] = useState<IncentiveRow[]>([]);
  const [shoutouts, setShoutouts] = useState<CelebrationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [scope, setScope] = useState('0');
  const [kind, setKind] = useState<'reward' | 'consequence'>('reward');
  const [goal, setGoal] = useState('');
  const [incentive, setIncentive] = useState('');
  const [effortBased, setEffortBased] = useState(true);
  const [saving, setSaving] = useState(false);

  const [shoutStudent, setShoutStudent] = useState('');
  const [shoutKind, setShoutKind] = useState<'effort_shoutout' | 'quality_shoutout'>(
    'effort_shoutout',
  );
  const [shoutMessage, setShoutMessage] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!authed) return;
    setLoading(true);
    try {
      const [studentRes, incentiveRes, celebrationRes] = await Promise.all([
        client.entities.students.query({ sort: 'created_at', limit: 60 }),
        client.entities.incentives.query({ sort: '-created_at', limit: 40 }),
        client.entities.celebrations.query({ sort: '-created_at', limit: 40 }),
      ]);
      const list = (studentRes?.data?.items ?? []) as StudentRow[];
      setStudents(list);
      if (!shoutStudent && list.length) setShoutStudent(String(list[0].id));
      setIncentives((incentiveRes?.data?.items ?? []) as IncentiveRow[]);
      setShoutouts(
        ((celebrationRes?.data?.items ?? []) as CelebrationRow[]).filter((c) =>
          c.kind?.endsWith('shoutout'),
        ),
      );
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed]);

  useEffect(() => {
    load();
  }, [load]);

  const saveIncentive = useCallback(async () => {
    if (!goal.trim() || !incentive.trim()) {
      toast.error('Describe both the goal and what follows from it.');
      return;
    }
    setSaving(true);
    try {
      await client.entities.incentives.create({
        data: {
          student_id: Number(scope),
          owner_role: 'teacher',
          kind,
          goal: goal.trim(),
          incentive: incentive.trim(),
          effort_based: effortBased,
          active: true,
        },
      });
      toast.success(
        Number(scope) === 0 ? 'Set for the whole class.' : 'Set for that student only.',
      );
      setGoal('');
      setIncentive('');
      load();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  }, [effortBased, goal, incentive, kind, load, scope]);

  /** Public praise with the score deliberately withheld. */
  const sendShoutout = useCallback(async () => {
    const target = students.find((s) => String(s.id) === shoutStudent);
    if (!target || !shoutMessage.trim()) {
      toast.error('Pick a student and write what you want to say.');
      return;
    }
    setSending(true);
    try {
      await client.entities.celebrations.create({
        data: {
          student_id: target.id,
          kind: shoutKind,
          message: shoutMessage.trim(),
          from_role: 'teacher',
          ai_drafted: false,
          seen_by_student: false,
          public_shoutout: true,
          hide_score: true,
        },
      });
      toast.success(`${target.name} has been celebrated — no score shared.`);
      setShoutMessage('');
      load();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSending(false);
    }
  }, [load, shoutKind, shoutMessage, shoutStudent, students]);

  if (state === 'loading' || loading) {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <LoadingRows rows={3} />
      </AppShell>
    );
  }

  if (!authed) {
    return (
      <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
        <SignInPanel blurb="Sign in to set class rewards and celebrate your students." />
      </AppShell>
    );
  }

  return (
    <AppShell tabs={TEACHER_TABS} roleLabel="Teacher">
      <div className="space-y-6">
        <SectionTitle
          title="Rewards and recognition"
          hint="Effort is weighted above raw talent. Nothing here exposes one student's score to another."
        />

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Rewards and consequences */}
          <Card className="rounded-3xl border-2">
            <CardContent className="space-y-4 p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <Gift className="h-4.5 w-4.5 text-primary" /> Set a reward or consequence
              </h3>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Applies to</Label>
                  <Select value={scope} onValueChange={setScope}>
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
                <div className="space-y-2">
                  <Label>Type</Label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setKind('reward')}
                      className={cn(
                        'flex-1 rounded-full border-2 px-3 py-2 text-sm font-bold transition-all duration-150 ease-out-quart',
                        kind === 'reward'
                          ? 'border-transparent bg-mastered text-white'
                          : 'border-border bg-card',
                      )}
                    >
                      Reward
                    </button>
                    <button
                      type="button"
                      onClick={() => setKind('consequence')}
                      className={cn(
                        'flex-1 rounded-full border-2 px-3 py-2 text-sm font-bold transition-all duration-150 ease-out-quart',
                        kind === 'consequence'
                          ? 'border-transparent bg-destructive text-destructive-foreground'
                          : 'border-border bg-card',
                      )}
                    >
                      Consequence
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reward-goal">The goal</Label>
                <Input
                  id="reward-goal"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder={
                    kind === 'reward'
                      ? 'Master five topics this week'
                      : 'No improvement on subject–verb agreement by Friday'
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="reward-what">What follows</Label>
                <Textarea
                  id="reward-what"
                  value={incentive}
                  onChange={(e) => setIncentive(e.target.value)}
                  placeholder={
                    kind === 'reward' ? 'No homework on Friday' : 'One extra practice set on Monday'
                  }
                  className="min-h-20 rounded-2xl"
                />
              </div>

              <div className="flex items-center gap-2.5 rounded-2xl bg-accent/40 p-3.5">
                <Switch
                  id="effort-based"
                  checked={effortBased}
                  onCheckedChange={setEffortBased}
                />
                <Label htmlFor="effort-based" className="text-sm">
                  Judge this on effort, not on raw scores
                </Label>
              </div>

              <Button onClick={saveIncentive} disabled={saving}>
                {kind === 'reward' ? (
                  <>
                    <Trophy className="mr-1.5 h-4 w-4" /> Set the reward
                  </>
                ) : (
                  <>
                    <ShieldAlert className="mr-1.5 h-4 w-4" /> Set the consequence
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Shout-outs */}
          <Card className="rounded-3xl border-2">
            <CardContent className="space-y-4 p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <Megaphone className="h-4.5 w-4.5 text-primary" /> Celebrate a student publicly
              </h3>
              <p className="text-sm text-muted-foreground">
                Their name is shared. Their score never is.
              </p>

              <div className="space-y-2">
                <Label>Student</Label>
                <Select value={shoutStudent} onValueChange={setShoutStudent}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pick a student" />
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

              <div className="space-y-2">
                <Label>Category</Label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setShoutKind('effort_shoutout')}
                    className={cn(
                      'flex-1 rounded-full border-2 px-3 py-2 text-sm font-bold transition-all duration-150 ease-out-quart',
                      shoutKind === 'effort_shoutout'
                        ? 'border-transparent bg-improving text-white'
                        : 'border-border bg-card',
                    )}
                  >
                    <Star className="mr-1.5 inline h-3.5 w-3.5" /> Effort
                  </button>
                  <button
                    type="button"
                    onClick={() => setShoutKind('quality_shoutout')}
                    className={cn(
                      'flex-1 rounded-full border-2 px-3 py-2 text-sm font-bold transition-all duration-150 ease-out-quart',
                      shoutKind === 'quality_shoutout'
                        ? 'border-transparent bg-subject-math text-white'
                        : 'border-border bg-card',
                    )}
                  >
                    <Trophy className="mr-1.5 inline h-3.5 w-3.5" /> Outstanding work
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Two independent categories, so trying hard is recognised separately from getting it
                  right.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="shout-message">What you want to say</Label>
                <Textarea
                  id="shout-message"
                  value={shoutMessage}
                  onChange={(e) => setShoutMessage(e.target.value)}
                  placeholder="Stuck with the same tough paragraph four times without giving up."
                  className="min-h-24 rounded-2xl"
                />
              </div>

              <Button onClick={sendShoutout} disabled={sending}>
                <Megaphone className="mr-1.5 h-4 w-4" /> Celebrate without the score
              </Button>
            </CardContent>
          </Card>
        </div>

        <section>
          <SectionTitle title="Currently active" />
          {incentives.length === 0 && shoutouts.length === 0 ? (
            <EmptyState
              title="Nothing set yet"
              body="Set one class-wide reward tied to effort and see how the room responds."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {incentives.map((item) => {
                const target = students.find((s) => s.id === item.student_id);
                return (
                  <Card
                    key={item.id}
                    className={cn(
                      'rounded-3xl border-2',
                      item.kind === 'consequence' ? 'border-destructive/30' : 'border-mastered/30',
                    )}
                  >
                    <CardContent className="space-y-2 p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          className={cn(
                            'rounded-full',
                            item.kind === 'consequence'
                              ? 'bg-destructive text-destructive-foreground'
                              : 'bg-mastered text-white',
                          )}
                        >
                          {item.kind}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full text-[11px]">
                          {item.student_id === 0 ? 'whole class' : (target?.name ?? 'one student')}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full text-[11px]">
                          set by {item.owner_role}
                        </Badge>
                        {item.effort_based && (
                          <Badge variant="secondary" className="rounded-full text-[11px]">
                            effort based
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm font-semibold">{item.goal}</p>
                      <p className="text-sm text-muted-foreground">→ {item.incentive}</p>
                    </CardContent>
                  </Card>
                );
              })}

              {shoutouts.map((shout) => {
                const target = students.find((s) => s.id === shout.student_id);
                return (
                  <Card key={`shout-${shout.id}`} className="rounded-3xl border-2 bg-accent/30">
                    <CardContent className="space-y-2 p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="rounded-full">
                          {shout.kind === 'effort_shoutout' ? 'Effort' : 'Outstanding work'}
                        </Badge>
                        <span className="text-sm font-bold">{target?.name ?? 'A student'}</span>
                        <Badge variant="secondary" className="ml-auto rounded-full text-[10px]">
                          score hidden
                        </Badge>
                      </div>
                      <p className="text-sm">{shout.message}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}