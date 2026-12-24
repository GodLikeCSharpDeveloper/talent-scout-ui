import { t } from '../../i18n';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  MapPin,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Square,
  UsersRound,
} from 'lucide-react';
import { useBatches, useCampaign, useCampaigns, useCommand, useEvents } from '../../api/hooks';
import {
  Button,
  Empty,
  ErrorState,
  Loading,
  Modal,
  PageHeading,
  Toggle,
} from '../../components/ui';
import { formatDate, searchStopLabel } from '../../domain/pipeline';
import type { Campaign, SearchResult } from '../../domain/types';
import { DialogueSettings, MAX_DIALOGUE_REPLIES } from './DialogueSettings';
import { CreateCampaignModal } from './CreateCampaign';
import { CampaignStatus } from './CampaignStatus';
import { CandidateTable } from '../candidates/CandidateTable';
import { candidatePageDefaults, useCandidatePage } from '../../api/candidatePage';
import { useRealtime } from '../../realtime/Realtime';
import { searchCompletedMessage } from '../../realtime/notifications';
export function CampaignCard({ campaign }: { campaign: Campaign }) {
  return (
    <Link to={`/campaigns/${campaign.id}`} className="campaign-card">
      <div className="campaign-card-top">
        <span className={`role-icon role-${campaign.jobTitle.length % 3}`}>
          <BriefcaseBusiness size={21} />
        </span>
        <CampaignStatus status={campaign.status} />
      </div>
      <span className="card-kicker">{campaign.jobTitle}</span>
      <h3>{campaign.name}</h3>
      <p>
        <MapPin size={13} />
        {campaign.location}
      </p>
      <div className="campaign-card-bottom">
        <span>
          <Sparkles size={14} />
          {campaign.autoApproveCandidates ? t('AI outreach enabled') : t('Manual approval')}
        </span>
        <ArrowUpRight size={18} />
      </div>
    </Link>
  );
}
export function CampaignsPage() {
  const query = useCampaigns();
  const [create, setCreate] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const campaigns = (query.data ?? []).filter(
    (c) =>
      (filter === 'All' || c.status === filter) &&
      `${c.name} ${c.jobTitle}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        title={t('Campaigns')}
        action={
          <Button onClick={() => setCreate(true)}>
            <Plus size={17} />
            {t('New campaign') + ' '}
          </Button>
        }
      />
      <div className="section-toolbar">
        <div className="tabs">
          {[
            ['All', t('All campaigns')],
            ['Active', t('Active campaigns filter')],
            ['Paused', t('Paused')],
            ['Draft', t('Drafts')],
            ['Stopped', t('Stopped campaigns')],
          ].map(([value, label]) => (
            <button
              key={value}
              className={filter === value ? 'selected' : ''}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="search-input">
          <Search size={16} />
          <input
            aria-label={t('Search campaigns')}
            placeholder={t('Find a campaign…')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : campaigns.length ? (
        <div className="campaign-grid">
          {campaigns.map((c) => (
            <CampaignCard key={c.id} campaign={c} />
          ))}
        </div>
      ) : (
        <Empty
          title={t('No campaigns')}
          text={t('Create a campaign or change your filters.')}
          action={
            <Button onClick={() => setCreate(true)}>
              <Plus size={16} />
              {t('Create campaign') + ' '}
            </Button>
          }
        />
      )}{' '}
      {create && <CreateCampaignModal onClose={() => setCreate(false)} />}
    </>
  );
}
export function CampaignPage() {
  const { id } = useParams();
  const query = useCampaign(id);
  const rows = useCandidatePage(id, { ...candidatePageDefaults, pageSize: 1 });
  const events = useEvents(id);
  const batches = useBatches(id);
  const command = useCommand();
  const search = useCommand<SearchResult>((result) =>
    searchCompletedMessage(
      result.addedCount,
      query.data?.autoApproveCandidates ?? false,
      query.data?.name ?? t('Campaign'),
    ),
  );
  const [tab, setTab] = useState('candidates');
  const [editCampaign, setEditCampaign] = useState(false);
  const { operations } = useRealtime();
  const [edit, setEdit] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [limit, setLimit] = useState(25);
  if (query.isPending) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  if (!query.data) return null;
  const c = query.data;
  const stopped = c.status === 'Stopped';
  return (
    <>
      <Link to="/campaigns" className="back-link">
        <ArrowLeft size={15} />
        {t('All campaigns') + ' '}
      </Link>
      <PageHeading
        eyebrow={c.jobTitle.toUpperCase()}
        title={c.name}
        description={t('{{v0}} · Recruiter: {{v1}}', { v0: c.location, v1: c.recruiter })}
        action={
          <div className="heading-actions">
            <CampaignStatus status={c.status} />
            {!stopped && (
              <Button
                variant={c.status === 'Active' ? 'warning' : 'success'}
                disabled={command.isPending}
                onClick={() =>
                  c.status === 'Active'
                    ? command.mutate(
                        {
                          path: `/api/campaigns/${id}/status`,
                          method: 'PUT',
                          body: { status: 'Paused' },
                        },
                        { onSuccess: () => setEditCampaign(true) },
                      )
                    : setEditCampaign(true)
                }
              >
                {t(c.status === 'Active' ? 'Pause and edit' : 'Edit campaign')}
              </Button>
            )}
            <Button variant="secondary" onClick={() => setEdit(true)}>
              <Settings2 size={16} />
              {t('AI settings') + ' '}
            </Button>
            {!stopped && (
              <Button
                variant="secondary"
                disabled={command.isPending}
                onClick={() =>
                  command.mutate({
                    path: `/api/campaigns/${id}/status`,
                    method: 'PUT',
                    body: { status: c.status === 'Active' ? 'Paused' : 'Active' },
                  })
                }
              >
                {c.status === 'Active' ? <Pause size={15} /> : <Play size={15} />}{' '}
                {c.status === 'Active' ? t('Pause') : t('Activate')}
              </Button>
            )}
          </div>
        }
      />
      <div className="campaign-summary">
        <div>
          <Sparkles size={19} />
          <strong>
            {c.autoApproveCandidates
              ? t('First contact is automatic')
              : t('First contact requires approval')}
          </strong>
        </div>
        <div>
          <UsersRound size={18} />
          {t('Fit threshold:') + ' '}
          <strong>{Math.round(c.minimumFitScore * 100)}%</strong>
        </div>
        <div>
          <BriefcaseBusiness size={17} />
          {t('Created') + ' '}
          {formatDate(c.createdAt)}
        </div>
        {!stopped && (
          <button className="text-button muted" onClick={() => setConfirmStop(true)}>
            <Square size={12} />
            {t('Stop') + ' '}
          </button>
        )}
      </div>
      <div className="section-toolbar">
        <div className="tabs">
          {[
            ['candidates', t('Candidates')],
            ['activity', t('Activity')],
            ['search', t('Search history')],
            ['brief', t('Job details')],
          ].map(([value, label]) => (
            <button
              key={value}
              className={tab === value ? 'selected' : ''}
              onClick={() => setTab(value)}
            >
              {label}
              {value === 'candidates' && <span className="count">{rows.data?.total ?? '—'}</span>}
            </button>
          ))}
        </div>
        {!stopped && (
          <Button disabled={search.isPending} onClick={() => setSearchOpen(true)}>
            <Search size={16} />
            {search.isPending ? t('Searching for candidates…') : t('Find candidates')}
          </Button>
        )}
      </div>
      {search.data && (
        <div className="inline-note">
          <Search size={16} />
          {t(
            'Added: {{added}} · scanned: {{scanned}} · skipped: {{skipped}}. Stop reason: {{reason}}.',
            {
              added: search.data.addedCount,
              scanned: search.data.scannedCount,
              skipped: search.data.skippedCount,
              reason: t(searchStopLabel(search.data.stopReason)),
            },
          )}
        </div>
      )}
      {tab === 'candidates' && <CandidateTable key={c.id} campaign={c} />}
      {tab === 'activity' && (
        <div className="panel">
          <Activity query={events} />
        </div>
      )}
      {tab === 'search' && (
        <div className="panel">
          {batches.isPending ? (
            <Loading />
          ) : batches.error ? (
            <ErrorState error={batches.error} />
          ) : !batches.data?.length ? (
            <Empty
              title={t('Search has not been started')}
              text={t('Start a search to add candidates.')}
            />
          ) : (
            batches.data.map((b) => (
              <div className="batch-row" key={b.id}>
                <ArrowDownToLine size={20} />
                <div>
                  <strong>
                    {t('Added') + ' '}
                    {b.addedCount}
                    {t('· scanned') + ' '}
                    {b.scannedCount}
                  </strong>
                  <p>
                    {t(b.status)} ·{' '}
                    {b.stopReason ? t(searchStopLabel(b.stopReason)) : t('In progress')}
                  </p>
                </div>
                <span>{formatDate(b.createdAt, true)}</span>
                {b.nextCursor && !stopped && (
                  <Button
                    variant="secondary"
                    disabled={search.isPending}
                    onClick={() =>
                      search.mutate({
                        path: `/api/campaigns/${id}/search`,
                        body: { limit, cursor: b.nextCursor },
                      })
                    }
                  >
                    {t('Continue') + ' '}
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      )}
      {tab === 'brief' && (
        <div className="panel prose">
          <h3>{t('Job details') + ' '}</h3>
          <p>{c.description}</p>
          <h3>{t('Requirements') + ' '}</h3>
          <p>{c.requirements}</p>
          <h3>{t('Search query') + ' '}</h3>
          <p>{c.searchQuery}</p>
          <h3>{t('Interview link') + ' '}</h3>
          <p>{c.interviewUrl || t('Using the connected Calendly booking page')}</p>
        </div>
      )}
      {editCampaign && <CreateCampaignModal campaign={c} onClose={() => setEditCampaign(false)} />}
      {operations
        .filter((op) => op.campaignId === id)
        .map((op) => (
          <div className="inline-note" role="status" key={op.operation + (op.enrollmentId ?? '')}>
            <span className="live-dot" />
            {t(
              op.operation === 'Search'
                ? 'Candidate search in progress'
                : 'AI assessment in progress',
            )}
            {op.operation === 'Search' && (
              <>
                {' '}
                · {t('Added')}: {op.added ?? 0} · {t('Scanned')}: {op.scanned ?? 0}
              </>
            )}
          </div>
        ))}
      {edit && <AiSettings campaign={c} onClose={() => setEdit(false)} />}
      {confirmStop && (
        <Modal
          title={t('Stop campaign?')}
          subtitle={t('A stopped campaign cannot be restarted. Use pause for a temporary stop.')}
          onClose={() => setConfirmStop(false)}
        >
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setConfirmStop(false)}>
              {t('Cancel') + ' '}
            </Button>
            <Button
              variant="danger"
              disabled={command.isPending}
              onClick={() =>
                command.mutate(
                  {
                    path: `/api/campaigns/${id}/status`,
                    method: 'PUT',
                    body: { status: 'Stopped' },
                  },
                  { onSuccess: () => setConfirmStop(false) },
                )
              }
            >
              {t('Stop campaign') + ' '}
            </Button>
          </div>
        </Modal>
      )}
      {searchOpen && (
        <Modal
          title={t('Find candidates')}
          subtitle={t(
            "The server searches using this campaign's query and skips existing profiles.",
          )}
          onClose={() => setSearchOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              search.mutate(
                { path: `/api/campaigns/${id}/search`, body: { limit } },
                { onSuccess: () => setSearchOpen(false) },
              );
              setSearchOpen(false);
            }}
          >
            <label>
              {t('Number of new candidates') + ' '}
              <input
                type="number"
                min={1}
                max={100}
                required
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
              />
            </label>
            <div className="modal-actions">
              <Button type="submit" disabled={search.isPending}>
                <Search size={16} />
                {search.isPending ? t('Searching…') : t('Start search')}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Activity({ query }: { query: ReturnType<typeof useEvents> }) {
  return query.isPending ? (
    <Loading />
  ) : query.error ? (
    <ErrorState error={query.error} retry={() => void query.refetch()} />
  ) : !query.data?.length ? (
    <Empty
      title={t('No activity yet')}
      text={t('Search, screening and conversation events appear here.')}
    />
  ) : (
    <div className="activity-list">
      {query.data.map((e, i) => (
        <div className="activity-item" key={e.id}>
          <span className={`activity-dot dot-${i % 3}`}>
            <Sparkles size={13} />
          </span>
          <div>
            <strong>
              {(
                {
                  ProfileScreened: t('Profile screened'),
                  ProfileAssessed: t('Profile screened'),
                  CandidateSearchCompleted: t('Search completed'),
                  ReplyAnalyzed: t('Reply analyzed'),
                  DialogueHandedOver: t('Conversation passed to you'),
                  InterviewBooked: t('Interview booked'),
                  InterviewRescheduled: t('Interview rescheduled'),
                  InterviewCancelled: t('Interview cancelled'),
                  SearchCompleted: t('Search completed'),
                  RecruiterDecision: t('Recruiter decision'),
                  LinkedInConnectionRequestSent: t('Connection request sent'),
                  LinkedInConnectionRequestUnknown: t('Connection request outcome unknown'),
                  LinkedInConnectionAccepted: t('Connection accepted'),
                  ConnectionNoteReplyReceived: t('Reply to connection note received'),
                } as Record<string, string>
              )[e.action] ?? e.action}
            </strong>
            <p>{e.details}</p>
            <time>{formatDate(e.occurredAt, true)}</time>
          </div>
        </div>
      ))}
    </div>
  );
}
function AiSettings({ campaign: c, onClose }: { campaign: Campaign; onClose: () => void }) {
  const ai = useCommand(t('AI instructions saved'));
  const approvals = useCommand(t('Automation rules saved'));
  const [prompt, setPrompt] = useState(c.systemPrompt);
  const [first, setFirst] = useState(c.autoApproveCandidates);
  const [second, setSecond] = useState(c.autoApproveInterviewInvitations);
  const [dialogue, setDialogue] = useState(c.aiDialogueEnabled);
  const [replyLimit, setReplyLimit] = useState(c.aiDialogueReplyLimit);
  useEffect(() => {
    setFirst(c.autoApproveCandidates);
    setSecond(c.autoApproveInterviewInvitations);
    setDialogue(c.aiDialogueEnabled);
    setReplyLimit(c.aiDialogueReplyLimit);
  }, [
    c.autoApproveCandidates,
    c.autoApproveInterviewInvitations,
    c.aiDialogueEnabled,
    c.aiDialogueReplyLimit,
  ]);
  const disabled = c.status === 'Stopped';
  return (
    <Modal
      title={t('AI settings')}
      subtitle={t('Changes apply to future actions. Existing messages are unchanged.')}
      onClose={onClose}
      wide
    >
      <div className="form-stack">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ai.mutate({
              path: `/api/campaigns/${c.id}/ai-settings`,
              method: 'PUT',
              body: { systemPrompt: prompt },
            });
          }}
        >
          <label>
            {t('Instructions for AI') + ' '}
            <textarea
              rows={7}
              maxLength={20000}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={disabled}
            />
          </label>
          <div className="modal-actions">
            <Button disabled={disabled || ai.isPending} type="submit">
              {t('Save instructions') + ' '}
            </Button>
          </div>
        </form>
        <div className="form-section-title">
          <Sparkles size={17} />
          {t('Automation') + ' '}
        </div>
        <Toggle
          checked={first}
          onChange={setFirst}
          disabled={disabled}
          title={t('Automatic first contact')}
          description={t('Allows first messages to suitable candidates.')}
        />
        <Toggle
          checked={second}
          onChange={setSecond}
          disabled={disabled}
          title={t('Automatic invitations')}
          description={t('Allows interview links to interested candidates.')}
        />
        <DialogueSettings
          enabled={dialogue}
          onEnabledChange={setDialogue}
          replyLimit={replyLimit}
          onReplyLimitChange={setReplyLimit}
          disabled={disabled}
        />
        <div className="inline-note">
          {t(
            'Enable Pipeline__WorkerEnabled on the server for background processing. Approval settings do not start the worker.',
          ) + ' '}
        </div>
        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>
            {t('Close') + ' '}
          </Button>
          <Button
            disabled={
              disabled || approvals.isPending || replyLimit < 1 || replyLimit > MAX_DIALOGUE_REPLIES
            }
            onClick={() =>
              approvals.mutate({
                path: `/api/campaigns/${c.id}/approval-settings`,
                method: 'PUT',
                body: {
                  autoApproveCandidates: first,
                  autoApproveInterviewInvitations: second,
                  aiDialogueEnabled: dialogue,
                  aiDialogueReplyLimit: replyLimit,
                },
              })
            }
          >
            {t('Save rules') + ' '}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
