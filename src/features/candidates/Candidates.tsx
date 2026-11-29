import { Select } from '../../components/Select';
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
    <Select
      aria-label={t('Campaign')}
      value={value}
      onValueChange={onChange}
      placeholder={t('Select a campaign')}
      disabled={!campaigns.data?.length}
      options={(campaigns.data ?? []).map(campaign => ({
        value: campaign.id,
        label: `${campaign.jobTitle} · ${campaign.name}`,
      }))}
    />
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
