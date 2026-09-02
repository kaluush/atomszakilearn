/**
 * Executive panel — Isbar section.
 *
 * Deliberately small: six summary cards, a short actionable alert list, and
 * curriculum review for verified teachers. Deeper analytics (tutor
 * effectiveness, placement quality, engagement-vs-mastery, AI cost per skill)
 * are out of scope for V1, but every number here is derived from durable events
 * so those views can be added later without a rebuild.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, ArrowDown, ArrowUp, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { ProviderStatus, errorText as baseErrorText, providerStatus } from '@/lib/zaki';
import { AppShell, EmptyState, LoadingRows, SectionTitle } from '@/components/zaki-ui';
import {
  ADMIN_TABS,
  AdminGatePanel,
  InternalNote,
  PanelCard,
  StatTile,
  useAdminIdentity,
} from '@/components/admin-ui';
import { client } from '@/lib/zaki';
import {
  IsbarAdminData,
  IsbarAlert,
  IsbarCurriculumRow,
  isbarAlerts,
  isbarSignals,
  loadIsbarAdminData,
  today,
} from '@/lib/isbar';

/** Executive wording: platform-wide impact, not one teacher's draft. */
const errorText = (error: unknown) => baseErrorText(error, 'admin');

function AlertRow({ alert }: { alert: IsbarAlert }) {
  return (
    <li
      className={cn(
        'flex items-start gap-2 rounded-2xl border px-3 py-2.5 text-sm',
        alert.tone === 'warn'
          ? 'border-improving/50 bg-improving/5'
          : 'border-border bg-secondary/60',
      )}
    >
      {alert.tone === 'warn' ? (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{alert.text}</span>
    </li>
  );
}

/** Verified teachers reorder and release the AI-drafted path, and rewrite weak explanations. */
function CurriculumReview({
  rows,
  reviewer,
  onChanged,
}: {
  rows: IsbarCurriculumRow[];
  reviewer: string;
  onChanged: () => void;
}) {
  const [saving, setSaving] = useState(0);
  const [notes, setNotes] = useState<Record<number, string>>({});

  const groups = useMemo(() => {
    const map = new Map<string, IsbarCurriculumRow[]>();
    for (const row of rows) {
      const key = row.goal_key ?? 'unnamed goal';
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      items: items.slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    }));
  }, [rows]);

  const patch = async (row: IsbarCurriculumRow, data: Partial<IsbarCurriculumRow>) => {
    setSaving(row.id);
    try {
      await client.entities.isbar_curriculum.update({ id: String(row.id), data });
      onChanged();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSaving(0);
    }
  };

  const move = async (items: IsbarCurriculumRow[], index: number, direction: -1 | 1) => {
    const target = items[index + direction];
    const current = items[index];
    if (!target || !current) return;
    setSaving(current.id);
    try {
      await client.entities.isbar_curriculum.update({
        id: String(current.id),
        data: { position: target.position ?? 0 },
      });
      await client.entities.isbar_curriculum.update({
        id: String(target.id),
        data: { position: current.position ?? 0 },
      });
      onChanged();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSaving(0);
    }
  };

  if (!groups.length) {
    return (
      <EmptyState
        title="No drafted paths yet"
        body="When a learner sets a new goal, the AI-drafted skill path lands here for review before it is released to future learners."
      />
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const live = group.items.filter((row) => row.status === 'live').length;
        return (
          <PanelCard
            key={group.key}
            title={group.key}
            hint={`${group.items.length} steps · ${live} released to learners`}
            action={
              <Button
                size="sm"
                disabled={Boolean(saving)}
                onClick={async () => {
                  for (const row of group.items) {
                    if (row.status !== 'live') {
                      await client.entities.isbar_curriculum.update({
                        id: String(row.id),
                        data: { status: 'live', reviewed_by: reviewer, reviewed_day: today() },
                      });
                    }
                  }
                  toast.success('Path released to learners in this order.');
                  onChanged();
                }}
              >
                Release this order
              </Button>
            }
          >
            <ul className="space-y-3">
              {group.items.map((row, index) => (
                <li key={row.id} className="rounded-2xl border border-border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      {index + 1}. Level {row.level ?? 1}
                    </span>
                    <span className="font-semibold">{row.title}</span>
                    <Badge variant="outline" className="rounded-md">
                      {row.status === 'live' ? 'Live' : row.status === 'retired' ? 'Retired' : 'Draft'}
                    </Badge>
                    {row.flagged && (
                      <Badge className="rounded-md bg-improving/20 text-foreground">
                        Explanation needs a rewrite
                      </Badge>
                    )}
                    <div className="ml-auto flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Move earlier"
                        disabled={index === 0 || Boolean(saving)}
                        onClick={() => move(group.items, index, -1)}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Move later"
                        disabled={index === group.items.length - 1 || Boolean(saving)}
                        onClick={() => move(group.items, index, 1)}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-2 space-y-2">
                    <Textarea
                      rows={2}
                      placeholder="Improve how this skill is explained. Learners are taught inside this note."
                      value={notes[row.id] ?? row.teacher_note ?? ''}
                      onChange={(event) =>
                        setNotes((current) => ({ ...current, [row.id]: event.target.value }))
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="!bg-transparent hover:!bg-transparent"
                        disabled={saving === row.id}
                        onClick={() =>
                          patch(row, {
                            teacher_note: notes[row.id] ?? row.teacher_note ?? '',
                            flagged: false,
                            reviewed_by: reviewer,
                            reviewed_day: today(),
                          })
                        }
                      >
                        Save explanation
                      </Button>
                      {row.status !== 'retired' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground"
                          disabled={saving === row.id}
                          onClick={() => patch(row, { status: 'retired' })}
                        >
                          Remove from path
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </PanelCard>
        );
      })}
    </div>
  );
}

/** Thresholds are configuration, not code. This is where they are set. */
/**
 * Read-only view of AI routing.
 *
 * The key itself is never sent to the browser, so this card can only report the
 * shape of the routing: which providers are available and which one answers.
 * Changing the routing is a server-side settings change, not a UI toggle.
 */
function AiProviderCard() {
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    providerStatus()
      .then(setStatus)
      .catch((err) => setError(errorText(err)));
  }, []);

  const routing = () => {
    if (!status) return '';
    if (status.active === 'own') return "Only the school's own key is used.";
    if (status.active === 'platform_then_own')
      return "The platform AI answers first; the school's own key takes over when the platform fails, for example when its balance runs out.";
    return 'Only the platform AI is used.';
  };

  return (
    <PanelCard
      title="AI provider"
      hint="Where teaching, questions and grading are generated. The key lives on the server only."
    >
      {error ? (
        <p className="text-sm text-muted-foreground">{error}</p>
      ) : !status ? (
        <LoadingRows rows={2} />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant={status.platform_configured ? 'default' : 'outline'}>
              Platform AI {status.platform_configured ? 'configured' : 'not configured'}
            </Badge>
            <Badge variant={status.own_key_configured ? 'default' : 'outline'}>
              Own key {status.own_key_configured ? 'saved' : 'not saved'}
            </Badge>
            {status.own_key_configured && status.own_model && (
              <Badge variant="outline">{status.own_model}</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{routing()}</p>
          <InternalNote
            text={`Routing mode is "${status.mode}". To change it, set AI_PROVIDER_MODE on the server to platform, own or fallback. The key itself is never returned to this page.`}
          />
        </div>
      )}
    </PanelCard>
  );
}

function IsbarConfigPanel({ data, onChanged }: { data: IsbarAdminData; onChanged: () => void }) {
  const config = data.config;
  const [intervals, setIntervals] = useState(config.reviewIntervals.join(','));
  const [light, setLight] = useState(String(config.absenceLightDays));
  const [strong, setStrong] = useState(String(config.absenceStrongDays));
  const [retention, setRetention] = useState(String(config.retentionAlertPct));
  const [support, setSupport] = useState(String(config.supportAlertCount));
  const [confusion, setConfusion] = useState(String(config.confusionAlertCount));
  const [languages, setLanguages] = useState(
    config.languages.map((lang) => `${lang.code}:${lang.label}`).join(','),
  );
  const [trialDays, setTrialDays] = useState(String(config.trialDays));
  const [priceCents, setPriceCents] = useState(String(config.priceCents));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!config.id) {
      toast.error('The Isbar settings row is missing.');
      return;
    }
    setSaving(true);
    try {
      await client.entities.isbar_settings.update({
        id: String(config.id),
        data: {
          review_intervals: intervals,
          absence_light_days: Number(light) || config.absenceLightDays,
          absence_strong_days: Number(strong) || config.absenceStrongDays,
          retention_alert_pct: Number(retention) || config.retentionAlertPct,
          support_alert_count: Number(support) || config.supportAlertCount,
          confusion_alert_count: Number(confusion) || config.confusionAlertCount,
          languages,
          trial_days: Number(trialDays) || config.trialDays,
          price_cents: Number(priceCents) || 0,
        },
      });
      toast.success('Isbar settings saved.');
      onChanged();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, value: string, set: (next: string) => void, hint?: string) => (
    <div className="space-y-1.5">
      <label className="text-sm font-semibold">{label}</label>
      <Input value={value} onChange={(event) => set(event.target.value)} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <div className="space-y-4">
      <AiProviderCard />

      <PanelCard
        title="Spaced review and return checks"
        hint="These numbers drive every scheduled recheck and every smart-return prompt."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {field('Review intervals (days)', intervals, setIntervals, 'Comma separated, after mastery')}
          {field('Absence: brief check', light, setLight, 'Days away')}
          {field('Absence: stronger check', strong, setStrong, 'Days away')}
        </div>
      </PanelCard>

      <PanelCard title="Alert thresholds" hint="Alerts on the summary tab fire from these values.">
        <div className="grid gap-4 sm:grid-cols-3">
          {field('Retention floor (%)', retention, setRetention)}
          {field('Needs Support learners', support, setSupport)}
          {field('Learners stuck on one skill', confusion, setConfusion, 'Flags the explanation')}
        </div>
      </PanelCard>

      <PanelCard
        title="Languages"
        hint="Adding a language is a settings change, not a rebuild. Format: code:Label."
      >
        {field('Explanation languages', languages, setLanguages)}
      </PanelCard>

      <PanelCard
        title="Subscription"
        hint={`Billing is ${config.billingEnabled ? 'on' : 'off'} in V1. The structure is here so pricing can be switched on once there is real usage data.`}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {field('Trial length (days)', trialDays, setTrialDays)}
          {field(`Price (${config.currency} cents)`, priceCents, setPriceCents)}
          <div className="space-y-1.5">
            <label className="text-sm font-semibold">Charging</label>
            <p className="rounded-2xl bg-secondary/60 px-3 py-2 text-sm text-muted-foreground">
              Turned off for V1
            </p>
          </div>
        </div>
      </PanelCard>

      <Button onClick={save} disabled={saving}>
        {saving ? 'Saving' : 'Save Isbar settings'}
      </Button>
    </div>
  );
}

export default function AdminIsbar() {
  const gate = useAdminIdentity();
  const [data, setData] = useState<IsbarAdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(() => {
    setLoading(true);
    loadIsbarAdminData()
      .then((next) => {
        setData(next);
        setError('');
      })
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!gate.ready) return;
    if (!gate.canSeeExecutive && !gate.canReviewCurriculum) {
      setLoading(false);
      return;
    }
    refresh();
  }, [gate.ready, gate.canSeeExecutive, gate.canReviewCurriculum, refresh]);

  const tabs = ADMIN_TABS;

  if (!gate.ready) {
    return (
      <AppShell tabs={tabs} roleLabel="Isbar">
        <LoadingRows rows={4} />
      </AppShell>
    );
  }

  if (!gate.canSeeExecutive && !gate.canReviewCurriculum) {
    return (
      <AppShell tabs={tabs} roleLabel="Isbar">
        <AdminGatePanel gate={gate} need="executive" />
      </AppShell>
    );
  }

  if (loading || !data) {
    return (
      <AppShell tabs={tabs} roleLabel="Isbar">
        {error ? <p className="text-sm text-destructive">{error}</p> : <LoadingRows rows={5} />}
      </AppShell>
    );
  }

  const signals = isbarSignals(data);
  const alerts = isbarAlerts(data, signals);
  const reviewer = gate.profile?.display_name ?? 'verified teacher';

  return (
    <AppShell tabs={tabs} roleLabel="Isbar">
      <div className="space-y-6">
        <SectionTitle
          title="Zaki Isbar"
          body="Adult self-directed learning. Retention is the health signal that matters most here."
        />

        <Tabs defaultValue={gate.canSeeExecutive ? 'summary' : 'curriculum'}>
          <TabsList>
            {gate.canSeeExecutive && <TabsTrigger value="summary">Summary</TabsTrigger>}
            <TabsTrigger value="curriculum">Curriculum review</TabsTrigger>
            {gate.canSeeExecutive && <TabsTrigger value="settings">Settings</TabsTrigger>}
          </TabsList>

          {gate.canSeeExecutive && (
            <TabsContent value="summary" className="space-y-5 pt-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <StatTile
                  label="Active learners"
                  value={String(signals.active7)}
                  hint={`${signals.activeToday} today · ${signals.active30} in 30 days`}
                />
                <StatTile
                  label="New learners"
                  value={String(signals.newLearners)}
                  hint="Created their first goal"
                />
                <StatTile
                  label="Independent mastery rate"
                  value={`${signals.independentRate}%`}
                  hint={`${signals.masteryEvents} mastery attempts recorded`}
                />
                <StatTile
                  label="Spaced Mastery retention"
                  value={`${signals.retentionRate}%`}
                  tone="primary"
                  hint={`${signals.reviewEvents} scheduled rechecks answered`}
                />
                <StatTile
                  label="Needs Support"
                  value={String(signals.needsSupport)}
                  tone={signals.needsSupport ? 'warn' : 'default'}
                  hint="Learners with a skill that is not landing"
                />
                <StatTile
                  label="AI / system error rate"
                  value={`${signals.errorRate}%`}
                  hint="Share of recorded events that failed"
                />
              </div>

              <PanelCard
                title="Alerts"
                hint="A short actionable list. Every threshold is set on the Settings tab."
              >
                {alerts.length ? (
                  <ul className="space-y-2">
                    {alerts.map((alert) => (
                      <AlertRow key={alert.id} alert={alert} />
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nothing is over threshold right now.
                  </p>
                )}
              </PanelCard>

              <InternalNote text="Isbar figures are internal. Learners see only their own progress screen, and there is no parent view in this flow." />
            </TabsContent>
          )}

          <TabsContent value="curriculum" className="space-y-5 pt-5">
            {gate.canReviewCurriculum ? (
              <>
                <InternalNote text="Releasing a path is a teaching decision, so it is limited to verified teacher records. Learners are taught inside the notes saved here rather than from a fresh generation each time." />
                <CurriculumReview
                  rows={data.curriculum}
                  reviewer={reviewer}
                  onChanged={refresh}
                />
              </>
            ) : (
              <AdminGatePanel gate={gate} need="curriculum" />
            )}
          </TabsContent>

          {gate.canSeeExecutive && (
            <TabsContent value="settings" className="pt-5">
              <IsbarConfigPanel data={data} onChanged={refresh} />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </AppShell>
  );
}