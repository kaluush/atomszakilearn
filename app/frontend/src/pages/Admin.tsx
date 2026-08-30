/**
 * Executive console: growth, retention, acquisition, engagement, cost and the
 * shared-concept explanation-quality flags. Admin records only.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Coins, Languages, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { errorText } from '@/lib/zaki';
import { AppShell, EmptyState, LoadingRows, SectionTitle } from '@/components/zaki-ui';
import {
  ADMIN_TABS,
  AdminGatePanel,
  BarList,
  ExtremesPair,
  InternalNote,
  PanelCard,
  StatTile,
  TargetProgress,
  useAdminIdentity,
} from '@/components/admin-ui';
import {
  AdminData,
  acquisitionMix,
  activeUserTrend,
  activeUsersByRole,
  aiCostByFeature,
  areaUsage,
  costPerActiveUser,
  count,
  explanationQualityFlags,
  humanLabel,
  languageUsage,
  loadAdminData,
  minutesLabel,
  money,
  readActiveTarget,
  retentionCurve,
  signupsByMonth,
  spendByChannel,
  spendByRegion,
  subjectTopicUsage,
  subjectUsage,
  topActiveUsers,
  writeActiveTarget,
} from '@/lib/admin';

const CHART_MARGIN = { top: 8, right: 12, bottom: 0, left: -12 };

/** Explicit chart colours so a missing CSS token can never blank out a series. */
const SERIES = {
  student: '#0e9f8f',
  teacher: '#7c5cff',
  parent: '#f2822b',
  total: '#0e9f8f',
  cost: '#d94b6a',
};

