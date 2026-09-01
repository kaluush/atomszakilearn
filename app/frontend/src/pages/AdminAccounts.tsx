/**
 * Account administration: change the account type, disable or delete an account
 * for misuse, and review suspicious-activity flags.
 *
 * Two boundaries are deliberate. Passwords are never touched here — reset stays
 * self-service for the account holder. And a security flag is review-only: it
 * records a human decision and never disables anything by itself.
 */
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { KeyRound, Search, ShieldAlert, Trash2, UserCog } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { client, errorText } from '@/lib/zaki';
import { AppShell, EmptyState, LoadingRows, SectionTitle } from '@/components/zaki-ui';
import {
  ADMIN_TABS,
  AdminGatePanel,
  InternalNote,
  PanelCard,
  StatTile,
  StatusBadge,
  useAdminIdentity,
} from '@/components/admin-ui';
import {
  AccountProfileRow,
  AccountStatus,
  PASSWORD_RESET_NOTE,
  PlatformRole,
  SecurityFlagRow,
  count,
  deleteAccount,
  humanLabel,
  loadAccountProfiles,
  reviewSecurityFlag,
  setAccountRole,
  setAccountStatus,
  setTeacherVerified,
} from '@/lib/admin';

const ROLE_OPTIONS: PlatformRole[] = ['student', 'teacher', 'parent', 'self', 'admin'];

