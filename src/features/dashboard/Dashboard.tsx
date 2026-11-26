import { t } from '../../i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronRight,
  Plus,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import { useCampaigns, useEnrollments, useEvents } from '../../api/hooks';
import { Avatar, Button, Empty, ErrorState, Loading, PageHeading } from '../../components/ui';
import { needsAttention, stages } from '../../domain/pipeline';
import { CreateCampaignModal } from '../campaigns/CreateCampaign';
import { Activity, CampaignCard } from '../campaigns/Campaigns';
export function Dashboard() {
  const campaigns = useCampaigns();
  const [selectedId, setSelectedId] = useState('');
  const id =
    selectedId || campaigns.data?.find((c) => c.status === 'Active')?.id || campaigns.data?.[0]?.id;
  const enrollment = useEnrollments(id);
  const events = useEvents(id);
  const [create, setCreate] = useState(false);
  const rows = enrollment.data ?? [];
  const active = campaigns.data?.filter((c) => c.status === 'Active').length ?? 0;
  const attention = rows.filter((e) =>
    needsAttention(
      e,
      campaigns.data?.find((c) => c.id === id),
    ),
  );
  const replies = rows.filter((e) =>
    [
      'Interested',
      'NotInterested',
      'NeedsReview',
      'InterviewInvitationSent',
      'InterviewBooked',
    ].includes(e.status),
  ).length;
  const campaign = campaigns.data?.find((c) => c.id === id);
  if (campaigns.error)
    return <ErrorState error={campaigns.error} retry={() => void campaigns.refetch()} />;
  return (
    <>
      <PageHeading
        title={t('Overview')}
        action={
          <Button onClick={() => setCreate(true)}>
            <Plus size={17} />
            {t('New campaign') + ' '}
          </Button>
        }
      />

      <div className="overview-scope">
        <span>{t('Campaign metrics') + ' '}</span>
        <select
          aria-label={t('Campaign for overview')}
          value={id ?? ''}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          {!campaigns.data?.length && <option value="">{t('No campaigns') + ' '}</option>}
          {campaigns.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.jobTitle}
            </option>
          ))}
        </select>
      </div>
      <section className="stats-grid">
        {[
          {
            label: t('Active campaigns'),
            value: active,
            icon: BriefcaseBusiness,
            hint: t('Across workspace'),
            color: 'green',
          },
          {
            label: t('Candidates in pipeline'),
            value: rows.length,
            icon: UsersRound,
            hint: campaign?.jobTitle ?? t('Select a campaign'),
            color: 'blue',
          },
          {
            label: t('Replies received'),
            value: replies,
            icon: Sparkles,
            hint: t('Based on current pipeline stages'),
            color: 'purple',
          },
          {
            label: t('Interviews booked'),
            value: rows.filter((e) => e.status === 'InterviewBooked').length,
            icon: CalendarDays,
            hint: t('Booked meetings'),
            color: 'gold',
          },
        ].map(({ label, value, icon: Icon, hint, color }) => (
          <div className="stat-card" key={label}>
            <div className="stat-top">
              <span>{label}</span>
              <span className={`stat-icon ${color}`}>
                <Icon size={17} />
              </span>
            </div>
            <strong className="stat-value">
              {campaigns.isPending || (id && enrollment.isPending) ? '—' : value}
            </strong>
            <span className="stat-hint">{hint}</span>
          </div>
        ))}
      </section>
      {enrollment.error && (
        <ErrorState error={enrollment.error} retry={() => void enrollment.refetch()} />
      )}
      <div className="dashboard-columns">
        <section className="panel pipeline-panel">
          <div className="panel-heading">
            <div>
              <h2>{t('Candidate pipeline') + ' '}</h2>
              <p>{t('Current stages in the selected campaign') + ' '}</p>
            </div>
            <span className="small-tag">{t('PIPELINE') + ' '}</span>
          </div>
          <div className="pipeline-chart">
            {stages.map((stage, i) => {
              const value = rows.filter((e) => stage.statuses.includes(e.status)).length;
              const max = Math.max(
                1,
                ...stages.map((s) => rows.filter((e) => s.statuses.includes(e.status)).length),
              );
              return (
                <div className="pipeline-stage" key={t(stage.label)}>
                  <div className="pipeline-count">{value}</div>
                  <div className="pipeline-bar-area">
                    <div
                      style={{
                        height: `${22 + (value / max) * 72}%`,
                        background: `var(--chart-${i + 1})`,
                      }}
                    >
                      <span>{String(i + 1).padStart(2, '0')}</span>
                    </div>
                  </div>
                  <span className="pipeline-label">{t(stage.label)}</span>
                </div>
              );
            })}
          </div>
          <div className="panel-bottom">
            <span>
              <span className="live-dot" />
              {t('Updates every 30 seconds') + ' '}
            </span>
            <Link to={id ? `/campaigns/${id}` : '/campaigns'}>
              {t('Open pipeline') + ' '}
              <ArrowRight size={14} />
            </Link>
          </div>
        </section>
        <section className="panel attention-panel">
          <div className="panel-heading">
            <div>
              <h2>
                {t('Needs your decision') + ' '}
                <span className="attention-count">{attention.length}</span>
              </h2>
            </div>
          </div>
          {enrollment.isPending && id ? (
            <Loading />
          ) : attention.length ? (
            <div className="attention-list">
              {attention.slice(0, 3).map((e) => (
                <Link key={e.id} to={`/candidates?campaign=${id}`} className="attention-row">
                  <Avatar name={e.name} />
                  <div>
                    <strong>{e.name}</strong>
                    <span>
                      {e.status === 'NeedsReview'
                        ? t('Clarify candidate interest')
                        : e.status === 'Interested'
                          ? t('Approve invitation')
                          : t('Approve first contact')}
                    </span>
                  </div>
                  <ChevronRight size={15} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="all-clear">
              <span>
                <Check size={24} />
              </span>
              <h3>{t('No pending decisions') + ' '}</h3>
              <p>
                {t('Decisions that need your input') + ' '}
                <br />
                {t('will appear here.') + ' '}
              </p>
            </div>
          )}
          <div className="panel-bottom">
            <span>{t('Pending approval') + ' '}</span>
            <Link to={`/candidates${id ? `?campaign=${id}` : ''}`}>
              <ArrowUpRight size={17} />
            </Link>
          </div>
        </section>
      </div>
      <section className="dashboard-section">
        <div className="section-toolbar">
          <div className="section-title">
            <h2>{t('Your campaigns') + ' '}</h2>
            <span className="count">{campaigns.data?.length ?? 0}</span>
          </div>
          <Link className="text-link" to="/campaigns">
            {t('All campaigns') + ' '}
            <ArrowRight size={15} />
          </Link>
        </div>
        {campaigns.isPending ? (
          <Loading />
        ) : campaigns.data?.length ? (
          <div className="campaign-grid compact">
            {campaigns.data.slice(0, 3).map((c) => (
              <CampaignCard key={c.id} campaign={c} />
            ))}
          </div>
        ) : (
          <Empty
            title={t('No campaigns')}
            text={t('Create your first campaign.')}
            action={<Button onClick={() => setCreate(true)}>{t('Create campaign') + ' '}</Button>}
          />
        )}
      </section>
      <section className="panel recent-activity">
        <div className="panel-heading">
          <div>
            <h2>{t('Recent activity') + ' '}</h2>
            <p>{campaign?.jobTitle ?? t('Selected campaign activity')}</p>
          </div>
          {id && (
            <Link className="text-link" to={`/campaigns/${id}`}>
              {t('Open campaign') + ' '}
              <ArrowUpRight size={15} />
            </Link>
          )}
        </div>
        {id ? (
          <Activity query={events} />
        ) : (
          <Empty
            title={t('No activity')}
            text={t('Activity will appear after creating a campaign.')}
          />
        )}
      </section>
      {create && <CreateCampaignModal onClose={() => setCreate(false)} />}
    </>
  );
}