const axisProps = {
  stroke: '#94a3b8',
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

const tooltipStyle = {
  borderRadius: '1rem',
  border: '2px solid #e2e8f0',
  background: '#ffffff',
  fontSize: '0.8rem',
};

function ChartFrame({ children }: { children: React.ReactElement }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export default function Admin() {
  const gate = useAdminIdentity();
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [target, setTarget] = useState(() => readActiveTarget());
  const [targetDraft, setTargetDraft] = useState(() => String(readActiveTarget()));

  useEffect(() => {
    if (!gate.canSeeExecutive) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadAdminData()
      .then((loaded) => {
        if (!cancelled) setData(loaded);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [gate.canSeeExecutive]);

  const view = useMemo(() => {
    if (!data) return null;
    return {
      live: activeUsersByRole(data.events),
      trend: activeUserTrend(data.events, 8),
      signups: signupsByMonth(data.profiles),
      retention: retentionCurve(data.profiles),
      acquisition: acquisitionMix(data.profiles, data.events),
      subjects: subjectUsage(data.events),
      subjectTopics: subjectTopicUsage(data.events),
      areas: areaUsage(data.events),
      languages: languageUsage(data.events),
      topUsers: topActiveUsers(data.events, data.profiles),
      channels: spendByChannel(data.spend),
      regions: spendByRegion(data.spend),
      cpau: costPerActiveUser(data.spend, data.aiCosts, data.events, data.profiles),
      features: aiCostByFeature(data.aiCosts),
      flags: explanationQualityFlags(data.attempts, data.drafts),
    };
  }, [data]);

  if (!gate.ready || (gate.canSeeExecutive && loading)) {
    return (
      <AppShell tabs={ADMIN_TABS} roleLabel="Admin">
        <LoadingRows rows={4} />
      </AppShell>
    );
  }

  if (!gate.canSeeExecutive) {
    return (
      <AppShell tabs={ADMIN_TABS} roleLabel="Admin">
        <AdminGatePanel gate={gate} need="executive" />
      </AppShell>
    );
  }

  if (error || !view) {
    return (
      <AppShell tabs={ADMIN_TABS} roleLabel="Admin">
        <EmptyState
          title="Could not load platform data"
          body={error || 'No analytics records were returned. Try again in a moment.'}
        />
      </AppShell>
    );
  }

  const latestCpau = view.cpau.length ? view.cpau[view.cpau.length - 1] : null;
  const totalAiCost = view.features.reduce((sum, row) => sum + row.cost, 0);
  const totalSpend = view.channels.reduce((sum, row) => sum + row.amount, 0);
  const totalAccounts = view.signups.length
    ? view.signups[view.signups.length - 1].cumulative
    : 0;
  const topLanguage = view.languages.length ? view.languages[0] : null;

  return (
    <AppShell tabs={ADMIN_TABS} roleLabel="Admin">
      <div className="space-y-6">
        <SectionTitle
          title="Platform overview"
          hint="Aggregate operating numbers. Nothing on this page appears in a student, parent or teacher console."
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile
            label="Active students this week"
            value={count(view.live.student)}
            hint="Distinct learners with a recorded session"
            tone="primary"
            icon={<Users className="h-4 w-4" />}
          />
          <StatTile
            label="Active teachers"
            value={count(view.live.teacher)}
            hint="Lesson, exam and review work"
          />
          <StatTile
            label="Active parents"
            value={count(view.live.parent)}
            hint="Notes, celebrations and rewards"
          />
          <StatTile
            label="Cost per active user"
            value={latestCpau ? money(latestCpau.blended) : '—'}
            hint={
              latestCpau
                ? `${latestCpau.label} · ads plus AI, not cost per click`
                : 'No spend recorded yet'
            }
            icon={<Coins className="h-4 w-4" />}
          />
        </div>

        <Tabs defaultValue="growth" className="space-y-5">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl p-1.5">
            <TabsTrigger value="growth" className="rounded-xl">
              Growth
            </TabsTrigger>
            <TabsTrigger value="engagement" className="rounded-xl">
              Engagement
            </TabsTrigger>
            <TabsTrigger value="cost" className="rounded-xl">
              Cost
            </TabsTrigger>
            <TabsTrigger value="quality" className="rounded-xl">
              Explanation quality
            </TabsTrigger>
          </TabsList>

          {/* -------------------------------------------------------- growth */}
          <TabsContent value="growth" className="space-y-5">
            <PanelCard
              title="Growth toward the active-user target"
              hint="Weekly active accounts across all three roles, measured against a target you set."
              action={
                <form
                  className="flex items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const next = Number(targetDraft);
                    if (!Number.isFinite(next) || next <= 0) return;
                    setTarget(next);
                    writeActiveTarget(next);
                  }}
                >
                  <Input
                    value={targetDraft}
                    onChange={(event) => setTargetDraft(event.target.value)}
                    inputMode="numeric"
                    className="h-9 w-24"
                    aria-label="Active user target"
                  />
                  <Button type="submit" size="sm">
                    Set target
                  </Button>
                </form>
              }
            >
              <TargetProgress
                current={view.live.total}
                target={target}
                label="Weekly active accounts"
              />
              <ChartFrame>
                <LineChart data={view.trend} margin={CHART_MARGIN}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" {...axisProps} />
                  <YAxis {...axisProps} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <ReferenceLine y={target} stroke={SERIES.student} strokeDasharray="6 4" />
                  <Line
                    type="monotone"
                    dataKey="student"
                    name="Students"
                    stroke={SERIES.student}
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="teacher"
                    name="Teachers"
                    stroke={SERIES.teacher}
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="parent"
                    name="Parents"
                    stroke={SERIES.parent}
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ChartFrame>
            </PanelCard>

            <div className="grid gap-5 lg:grid-cols-2">
              <PanelCard
                title="New signups over time"
                hint="Accounts created each month, with the running total behind it."
              >
                <ChartFrame>
                  <AreaChart data={view.signups} margin={CHART_MARGIN}>
                    <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" {...axisProps} />
                    <YAxis {...axisProps} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="cumulative"
                      name="Total accounts"
                      stroke={SERIES.total}
                      fill="rgba(14,159,143,0.18)"
                      strokeWidth={2.5}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      name="New that month"
                      stroke={SERIES.teacher}
                      fill="rgba(124,92,255,0.18)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ChartFrame>
              </PanelCard>

              <PanelCard
                title="Retention and drop-off"
                hint="Share of accounts still active this long after signing up. Accounts too new to reach a milestone are excluded."
              >
                <ul className="space-y-3">
                  {view.retention.map((row) => (
                    <li key={row.day} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-semibold">{row.label}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {Math.round(row.rate * 100)}% stayed ·{' '}
                          {count(row.eligible - row.retained)} dropped off
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-mastered transition-[width] duration-500 ease-out-quart"
                          style={{ width: `${Math.max(row.rate * 100, 1)}%` }}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {count(row.retained)} of {count(row.eligible)} eligible accounts
                      </p>
                    </li>
                  ))}
                </ul>
              </PanelCard>
            </div>

            <PanelCard
              title="Where accounts came from"
              hint="Ad campaigns, organic arrivals, school partnerships and referrals, with how many are active this week."
            >
              <BarList
                rows={view.acquisition.map((row) => ({
                  key: row.channel,
                  label: row.label,
                  sublabel: `${Math.round(row.share * 100)}% of signups · ${count(row.activeNow)} active now`,
                }))}
                valueOf={(row) =>
                  view.acquisition.find((item) => item.channel === row.key)?.signups ?? 0
                }
                formatValue={(value) => `${count(value)} accounts`}
              />
              <p className="text-xs text-muted-foreground">
                {count(totalAccounts)} accounts on the directory in total.
              </p>
            </PanelCard>
          </TabsContent>

          {/* ---------------------------------------------------- engagement */}
          <TabsContent value="engagement" className="space-y-5">
            <PanelCard
              title="Subjects and topics"
              hint="Recorded time per topic across every role, so a neglected topic is as visible as a popular one."
            >
              <ExtremesPair rows={view.subjectTopics} unitLabel="topic" />
              <BarList
                rows={view.subjects.map((row) => ({ key: row.key, label: row.label }))}
                valueOf={(row) => view.subjects.find((item) => item.key === row.key)?.minutes ?? 0}
                formatValue={(value) => minutesLabel(value)}
              />
            </PanelCard>

            <PanelCard
              title="Interface areas"
              hint="Which parts of the product people actually open."
            >
              <ExtremesPair rows={view.areas} unitLabel="area" />
              <BarList
                rows={view.areas.map((row) => ({
                  key: row.key,
                  label: row.label,
                  sublabel: `${count(row.people)} people`,
                }))}
                valueOf={(row) => view.areas.find((item) => item.key === row.key)?.minutes ?? 0}
                formatValue={(value) => minutesLabel(value)}
              />
            </PanelCard>

            <div className="grid gap-5 lg:grid-cols-2">
              <PanelCard
                title="Interface language"
                hint="Which language people are reading the product in."
              >
                {topLanguage && (
                  <div className="flex items-center gap-3 rounded-2xl border-2 border-primary/25 bg-primary/5 p-4">
                    <Languages className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-display text-lg font-bold">{topLanguage.label}</p>
                      <p className="text-xs text-muted-foreground">
                        Most used · {minutesLabel(topLanguage.minutes)} recorded
                      </p>
                    </div>
                  </div>
                )}
                <BarList
                  rows={view.languages.map((row) => ({
                    key: row.key,
                    label: row.label,
                    sublabel: `${count(row.people)} people`,
                  }))}
                  valueOf={(row) =>
                    view.languages.find((item) => item.key === row.key)?.minutes ?? 0
                  }
                  formatValue={(value) => minutesLabel(value)}
                />
              </PanelCard>

              <PanelCard
                title="Most active accounts"
                hint="Used for support and capacity planning."
              >
                <InternalNote />
                <ol className="space-y-2">
                  {view.topUsers.map((row, index) => (
                    <li
                      key={row.profileId}
                      className="flex items-center gap-3 rounded-2xl border-2 border-border bg-card p-3"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{row.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {humanLabel(row.role)} · {count(row.activeDays)} active days
                        </p>
                      </div>
                      <span className="shrink-0 tabular-nums text-sm text-muted-foreground">
                        {minutesLabel(row.minutes)}
                      </span>
                    </li>
                  ))}
                </ol>
              </PanelCard>
            </div>
          </TabsContent>

          {/* ---------------------------------------------------------- cost */}
          <TabsContent value="cost" className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatTile label="Ad spend to date" value={money(totalSpend)} hint="All channels" />
              <StatTile label="AI and API cost" value={money(totalAiCost)} hint="All features" />
              <StatTile
                label="Cost per active user"
                value={latestCpau ? money(latestCpau.cpau) : '—'}
                hint="Ad spend divided by active users"
                tone="primary"
              />
            </div>

            <PanelCard
              title="Cost per active user over time"
              hint="Ad spend per active account, and the blended figure once AI cost is added. Neither is a cost per click or per download."
            >
              <ChartFrame>
                <LineChart data={view.cpau} margin={CHART_MARGIN}>
                  <CartesianGrid strokeDasharray="4 4" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" {...axisProps} />
                  <YAxis {...axisProps} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: number) => money(Number(value))}
                  />
                  <Line
                    type="monotone"
                    dataKey="cpau"
                    name="Ads per active user"
                    stroke={SERIES.parent}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="blended"
                    name="Ads + AI per active user"
                    stroke={SERIES.cost}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ChartFrame>
              <ul className="grid gap-2 sm:grid-cols-3">
                {view.cpau.map((row) => (
                  <li key={row.monthKey} className="rounded-2xl border-2 border-border p-3 text-sm">
                    <p className="font-semibold">{row.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {count(row.activeUsers)} active · {money(row.adSpend)} ads ·{' '}
                      {money(row.aiCost)} AI
                    </p>
                    <p className="mt-1 font-display text-base font-bold">{money(row.blended)}</p>
                  </li>
                ))}
              </ul>
            </PanelCard>

            <div className="grid gap-5 lg:grid-cols-2">
              <PanelCard title="Ad spend by channel" hint="Regional split shown under each channel.">
                <ul className="space-y-3">
                  {view.channels.map((row) => (
                    <li key={row.channel} className="rounded-2xl border-2 border-border p-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold">{row.label}</span>
                        <span className="tabular-nums text-sm">{money(row.amount)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {count(row.signups)} signups attributed
                      </p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {row.regions.map((region) => (
                          <li
                            key={region.region}
                            className="rounded-full bg-secondary px-2.5 py-1 text-xs"
                          >
                            {region.region} · {money(region.amount)}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </PanelCard>

              <div className="space-y-5">
                <PanelCard title="Ad spend by region" hint="Totals across every channel.">
                  <BarList
                    rows={view.regions.map((row) => ({
                      key: row.region,
                      label: row.region,
                      sublabel: `${count(row.channels)} channels · ${count(row.signups)} signups`,
                    }))}
                    valueOf={(row) =>
                      view.regions.find((item) => item.region === row.key)?.amount ?? 0
                    }
                    formatValue={(value) => money(value)}
                  />
                </PanelCard>

                <PanelCard
                  title="AI cost by feature"
                  hint="Where model spend actually goes inside the product."
                >
                  <BarList
                    rows={view.features.map((row) => ({
                      key: row.feature,
                      label: row.label,
                      sublabel: `${Math.round(row.share * 100)}% of AI spend`,
                    }))}
                    valueOf={(row) =>
                      view.features.find((item) => item.feature === row.key)?.cost ?? 0
                    }
                    formatValue={(value) => money(value)}
                  />
                </PanelCard>
              </div>
            </div>
          </TabsContent>

          {/* ------------------------------------------------------- quality */}
          <TabsContent value="quality" className="space-y-5">
            <PanelCard
              title="Concepts where the explanation may be the problem"
              hint="Raised when many different learners stay stuck on the same concept even after the tutor tried several explanation angles."
            >
              <InternalNote text="Aggregate counts only. No child is named here, and none of this reaches a student or parent view." />
              {view.flags.length ? (
                <ul className="space-y-3">
                  {view.flags.map((flag) => (
                    <li
                      key={flag.key}
                      className="rounded-2xl border-2 border-improving/40 bg-improving/5 p-4"
                    >
                      <div className="flex flex-wrap items-start gap-3">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-improving" />
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-base font-bold">{flag.concept}</p>
                          <p className="text-xs text-muted-foreground">
                            {humanLabel(flag.subject)}
                            {flag.topic ? ` · ${flag.topic}` : ''}
                          </p>
                          <p className="mt-2 text-sm text-muted-foreground">{flag.reason}</p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            {count(flag.learnersStuck)} learners · {count(flag.aiAngles)} explanation
                            angles tried
                            {flag.attempts ? ` · ${count(flag.attempts)} unresolved attempts` : ''}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No concept currently has enough stuck learners to suggest the explanation itself
                  needs rewriting.
                </p>
              )}
            </PanelCard>
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}