function StatusActionDialog({
  profile,
  onDone,
}: {
  profile: AccountProfileRow;
  onDone: () => void;
}) {
  const disabled = (profile.account_status ?? 'active') === 'disabled';
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const apply = async (status: AccountStatus) => {
    if (status === 'disabled' && !reason.trim()) {
      toast.error('Write why this account is being disabled.');
      return;
    }
    setSaving(true);
    try {
      await setAccountStatus(profile.id, status, reason.trim());
      toast.success(
        status === 'disabled'
          ? `${profile.display_name} can no longer sign in.`
          : `${profile.display_name} is active again.`,
      );
      setOpen(false);
      setReason('');
      onDone();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="!bg-transparent hover:!bg-transparent">
          {disabled ? 'Re-enable' : 'Disable'}
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>
            {disabled ? 'Re-enable' : 'Disable'} {profile.display_name}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {disabled
            ? 'The account will be able to sign in again straight away.'
            : 'The account stays on the directory with its history intact, but cannot be used until it is re-enabled.'}
        </p>
        {profile.status_reason && (
          <p className="rounded-2xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
            Previous note: {profile.status_reason}
          </p>
        )}
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={
            disabled
              ? 'Optional note about why it is being re-enabled'
              : 'Why is this account being disabled?'
          }
          rows={3}
          className="rounded-2xl"
        />
        <DialogFooter>
          <Button
            onClick={() => apply(disabled ? 'active' : 'disabled')}
            disabled={saving}
            variant={disabled ? 'default' : 'destructive'}
          >
            {saving ? 'Saving…' : disabled ? 'Re-enable account' : 'Disable account'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteDialog({
  profile,
  onDone,
}: {
  profile: AccountProfileRow;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [saving, setSaving] = useState(false);

  const remove = async () => {
    setSaving(true);
    try {
      await deleteAccount(profile.id);
      toast.success(`${profile.display_name} was deleted from the directory.`);
      setOpen(false);
      setConfirmText('');
      onDone();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="!bg-transparent text-destructive hover:!bg-transparent"
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
          Delete
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>Delete {profile.display_name}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          This removes the account record permanently. Disabling is usually the better first step,
          because it keeps the history while stopping access. Type the account name to confirm.
        </p>
        <Input
          value={confirmText}
          onChange={(event) => setConfirmText(event.target.value)}
          placeholder={profile.display_name}
          className="rounded-2xl"
        />
        <DialogFooter>
          <Button
            variant="destructive"
            disabled={saving || confirmText.trim() !== profile.display_name}
            onClick={remove}
          >
            {saving ? 'Deleting…' : 'Delete permanently'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FlagReviewDialog({
  flag,
  who,
  reviewer,
  onDone,
}: {
  flag: SecurityFlagRow;
  who: string;
  reviewer: string;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const record = async (status: 'reviewed' | 'dismissed') => {
    setSaving(true);
    try {
      await reviewSecurityFlag(flag.id, status, reviewer, note.trim());
      toast.success('Review recorded. The account itself was not changed.');
      setOpen(false);
      setNote('');
      onDone();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="!bg-transparent hover:!bg-transparent">
          Record review
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>{humanLabel(flag.kind)}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <p className="font-semibold">{who}</p>
          <p className="text-muted-foreground">{flag.window_label}</p>
          {flag.detail && <p className="text-muted-foreground">{flag.detail}</p>}
        </div>
        <p className="rounded-2xl bg-secondary px-3 py-2 text-xs text-muted-foreground">
          {PASSWORD_RESET_NOTE}
        </p>
        <Textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="What did you find? This is kept as the review history."
          rows={3}
          className="rounded-2xl"
        />
        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            className="!bg-transparent hover:!bg-transparent"
            disabled={saving}
            onClick={() => record('dismissed')}
          >
            Not a problem
          </Button>
          <Button disabled={saving} onClick={() => record('reviewed')}>
            {saving ? 'Saving…' : 'Mark reviewed'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function AdminAccounts() {
  const gate = useAdminIdentity();
  const [profiles, setProfiles] = useState<AccountProfileRow[]>([]);
  const [flags, setFlags] = useState<SecurityFlagRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | PlatformRole>('all');
  const [busyId, setBusyId] = useState<number | null>(null);

  const reload = async () => {
    setLoading(true);
    try {
      const [directory, flagRes] = await Promise.all([
        loadAccountProfiles(),
        client.entities.security_flags.query({ sort: '-id', limit: 200 }),
      ]);
      setProfiles(directory);
      setFlags((flagRes?.data?.items ?? []) as SecurityFlagRow[]);
      setError('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!gate.canSeeExecutive) {
      setLoading(false);
      return;
    }
    void reload();
    // Reloads are triggered explicitly after each write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.canSeeExecutive]);

  const nameById = useMemo(
    () => new Map(profiles.map((profile) => [profile.id, profile])),
    [profiles],
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return profiles.filter((profile) => {
      if (roleFilter !== 'all' && profile.role !== roleFilter) return false;
      if (!needle) return true;
      return (
        profile.display_name.toLowerCase().includes(needle) ||
        (profile.email ?? '').toLowerCase().includes(needle)
      );
    });
  }, [profiles, roleFilter, search]);

  const openFlags = flags.filter((flag) => (flag.status ?? 'open') === 'open');
  const closedFlags = flags.filter((flag) => (flag.status ?? 'open') !== 'open');
  const disabledCount = profiles.filter(
    (profile) => (profile.account_status ?? 'active') === 'disabled',
  ).length;

  const changeRole = async (profile: AccountProfileRow, role: PlatformRole) => {
    setBusyId(profile.id);
    try {
      await setAccountRole(profile.id, role);
      toast.success(`${profile.display_name} is now a ${humanLabel(role).toLowerCase()} account.`);
      await reload();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  const toggleVerified = async (profile: AccountProfileRow) => {
    setBusyId(profile.id);
    try {
      await setTeacherVerified(profile.id, !profile.teacher_verified);
      toast.success(
        profile.teacher_verified
          ? `${profile.display_name} is no longer a verified teacher.`
          : `${profile.display_name} can now review curriculum.`,
      );
      await reload();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  if (!gate.ready || (gate.canSeeExecutive && loading && !profiles.length)) {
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

  if (error && !profiles.length) {
    return (
      <AppShell tabs={ADMIN_TABS} roleLabel="Admin">
        <EmptyState title="Could not load the account directory" body={error} />
      </AppShell>
    );
  }

  return (
    <AppShell tabs={ADMIN_TABS} roleLabel="Admin">
      <div className="space-y-6">
        <SectionTitle
          title="Accounts"
          hint="Set the account type, stop misuse, and review suspicious sign-in activity."
        />

        <Card className="rounded-3xl border-2 border-primary/25 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-5">
            <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h3 className="font-display text-base font-bold">Passwords are not managed here</h3>
              <p className="mt-1 text-sm text-muted-foreground">{PASSWORD_RESET_NOTE}</p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="Accounts on the directory" value={count(profiles.length)} />
          <StatTile
            label="Disabled for misuse"
            value={count(disabledCount)}
            tone={disabledCount ? 'warn' : 'default'}
          />
          <StatTile
            label="Flags awaiting review"
            value={count(openFlags.length)}
            tone={openFlags.length ? 'warn' : 'default'}
            icon={<ShieldAlert className="h-4 w-4" />}
          />
        </div>

        <Tabs defaultValue="directory" className="space-y-5">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl p-1.5">
            <TabsTrigger value="directory" className="rounded-xl">
              Directory
            </TabsTrigger>
            <TabsTrigger value="flags" className="rounded-xl">
              Suspicious activity ({openFlags.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="directory" className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[14rem] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by name or email"
                  className="pl-9"
                />
              </div>
              <Select
                value={roleFilter}
                onValueChange={(value) => setRoleFilter(value as 'all' | PlatformRole)}
              >
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All account types</SelectItem>
                  {ROLE_OPTIONS.map((role) => (
                    <SelectItem key={role} value={role}>
                      {humanLabel(role)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {visible.length ? (
              <ul className="space-y-3">
                {visible.map((profile) => (
                  <li
                    key={profile.id}
                    className="rounded-3xl border-2 border-border bg-card p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-secondary">
                        <UserCog className="h-5 w-5 text-muted-foreground" />
                      </span>
                      <div className="min-w-[12rem] flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-base font-bold">{profile.display_name}</p>
                          <StatusBadge status={profile.account_status ?? 'active'} />
                          {profile.role === 'teacher' && profile.teacher_verified && (
                            <span className="rounded-full bg-mastered/15 px-2.5 py-0.5 text-xs font-bold text-mastered">
                              Verified teacher
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {profile.email || 'No email recorded'} · joined{' '}
                          {profile.signup_day || 'unknown'} · last active{' '}
                          {profile.last_active_day || 'never'}
                        </p>
                        {profile.status_reason && (
                          <p className="mt-1.5 rounded-2xl bg-secondary px-3 py-1.5 text-xs text-muted-foreground">
                            {profile.status_reason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={profile.role}
                          disabled={busyId === profile.id}
                          onValueChange={(value) => changeRole(profile, value as PlatformRole)}
                        >
                          <SelectTrigger className="h-9 w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {ROLE_OPTIONS.map((role) => (
                              <SelectItem key={role} value={role}>
                                {humanLabel(role)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {profile.role === 'teacher' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="!bg-transparent hover:!bg-transparent"
                            disabled={busyId === profile.id}
                            onClick={() => toggleVerified(profile)}
                          >
                            {profile.teacher_verified ? 'Remove verification' : 'Mark verified'}
                          </Button>
                        )}
                        <StatusActionDialog profile={profile} onDone={reload} />
                        <DeleteDialog profile={profile} onDone={reload} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No accounts match"
                body="Try a different name, email or account type."
              />
            )}
          </TabsContent>

          <TabsContent value="flags" className="space-y-5">
            <PanelCard
              title="Awaiting review"
              hint="Repeated failed sign-ins and repeated reset requests are surfaced for a human to look at. Nothing here blocks an account by itself."
            >
              <InternalNote text={PASSWORD_RESET_NOTE} />
              {openFlags.length ? (
                <ul className="space-y-3">
                  {openFlags.map((flag) => {
                    const owner = nameById.get(flag.profile_id);
                    const who = owner?.display_name ?? `Account ${flag.profile_id}`;
                    return (
                      <li
                        key={flag.id}
                        className="rounded-2xl border-2 border-improving/40 bg-improving/5 p-4"
                      >
                        <div className="flex flex-wrap items-start gap-3">
                          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-improving" />
                          <div className="min-w-[12rem] flex-1">
                            <p className="font-display text-base font-bold">
                              {humanLabel(flag.kind)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {who}
                              {owner ? ` · ${humanLabel(owner.role)}` : ''} ·{' '}
                              {flag.window_label || `${count(flag.occurrences ?? 0)} events`}
                            </p>
                            {flag.detail && (
                              <p className="mt-2 text-sm text-muted-foreground">{flag.detail}</p>
                            )}
                          </div>
                          <FlagReviewDialog
                            flag={flag}
                            who={who}
                            reviewer={gate.profile?.display_name ?? 'Administrator'}
                            onDone={reload}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nothing is waiting. New flags appear here as soon as they are raised.
                </p>
              )}
            </PanelCard>

            <PanelCard title="Already reviewed" hint="Kept as history so a pattern stays visible.">
              {closedFlags.length ? (
                <ul className="space-y-2">
                  {closedFlags.map((flag) => {
                    const owner = nameById.get(flag.profile_id);
                    return (
                      <li
                        key={flag.id}
                        className="rounded-2xl border-2 border-border p-3 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{humanLabel(flag.kind)}</span>
                          <StatusBadge status={flag.status ?? 'reviewed'} />
                          <span className="text-xs text-muted-foreground">
                            {owner?.display_name ?? `Account ${flag.profile_id}`}
                          </span>
                        </div>
                        {flag.review_note && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {flag.reviewed_by ? `${flag.reviewed_by}: ` : ''}
                            {flag.review_note}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No reviewed flags yet.</p>
              )}
            </PanelCard>
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}