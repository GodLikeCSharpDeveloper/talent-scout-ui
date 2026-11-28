import { t } from '../../i18n';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  UserPlus,
} from 'lucide-react';
import { useCommand } from '../../api/hooks';
import { Avatar, Badge, Button, Empty, ErrorState, Loading, Modal } from '../../components/ui';
import type { Campaign, Enrollment } from '../../domain/types';
import {
  contactEligible,
  exclusionEligible,
  invitationEligible,
  statusLabels,
  reassessmentEligible,
} from '../../domain/pipeline';
import { CandidateDetail } from './CandidateDetail';
import { useRealtime } from '../../realtime/Realtime';
import { useReassessment } from './useReassessment';
import { LinkedInStatusCell, LinkedInLinks } from './CandidateLinks';
import {
  candidatePageDefaults,
  useCandidatePage,
  type CandidatePageOptions,
  type CandidateSortField,
} from '../../api/candidatePage';
export function CandidateTable({ campaign }: { campaign: Campaign }) {
  const [view, setView] = useState<CandidatePageOptions>(candidatePageDefaults);
  const { search, filter } = view;
  const query = useCandidatePage(campaign.id, view);
  const page = query.data?.page ?? view.page;
  const { operations } = useRealtime();
  const [selected, setSelected] = useState<string[]>([]);
  const [detailSnapshot, setDetail] = useState<Enrollment | null>(null);
  const [decision, setDecision] = useState<string | null>(null);
  const command = useCommand(t('Decision saved. The server handles subsequent delivery.'));
  const reassessment = useReassessment();
  const [reassessOpen, setReassessOpen] = useState(false);
  const busy = command.isPending || reassessment.isPending;
  const rows = query.data?.items ?? [];
  const total = query.data?.total ?? 0;
  const visible = rows;
  const hasFilters = !!search || filter !== 'All';
  const selectedRows = rows.filter((e) => selected.includes(e.id));
  useEffect(() => {
    if (query.data && query.data.page !== view.page) {
      setView((current) => ({ ...current, page: query.data!.page }));
      setSelected([]);
    }
  }, [query.data, view.page]);
  useEffect(() => {
    setSelected((current) => current.filter((id) => rows.some((r) => r.id === id)));
  }, [query.data]);
  const canContact = selectedRows.length > 0 && selectedRows.every(contactEligible);
  const canInvite = selectedRows.length > 0 && selectedRows.every(invitationEligible);
  const canExclude = selectedRows.length > 0 && selectedRows.every(exclusionEligible);
  const canReassess =
    selectedRows.length > 0 &&
    selectedRows.every(reassessmentEligible) &&
    campaign.status !== 'Stopped';
  const enabled = !['Paused', 'Stopped'].includes(campaign.status);
  const detail = rows.find((e) => e.id === detailSnapshot?.id) ?? detailSnapshot;
  const changeView = (patch: Partial<CandidatePageOptions>) => {
    setSelected([]);
    setView((current) => ({ ...current, ...patch, page: patch.page ?? 1 }));
  };
  const sort = (field: CandidateSortField) =>
    changeView({
      sortBy: field,
      descending: view.sortBy === field ? !view.descending : field === 'FitScore',
    });
  const sortHeader = (field: CandidateSortField, label: string) => {
    const Icon = view.sortBy !== field ? ArrowUpDown : view.descending ? ArrowDown : ArrowUp;
    return (
      <th
        aria-sort={view.sortBy === field ? (view.descending ? 'descending' : 'ascending') : 'none'}
      >
        <button className="sort-header" onClick={() => sort(field)}>
          {label}
          <Icon size={13} aria-hidden="true" />
        </button>
      </th>
    );
  };
  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  const actions: Record<
    string,
    {
      label: string;
      path: string;
      description: string;
    }
  > = {
    start: {
      label: t('Approve first contact'),
      path: 'outreach/start',
      description: t(
        'Approve first contact for {{v0}} selected candidates. The server handles delivery.',
        { v0: selected.length },
      ),
    },
    exclude: {
      label: t('Exclude from outreach'),
      path: 'outreach/exclude',
      description: t(
        'Selected candidates ({{v0}}) stay in history but cannot receive first contact.',
        { v0: selected.length },
      ),
    },
    approve: {
      label: t('Approve invitation'),
      path: 'interview-invitations/approve',
      description: t('The server can send an interview link to {{v0}} selected candidates.', {
        v0: selected.length,
      }),
    },
    reject: {
      label: t('Reject invitation'),
      path: 'interview-invitations/reject',
      description: t(
        'Invitations are blocked for {{v0}} selected candidates, including in automatic mode.',
        { v0: selected.length },
      ),
    },
  };
  return (
    <div className="panel candidates-panel" aria-busy={query.isFetching}>
      <div className="table-toolbar">
        <div className="search-input">
          <Search size={16} />
          <input
            aria-label={t('Search candidates')}
            placeholder={t('Find a candidate…')}
            value={search}
            onChange={(e) => changeView({ search: e.target.value })}
          />
        </div>
        <select
          aria-label={t('Candidate status')}
          value={filter}
          onChange={(e) => changeView({ filter: e.target.value })}
        >
          <option value="All">{t('All statuses') + ' '}</option>
          <option value="attention">{t('Needs decision') + ' '}</option>
          {Object.entries(statusLabels)
            .filter(([key]) =>
              [
                'Found',
                'Screened',
                'NeedsReview',
                'Interested',
                'AwaitingReply',
                'InterviewBooked',
                'InterviewInvitationSent',
                'Rejected',
                'NotInterested',
              ].includes(key),
            )
            .map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
        </select>
        <span className="table-total">
          {total} {t('candidates')}
        </span>
      </div>
      {selected.length > 0 && (
        <div className="selection-bar">
          <p className="field-hint bulk-help">
            {t(
              !enabled
                ? 'Campaign is paused or stopped. Resume it to run pipeline actions.'
                : 'Select candidates at a compatible stage to enable bulk actions.',
            )}
          </p>
          <strong>
            {t('Selected:') + ' '}
            {selected.length}
          </strong>
          <Button
            variant="info"
            disabled={!canReassess || busy}
            title={t('Only profiles before first contact can be reassessed.')}
            onClick={() => setReassessOpen(true)}
          >
            <Sparkles size={14} />
            {t('Reassess with AI')}
          </Button>
          <Button
            variant="success"
            disabled={!enabled || !canContact || busy}
            onClick={() => setDecision('start')}
          >
            <Check size={14} />
            {t('First contact') + ' '}
          </Button>
          <Button
            variant="danger"
            disabled={!canExclude || busy}
            onClick={() => setDecision('exclude')}
          >
            {t('Exclude') + ' '}
          </Button>
          <Button
            variant="success"
            disabled={campaign.status === 'Stopped' || !canInvite || busy}
            onClick={() => setDecision('approve')}
          >
            {t('Invite') + ' '}
          </Button>
          <Button
            variant="danger"
            disabled={campaign.status === 'Stopped' || !canInvite || busy}
            onClick={() => setDecision('reject')}
          >
            {t('Block invitation') + ' '}
          </Button>
          <button className="text-button" onClick={() => setSelected([])}>
            {t('Clear selection') + ' '}
          </button>
        </div>
      )}
      {reassessment.isPending && (
        <div className="inline-note" role="status">
          <Sparkles size={15} />
          {t('Reassessing {{processed}} of {{total}}', reassessment.progress)}
          <Button variant="ghost" onClick={reassessment.cancel}>
            {t('Stop after current profile')}
          </Button>
        </div>
      )}
      {reassessment.errors.length > 0 && (
        <div className="field-error" role="alert">
          {reassessment.errors.map((error) => (
            <p key={error.name}>
              {error.name}: {t(error.message)}
            </p>
          ))}
        </div>
      )}
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : !total ? (
        <Empty
          title={hasFilters ? t('No matches') : t('No candidates')}
          text={
            hasFilters
              ? t('Try a different name or status.')
              : t('Start a campaign search to find and screen profiles.')
          }
        />
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th className="checkbox-cell">
                    <input
                      type="checkbox"
                      aria-label={t('Select all on this page')}
                      checked={visible.length > 0 && visible.every((e) => selected.includes(e.id))}
                      onChange={(event) =>
                        setSelected((current) =>
                          event.target.checked
                            ? [...new Set([...current, ...visible.map((e) => e.id)])]
                            : current.filter((id) => !visible.some((e) => e.id === id)),
                        )
                      }
                    />
                  </th>
                  {sortHeader('Name', t('Candidate'))}
                  {sortHeader('FitScore', t('Fit score'))}
                  {sortHeader('Status', t('Pipeline stage'))}
                  {sortHeader('FirstContact', t('First contact'))}
                  {sortHeader('LinkedInStatus', t('LinkedIn status'))}
                  <th>{t('Links')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((e) => (
                  <tr key={e.id} className={selected.includes(e.id) ? 'row-selected' : ''}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={t('Select {{v0}}', { v0: e.name })}
                        checked={selected.includes(e.id)}
                        onChange={() => toggle(e.id)}
                      />
                    </td>
                    <td>
                      <button className="person-button" onClick={() => setDetail(e)}>
                        <Avatar name={e.name} />
                        <span>
                          <strong>{e.name}</strong>
                          <small>{campaign.jobTitle}</small>
                        </span>
                      </button>
                    </td>
                    <td>
                      {e.fitScore === null ? (
                        <span className="muted">{t('Awaiting assessment') + ' '}</span>
                      ) : (
                        <div className="fit-score">
                          <Sparkles size={12} />
                          <strong>{Math.round(e.fitScore * 100)}%</strong>
                          <span className="score-track">
                            <i style={{ width: `${e.fitScore * 100}%` }} />
                          </span>
                        </div>
                      )}
                    </td>
                    <td>
                      <Badge
                        status={e.status}
                        title={e.status === 'Rejected' ? (e.assessment ?? undefined) : undefined}
                      />
                      {operations.some(
                        (op) => op.enrollmentId === e.id && op.operation === 'Screening',
                      ) && (
                        <small className="screening-live">{t('AI assessment in progress')}</small>
                      )}
                    </td>
                    <td>
                      <div className="first-contact-actions">
                        <Badge status={e.hasSentInitialMessage ? 'Started' : e.approvalStatus} />
                        {!campaign.autoApproveCandidates &&
                          contactEligible(e) &&
                          (!e.outreachStartedAt || e.approvalStatus !== 'Approved') && (
                            <Button
                              className="approve-contact"
                              variant="success"
                              disabled={!enabled || busy}
                              aria-label={t('Approve first contact for {{name}}', { name: e.name })}
                              title={t('Approve first contact')}
                              onClick={() =>
                                command.mutate({
                                  path: `/api/campaigns/${campaign.id}/outreach/start`,
                                  body: { enrollmentIds: [e.id] },
                                })
                              }
                            >
                              <UserPlus size={16} />
                              {t('Approve')}
                            </Button>
                          )}
                      </div>
                    </td>
                    <td>
                      <LinkedInStatusCell enrollment={e} />
                    </td>
                    <td>
                      <LinkedInLinks enrollment={e} />
                    </td>
                    <td>
                      <button
                        className="icon-button"
                        aria-label={t('Open {{v0}}', { v0: e.name })}
                        onClick={() => setDetail(e)}
                      >
                        <ArrowRight size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-footer">
            <span>
              {t('Showing {{from}}–{{to}} of {{total}}', {
                from: (page - 1) * view.pageSize + 1,
                to: Math.min(page * view.pageSize, total),
                total,
              })}
            </span>
            <div>
              <Button
                variant="ghost"
                aria-label={t('Previous page')}
                disabled={page <= 1}
                onClick={() => changeView({ page: page - 1 })}
              >
                <ChevronLeft size={16} />
              </Button>
              <span>{page}</span>
              <Button
                variant="ghost"
                aria-label={t('Next page')}
                disabled={page * view.pageSize >= total}
                onClick={() => changeView({ page: page + 1 })}
              >
                <ChevronRight size={16} />
              </Button>
            </div>
          </div>
        </>
      )}
      {detail && (
        <CandidateDetail enrollment={detail} campaign={campaign} onClose={() => setDetail(null)} />
      )}
      {reassessOpen && (
        <Modal
          title={t('Reassess with AI')}
          subtitle={t(
            'Reassess {{count}} selected profiles using the current campaign requirements and AI instructions. Previous scores and explanations will be replaced.',
            { count: selectedRows.length },
          )}
          onClose={() => setReassessOpen(false)}
        >
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setReassessOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button
              disabled={!canReassess || busy}
              onClick={() => {
                const rows = [...selectedRows];
                setReassessOpen(false);
                reassessment.mutate(rows);
              }}
            >
              {t('Reassess with AI')}
            </Button>
          </div>
        </Modal>
      )}
      {decision && (
        <Modal
          title={actions[decision].label}
          subtitle={actions[decision].description}
          onClose={() => setDecision(null)}
        >
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setDecision(null)}>
              {t('Cancel') + ' '}
            </Button>
            <Button
              disabled={busy}
              onClick={() =>
                command.mutate(
                  {
                    path: `/api/campaigns/${campaign.id}/${actions[decision].path}`,
                    body: { enrollmentIds: selected },
                  },
                  {
                    onSuccess: () => {
                      setDecision(null);
                      setSelected([]);
                    },
                  },
                )
              }
            >
              {command.isPending ? t('Saving…') : t('Confirm')}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
