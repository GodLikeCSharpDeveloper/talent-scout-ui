import { t, currentLocale } from '../../i18n';
import { useState } from 'react';
import { CalendarDays, Clock3, Video } from 'lucide-react';
import { useCampaigns, useEnrollments, useInterviews } from '../../api/hooks';
import { Avatar, Empty, ErrorState, Loading, PageHeading } from '../../components/ui';
import { CampaignPicker } from '../candidates/Candidates';
import { formatDate } from '../../domain/pipeline';
export function InterviewsPage() {
  const campaigns = useCampaigns();
  const [selectedId, setSelectedId] = useState('');
  const id = selectedId || campaigns.data?.[0]?.id || '';
  const query = useInterviews(id || undefined);
  const enrollments = useEnrollments(id);
  const sorted = [...(query.data ?? [])].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return (
    <>
      <PageHeading title={t('Interviews')} />
      <div className="section-toolbar">
        <div className="section-title">
          <CalendarDays size={19} />
          <h2>{t('Booked meetings') + ' '}</h2>
          <span className="count">{sorted.filter((i) => !i.cancelledAt).length}</span>
        </div>
        <CampaignPicker value={id} onChange={setSelectedId} />
      </div>
      {campaigns.error ? (
        <ErrorState error={campaigns.error} />
      ) : query.isPending || (enrollments.isPending && !!id) ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : !sorted.length ? (
        <div className="panel">
          <Empty
            title={t('No interviews')}
            text={t('Bookings appear here after they are recorded on the server.')}
          />
        </div>
      ) : (
        <div className="interview-list">
          {sorted.map((i) => {
            const e = enrollments.data?.find((e) => e.id === i.enrollmentId);
            return (
              <article className="panel interview-card" key={i.id}>
                <div className="interview-date">
                  <strong>{new Date(i.startsAt).getDate()}</strong>
                  <span>
                    {new Intl.DateTimeFormat(currentLocale(), { month: 'short' }).format(
                      new Date(i.startsAt),
                    )}
                  </span>
                </div>
                <Avatar name={e?.name ?? t('Candidate')} />
                <div>
                  <h3>{e?.name ?? t('Candidate')}</h3>
                  <p>{campaigns.data?.find((c) => c.id === id)?.jobTitle ?? i.enrollmentId}</p>
                </div>
                <div className="interview-time">
                  <span>
                    <Clock3 size={15} />
                    {formatDate(i.startsAt, true)}
                  </span>
                  <span>
                    <Video size={15} />
                    {i.provider} ·{' '}
                    {Math.round((Date.parse(i.endsAt) - Date.parse(i.startsAt)) / 60000)}
                    {t('min.') + ' '}
                  </span>
                </div>
                <span
                  className={`badge ${i.cancelledAt || Date.parse(i.endsAt) < Date.now() ? '' : 'status-Active'}`}
                >
                  {i.cancelledAt
                    ? t('Cancelled')
                    : Date.parse(i.endsAt) < Date.now()
                      ? t('Time passed')
                      : t('Scheduled')}
                </span>
              </article>
            );
          })}
        </div>
      )}
      <p className="page-footnote">
        {t("Times use your browser's time zone:") + ' '}{' '}
        {Intl.DateTimeFormat().resolvedOptions().timeZone}.
      </p>
    </>
  );
}
