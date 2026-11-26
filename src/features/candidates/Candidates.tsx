import { t } from '../../i18n';
import { useSearchParams } from 'react-router-dom';
import { UsersRound } from 'lucide-react';
import { useCampaigns } from '../../api/hooks';
import { Empty, ErrorState, Loading, PageHeading } from '../../components/ui';
import { CandidateTable } from './CandidateTable';
export function CampaignPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const campaigns = useCampaigns();
  return (
    <select aria-label={t('Campaign')} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t('Select a campaign') + ' '}</option>
      {campaigns.data?.map((c) => (
        <option value={c.id} key={c.id}>
          {c.jobTitle} · {c.name}
        </option>
      ))}
    </select>
  );
}
export function CandidatesPage() {
  const campaigns = useCampaigns();
  const [params, setParams] = useSearchParams();
  const id = params.get('campaign') ?? campaigns.data?.[0]?.id ?? '';
  const campaign = campaigns.data?.find((c) => c.id === id);
  return (
    <>
      <PageHeading title={t('Candidates')} />
      <div className="section-toolbar">
        <div className="section-title">
          <UsersRound size={18} />
          <h2>{t('Campaign participants') + ' '}</h2>
        </div>
        <CampaignPicker value={id} onChange={(id) => setParams({ campaign: id })} />
      </div>
      {campaign ? (
        <CandidateTable key={id} campaign={campaign} />
      ) : campaigns.isPending ? (
        <Loading />
      ) : campaigns.error ? (
        <ErrorState error={campaigns.error} />
      ) : (
        <Empty
          title={t('Select a campaign')}
          text={t('Candidates and their stages belong to a specific campaign.')}
        />
      )}
    </>
  );
}
