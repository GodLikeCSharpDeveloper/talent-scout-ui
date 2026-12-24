import { t } from '../../i18n';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCommand, useConnections } from '../../api/hooks';
import { Button, Modal, Toggle } from '../../components/ui';
import type { Campaign } from '../../domain/types';
import { DialogueSettings } from './DialogueSettings';
import { LocationPicker } from './LocationPicker';
import { Select } from '../../components/Select';
const OWN_LINK = 'own-link';
export function CreateCampaignModal({
  onClose,
  campaign,
}: {
  onClose: () => void;
  campaign?: Campaign;
}) {
  const command = useCommand<Campaign>(campaign ? t('Campaign saved') : t('Campaign created'));
  const navigate = useNavigate();
  const connections = useConnections();
  const [linkedInConnectionId, setLinkedInConnectionId] = useState(
    campaign?.linkedInConnectionId ?? '',
  );
  const [booking, setBooking] = useState(
    campaign?.interviewUrl ? OWN_LINK : (campaign?.calendlyConnectionId ?? ''),
  );
  const ownLink = booking === OWN_LINK;
  useEffect(() => {
    if (!connections.data) return;
    const connected = (provider: 'LinkedIn' | 'Calendly') =>
      connections.data.connections.filter(
        (c) => c.provider === provider && c.status === 'Connected',
      );
    const senders = connected('LinkedIn');
    const calendars = connected('Calendly');
    if (senders.length === 1) setLinkedInConnectionId((current) => current || senders[0].id);
    if (calendars.length < 2) setBooking((current) => current || (calendars[0]?.id ?? OWN_LINK));
  }, [connections.data]);
  const [autoCandidates, setAutoCandidates] = useState(campaign?.autoApproveCandidates ?? false);
  const [autoInvitations, setAutoInvitations] = useState(
    campaign?.autoApproveInterviewInvitations ?? false,
  );
  const [dialogue, setDialogue] = useState(campaign?.aiDialogueEnabled ?? false);
  const [replyLimit, setReplyLimit] = useState(campaign?.aiDialogueReplyLimit ?? 10);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    command.mutate(
      {
        path: campaign ? `/api/campaigns/${campaign.id}` : '/api/campaigns',
        method: campaign ? 'PUT' : 'POST',
        body: {
          ...data,
          locationId: data.locationId || null,
          linkedInConnectionId: data.linkedInConnectionId || null,
          calendlyConnectionId: ownLink ? null : booking || null,
          interviewUrl: ownLink ? data.interviewUrl : '',
          minimumFitScore: Number(data.minimumFitScore) / 100,
          autoApproveCandidates: autoCandidates,
          autoApproveInterviewInvitations: autoInvitations,
          aiDialogueEnabled: dialogue,
          aiDialogueReplyLimit: replyLimit,
        },
      },
      {
        onSuccess: (c) => {
          onClose();
          navigate(`/campaigns/${c.id}`);
        },
      },
    );
  }
  return (
    <Modal
      title={t(campaign ? 'Edit campaign' : 'New campaign')}
      subtitle={t('Job, search and automation settings.')}
      onClose={onClose}
      wide
    >
      <form onSubmit={submit} className="form-stack">
        <div className="form-grid">
          {(['LinkedIn', 'Calendly'] as const).map((provider) => (
            <label key={provider}>
              {t(provider === 'LinkedIn' ? 'LinkedIn account' : 'Interview booking')}
              <Select
                name={provider === 'LinkedIn' ? 'linkedInConnectionId' : 'calendlyConnectionId'}
                aria-label={t(provider === 'LinkedIn' ? 'LinkedIn account' : 'Interview booking')}
                value={provider === 'LinkedIn' ? linkedInConnectionId : booking}
                onValueChange={provider === 'LinkedIn' ? setLinkedInConnectionId : setBooking}
                placeholder={t('Select account')}
                options={[
                  ...(connections.data?.connections ?? [])
                    .filter((connection) => connection.provider === provider)
                    .map((connection) => {
                      const name =
                        provider === 'Calendly' ? `Calendly: ${connection.name}` : connection.name;
                      return {
                        value: connection.id,
                        label:
                          connection.status === 'Connected'
                            ? name
                            : `${name} (${t(connection.status)})`,
                        disabled: connection.status !== 'Connected',
                      };
                    }),
                  ...(provider === 'Calendly'
                    ? [{ value: OWN_LINK, label: t('My own link') }]
                    : []),
                ]}
              />
            </label>
          ))}
          {ownLink && (
            <label className="span-2">
              {t('Interview booking link') + ' '}
              <input
                name="interviewUrl"
                defaultValue={campaign?.interviewUrl}
                type="url"
                pattern="https://.*"
                maxLength={2000}
                placeholder="https://cal.com/your-team/intro"
              />
            </label>
          )}
          <label className="span-2">
            {t('Campaign name') + ' '}
            <input
              name="name"
              defaultValue={campaign?.name}
              required
              maxLength={200}
              placeholder={t('Example: Backend team')}
              autoFocus
            />
          </label>
          <label>
            {t('Job title') + ' '}
            <input
              name="jobTitle"
              defaultValue={campaign?.jobTitle}
              required
              maxLength={300}
              placeholder="Senior .NET Developer"
            />
          </label>
          <LocationPicker
            initialName={campaign?.location}
            initialId={campaign?.locationId}
            connectionId={linkedInConnectionId}
          />
          <label className="span-2">
            {t('Job details') + ' '}
            <textarea
              name="description"
              defaultValue={campaign?.description}
              required
              maxLength={20000}
              rows={3}
              placeholder={t('Product, team and responsibilities')}
            />
          </label>
          <label className="span-2">
            {t('Requirements') + ' '}
            <textarea
              name="requirements"
              defaultValue={campaign?.requirements}
              required
              maxLength={20000}
              rows={3}
              placeholder={t('Technology, practical experience and key skills')}
            />
          </label>
          <label className="span-2">
            {t('Search query') + ' '}
            <input
              name="searchQuery"
              defaultValue={campaign?.searchQuery}
              required
              maxLength={1000}
              placeholder={t('Example: .NET AND (Senior OR Lead)')}
            />
          </label>
          <label>
            {t('Recruiter name') + ' '}
            <input
              name="recruiter"
              defaultValue={campaign?.recruiter}
              required
              maxLength={300}
              placeholder={t('Name used in candidate messages')}
            />
          </label>
          <label>
            {t('Minimum fit score, %') + ' '}
            <input
              name="minimumFitScore"
              type="number"
              min={0}
              max={100}
              defaultValue={campaign ? campaign.minimumFitScore * 100 : 75}
              required
            />
          </label>
          <label className="span-2">
            {t('AI instructions') + ' '}
            <span className="optional">{t('optional') + ' '}</span>
            <textarea
              name="systemPrompt"
              defaultValue={campaign?.systemPrompt}
              rows={3}
              maxLength={20000}
              placeholder={t('Tone, language and screening instructions')}
            />
          </label>
        </div>
        <div className="form-section-title">
          <Sparkles size={17} />
          {t('Automation') + ' '}
        </div>
        <Toggle
          checked={autoCandidates}
          onChange={setAutoCandidates}
          title={t('Automatic first contact')}
          description={t('AI can contact suitable candidates without manual approval.')}
        />
        <Toggle
          checked={autoInvitations}
          onChange={setAutoInvitations}
          title={t('Automatic invitations')}
          description={t('Automatically send booking links to interested candidates.')}
        />
        <DialogueSettings
          enabled={dialogue}
          onEnabledChange={setDialogue}
          replyLimit={replyLimit}
          onReplyLimitChange={setReplyLimit}
        />
        <div className="modal-actions">
          <Button variant="secondary" type="button" onClick={onClose}>
            {t('Cancel') + ' '}
          </Button>
          <Button type="submit" disabled={command.isPending}>
            {command.isPending ? t('Saving…') : t(campaign ? 'Save campaign' : 'Create campaign')}
            <ArrowRight size={16} />
          </Button>
        </div>
      </form>
    </Modal>
  );
}
