/**
 * Admin console primitives: the role gate, stat tiles, ranked lists and the
 * most/least-used pair. Everything in here is admin-side only.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Info, Lock, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { errorText } from '@/lib/zaki';
import { SignInPanel, ShellTab, useAuth } from '@/components/zaki-ui';
import {
  AccountProfileRow,
  AdminIdentity,
  INTERNAL_ONLY_NOTE,
  UsageRow,
  count,
  humanLabel,
  identityFor,
  isLiveAccount,
  loadAccountProfiles,
  minutesLabel,
  readStoredIdentityId,
  writeStoredIdentityId,
} from '@/lib/admin';

export const ADMIN_TABS: ShellTab[] = [
  { to: '/admin', label: 'Executive' },
  { to: '/admin/accounts', label: 'Accounts' },
  { to: '/admin/curriculum', label: 'Curriculum review' },
  { to: '/admin/isbar', label: 'Isbar' },
];

/* ---------------------------------------------------------------- identity */

export interface AdminIdentityState extends AdminIdentity {
  ready: boolean;
  signedIn: boolean;
  profiles: AccountProfileRow[];
  error: string;
  chooseProfile: (id: number) => void;
  clearProfile: () => void;
}

/**
 * Resolves who is looking at the console. The signed-in Atoms account is matched
 * against the staff directory by email; when the address is not on the
 * directory, an operator can confirm which staff record they are, which is the
 * same pattern the rest of the prototype uses for picking a person.
 */
