/**
 * Curriculum review, restricted to verified teachers.
 *
 * The AI writes the draft content and a suggested order; a teacher edits the
 * wording, reorders the sequence and decides what goes live. Both the edits and
 * the published order are persisted, so what a learner receives is the version a
 * teacher actually approved. An operations administrator cannot approve content
 * here — that gate lives in the identity check.
 */
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, BookOpenCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { client, errorText } from '@/lib/zaki';
import { AppShell, EmptyState, LoadingRows, SectionTitle } from '@/components/zaki-ui';
import {
  ADMIN_TABS,
  AdminGatePanel,
  PanelCard,
  StatTile,
  StatusBadge,
  useAdminIdentity,
} from '@/components/admin-ui';
import {
  CurriculumDraftRow,
  DraftGroup,
  count,
  groupDrafts,
  humanLabel,
  moveDraft,
  rejectDraft,
  releaseDraft,
  saveDraftBody,
  withdrawDraft,
} from '@/lib/admin';

function DraftCard({
  draft,
  position,
  total,
  reviewer,
  onMove,
  onChanged,
}: {
  draft: CurriculumDraftRow;
  position: number;
  total: number;
  reviewer: string;
  onMove: (direction: -1 | 1) => void;
  onChanged: () => void;
}) {
  const [body, setBody] = useState(draft.draft_body ?? '');
  const [note, setNote] = useState(draft.reviewer_note ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBody(draft.draft_body ?? '');
    setNote(draft.reviewer_note ?? '');
  }, [draft.draft_body, draft.reviewer_note]);

  const dirty = body.trim() !== (draft.draft_body ?? '').trim();

  const run = async (action: 'save' | 'release' | 'reject' | 'withdraw') => {
    if (action !== 'withdraw' && !body.trim()) {
      toast.error('The draft cannot be released empty.');
      return;
    }
    setSaving(true);
    try {
      if (action === 'save') {
        await saveDraftBody(draft.id, body.trim(), reviewer, note.trim());
        toast.success('Your edit is saved. It is not live until you release it.');
      } else if (action === 'release') {
        if (dirty) await saveDraftBody(draft.id, body.trim(), reviewer, note.trim());
        await releaseDraft(draft.id, reviewer, note.trim());
        toast.success('Released to learners in this position.');
      } else if (action === 'reject') {
        await rejectDraft(draft.id, reviewer, note.trim());
        toast.success('Marked as rejected. Learners will not receive it.');
      } else {
        await withdrawDraft(draft.id, reviewer);
        toast.success('Withdrawn from learners.');
      }
      onChanged();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="rounded-3xl border-2 border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-primary text-sm font-bold text-primary-foreground">
          {position + 1}
        </span>
        <div className="min-w-[12rem] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-base font-bold">{draft.concept}</p>
            <StatusBadge status={draft.status ?? 'pending'} />
            {draft.live && (
              <span className="rounded-full bg-mastered/15 px-2.5 py-0.5 text-xs font-bold text-mastered">
                Live for learners
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Drafted by {draft.ai_model || 'the tutor'}
            {typeof draft.learners_stuck === 'number' && draft.learners_stuck > 0
              ? ` · ${count(draft.learners_stuck)} learners currently stuck here`
              : ''}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button
            size="icon"
            variant="outline"
            className="h-9 w-9 !bg-transparent hover:!bg-transparent"
            aria-label="Move earlier in the sequence"
            disabled={position === 0 || saving}
            onClick={() => onMove(-1)}
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            variant="outline"
            className="h-9 w-9 !bg-transparent hover:!bg-transparent"
            aria-label="Move later in the sequence"
            disabled={position === total - 1 || saving}
            onClick={() => onMove(1)}
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {draft.rationale && (
        <p className="mt-3 rounded-2xl border-2 border-dashed border-border bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Why here: </span>
          {draft.rationale}
        </p>
      )}

      <div className="mt-3 space-y-2">
        <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Content a learner will receive
        </label>
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={4}
          className="rounded-2xl"
        />
        <Textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          placeholder="Your review note, kept with the record"
          className="rounded-2xl"
        />
      </div>

      {draft.reviewed_by && (
        <p className="mt-2 text-xs text-muted-foreground">
          Last reviewed by {draft.reviewed_by}
          {draft.reviewer_note ? ` — ${draft.reviewer_note}` : ''}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" disabled={saving || !dirty} onClick={() => run('save')}>
          Save edit
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="!bg-transparent hover:!bg-transparent"
          disabled={saving}
          onClick={() => run('release')}
        >
          {draft.live ? 'Re-release with edits' : 'Release to learners'}
        </Button>
        {draft.live ? (
          <Button
            size="sm"
            variant="outline"
            className="!bg-transparent hover:!bg-transparent"
            disabled={saving}
            onClick={() => run('withdraw')}
          >
            Withdraw
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="!bg-transparent text-destructive hover:!bg-transparent"
            disabled={saving}
            onClick={() => run('reject')}
          >
            Reject
          </Button>
        )}
      </div>
    </li>
  );
}

export default function AdminCurriculum() {
  const gate = useAdminIdentity();
  const [drafts, setDrafts] = useState<CurriculumDraftRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = async () => {
    setLoading(true);
    try {
      const res = await client.entities.curriculum_drafts.query({
        sort: 'sequence_order',
        limit: 300,
      });
      setDrafts((res?.data?.items ?? []) as CurriculumDraftRow[]);
      setError('');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!gate.canReviewCurriculum) {
      setLoading(false);
      return;
    }
    void reload();
    // Reloaded explicitly after each write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.canReviewCurriculum]);

  const groups = useMemo(() => groupDrafts(drafts), [drafts]);
  const pending = drafts.filter((draft) => (draft.status ?? 'pending') === 'pending').length;
  const live = drafts.filter((draft) => draft.live).length;

  const reorder = async (group: DraftGroup, index: number, direction: -1 | 1) => {
    try {
      const reordered = await moveDraft(group, index, direction);
      const byId = new Map(reordered.map((item) => [item.id, item.sequence_order]));
      setDrafts((prev) =>
        prev.map((draft) =>
          byId.has(draft.id) ? { ...draft, sequence_order: byId.get(draft.id) } : draft,
        ),
      );
      toast.success('New order saved.');
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  if (!gate.ready || (gate.canReviewCurriculum && loading && !drafts.length)) {
    return (
      <AppShell tabs={ADMIN_TABS} roleLabel="Teacher review">
        <LoadingRows rows={4} />
      </AppShell>
    );
  }

  if (!gate.canReviewCurriculum) {
    return (
      <AppShell tabs={ADMIN_TABS} roleLabel="Teacher review">
        <AdminGatePanel gate={gate} need="curriculum" />
      </AppShell>
    );
  }

  if (error && !drafts.length) {
    return (
      <AppShell tabs={ADMIN_TABS} roleLabel="Teacher review">
        <EmptyState title="Could not load the drafts" body={error} />
      </AppShell>
    );
  }

  return (
    <AppShell tabs={ADMIN_TABS} roleLabel="Teacher review">
      <div className="space-y-6">
        <SectionTitle
          title="Curriculum review"
          hint="The tutor proposes the content and the order. You decide what reaches a learner."
        />

        <Card className="rounded-3xl border-2 border-primary/25 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-5">
            <BookOpenCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h3 className="font-display text-base font-bold">
                Reviewing as {gate.profile?.display_name}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Verified teachers only. Nothing on this page is released until you release it, and an
                operations administrator cannot approve curriculum content in your place.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="Drafts in total" value={count(drafts.length)} />
          <StatTile
            label="Waiting for you"
            value={count(pending)}
            tone={pending ? 'warn' : 'default'}
            icon={<Sparkles className="h-4 w-4" />}
          />
          <StatTile label="Live for learners" value={count(live)} tone="primary" />
        </div>

        {groups.length ? (
          <div className="space-y-5">
            {groups.map((group) => (
              <PanelCard
                key={group.key}
                title={group.topic}
                hint={`${humanLabel(group.subject)} · ${count(group.items.length)} steps in the order shown`}
              >
                <ul className="space-y-3">
                  {group.items.map((draft, index) => (
                    <DraftCard
                      key={draft.id}
                      draft={draft}
                      position={index}
                      total={group.items.length}
                      reviewer={gate.profile?.display_name ?? 'Verified teacher'}
                      onMove={(direction) => reorder(group, index, direction)}
                      onChanged={reload}
                    />
                  ))}
                </ul>
              </PanelCard>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No drafts waiting"
            body="When the tutor proposes new curriculum content, it will appear here for your review."
          />
        )}
      </div>
    </AppShell>
  );
}