export function useAdminIdentity(): AdminIdentityState {
  const { state, user } = useAuth();
  const [profiles, setProfiles] = useState<AccountProfileRow[]>([]);
  const [profileId, setProfileId] = useState<number | null>(() => readStoredIdentityId());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (state === 'loading') return;
    if (state === 'anonymous') {
      setReady(true);
      return;
    }
    let cancelled = false;
    loadAccountProfiles()
      .then((rows) => {
        if (cancelled) return;
        setProfiles(rows);
        setProfileId((current) => {
          if (current && rows.some((row) => row.id === current)) return current;
          const email = (user?.email ?? '').trim().toLowerCase();
          const matched = email
            ? rows.find((row) => (row.email ?? '').trim().toLowerCase() === email)
            : undefined;
          return matched ? matched.id : null;
        });
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [state, user?.email]);

  const chooseProfile = useCallback((id: number) => {
    writeStoredIdentityId(id);
    setProfileId(id);
  }, []);

  const clearProfile = useCallback(() => {
    writeStoredIdentityId(null);
    setProfileId(null);
  }, []);

  const identity = useMemo(() => {
    const profile = profiles.find((row) => row.id === profileId) ?? null;
    return identityFor(profile);
  }, [profiles, profileId]);

  return {
    ...identity,
    ready,
    signedIn: state === 'authenticated',
    profiles,
    error,
    chooseProfile,
    clearProfile,
  };
}

/** Shown instead of any admin data whenever the viewer is not cleared for it. */
export function AdminGatePanel({
  gate,
  need,
}: {
  gate: AdminIdentityState;
  need: 'executive' | 'curriculum';
}) {
  if (!gate.signedIn) {
    return (
      <SignInPanel
        blurb={
          need === 'curriculum'
            ? 'Curriculum review is limited to verified teachers. Sign in to continue.'
            : 'The executive console is limited to platform administrators. Sign in to continue.'
        }
      />
    );
  }

  const staff = gate.profiles.filter(
    (profile) =>
      isLiveAccount(profile) &&
      (profile.role === 'admin' || (profile.role === 'teacher' && profile.teacher_verified)),
  );

  if (!gate.profile) {
    return (
      <Card className="mx-auto max-w-2xl rounded-3xl border-2">
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="text-lg">Confirm your staff record</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Your sign-in address is not matched to a staff record yet. Pick your record to open the
            console. Administrators see platform analytics and accounts; verified teachers see
            curriculum review only.
          </p>
          {gate.error && <p className="text-sm text-destructive">{gate.error}</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {staff.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => gate.chooseProfile(profile.id)}
                className="rounded-2xl border-2 border-border bg-card p-3 text-left transition-colors duration-150 hover:md:border-primary"
              >
                <span className="block font-semibold">{profile.display_name}</span>
                <span className="text-xs text-muted-foreground">
                  {profile.role === 'admin' ? 'Administrator' : 'Verified teacher'}
                </span>
              </button>
            ))}
          </div>
          {!staff.length && (
            <p className="text-sm text-muted-foreground">
              No administrator or verified teacher records exist yet.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-auto max-w-2xl rounded-3xl border-2 border-destructive/30 bg-destructive/5">
      <CardContent className="space-y-3 p-6">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-destructive" />
          <h2 className="text-lg">Not available on your record</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          {need === 'curriculum'
            ? 'Releasing curriculum to learners is a teaching decision. It is limited to teachers whose record is marked verified, so an operations administrator cannot approve lesson content.'
            : 'Platform analytics, spend and account administration are limited to administrator records.'}
        </p>
        <p className="text-sm">
          Signed in as <span className="font-semibold">{gate.profile.display_name}</span> (
          {humanLabel(gate.profile.role)}
          {gate.profile.role === 'teacher' && !gate.profile.teacher_verified
            ? ', not yet verified'
            : ''}
          ).
        </p>
        <Button
          variant="outline"
          className="!bg-transparent hover:!bg-transparent"
          onClick={gate.clearProfile}
        >
          Switch record
        </Button>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------- tiles */

export function StatTile({
  label,
  value,
  hint,
  tone = 'default',
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'primary' | 'warn';
  icon?: React.ReactNode;
}) {
  return (
    <Card
      className={cn(
        'rounded-3xl border-2',
        tone === 'primary' && 'border-primary/30 bg-primary/5',
        tone === 'warn' && 'border-improving/40 bg-improving/5',
      )}
    >
      <CardContent className="space-y-1 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          {icon}
          {label}
        </div>
        <p className="font-display text-3xl font-extrabold tracking-tight">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

export function PanelCard({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card className="rounded-3xl border-2">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold">{title}</h3>
            {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
          </div>
          {action}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

export function InternalNote({ text = INTERNAL_ONLY_NOTE }: { text?: string }) {
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-secondary/70 px-3 py-2 text-xs text-muted-foreground">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {text}
    </p>
  );
}

/** Horizontal ranked bars. Widths are relative to the largest row. */
export function BarList({
  rows,
  valueOf,
  formatValue,
  emptyText = 'No data recorded yet.',
}: {
  rows: { key: string; label: string; sublabel?: string }[];
  valueOf: (row: { key: string }) => number;
  formatValue: (value: number) => string;
  emptyText?: string;
}) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  const max = Math.max(...rows.map((row) => valueOf(row)), 1);

  return (
    <ul className="space-y-2.5">
      {rows.map((row) => {
        const value = valueOf(row);
        return (
          <li key={row.key} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold">
                {row.label}
                {row.sublabel && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {row.sublabel}
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatValue(value)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out-quart"
                style={{ width: `${Math.max((value / max) * 100, 2)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** The most-used / least-used pair, shown side by side so the gap is obvious. */
export function ExtremesPair({
  rows,
  unitLabel,
}: {
  rows: UsageRow[];
  unitLabel: string;
}) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">No sessions recorded yet.</p>;
  const most = rows[0];
  const least = rows[rows.length - 1];

  const Cell = ({
    row,
    kind,
  }: {
    row: UsageRow;
    kind: 'most' | 'least';
  }) => (
    <div
      className={cn(
        'rounded-2xl border-2 p-4',
        kind === 'most' ? 'border-mastered/35 bg-mastered/5' : 'border-improving/40 bg-improving/5',
      )}
    >
      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        {kind === 'most' ? (
          <TrendingUp className="h-3.5 w-3.5" />
        ) : (
          <TrendingDown className="h-3.5 w-3.5" />
        )}
        {kind === 'most' ? `Most used ${unitLabel}` : `Least used ${unitLabel}`}
      </span>
      <p className="mt-1.5 font-display text-lg font-bold leading-tight">{row.label}</p>
      {row.sublabel && <p className="text-xs text-muted-foreground">{row.sublabel}</p>}
      <p className="mt-2 text-sm text-muted-foreground">
        {minutesLabel(row.minutes)} · {count(row.sessions)} sessions · {count(row.people)} people
      </p>
    </div>
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Cell row={most} kind="most" />
      {least.key !== most.key && <Cell row={least} kind="least" />}
    </div>
  );
}

export function TargetProgress({
  current,
  target,
  label,
}: {
  current: number;
  target: number;
  label: string;
}) {
  const pct = target ? Math.min((current / target) * 100, 100) : 0;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {count(current)} of {count(target)} · {Math.round(pct)}%
        </span>
      </div>
      <Progress value={pct} className="h-3" />
      <p className="text-xs text-muted-foreground">
        {current >= target
          ? 'Target reached. Set a higher one to keep the curve honest.'
          : `${count(Math.max(target - current, 0))} more weekly active accounts to reach the target.`}
      </p>
    </div>
  );
}

export function StatusBadge({ status }: { status?: string }) {
  const value = status ?? 'active';
  const tone =
    value === 'active' || value === 'approved'
      ? 'bg-mastered/15 text-mastered'
      : value === 'disabled' || value === 'rejected'
        ? 'bg-destructive/15 text-destructive'
        : value === 'open'
          ? 'bg-improving/20 text-improving'
          : 'bg-secondary text-secondary-foreground';
  return (
    <Badge className={cn('rounded-full border-0 font-bold', tone)} variant="secondary">
      {humanLabel(value)}
    </Badge>
  );
}