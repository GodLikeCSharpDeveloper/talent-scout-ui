import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCommand, useLinkedInContact } from '../../api/hooks';
import { Button, ErrorState, Modal } from '../../components/ui';
import { contactEligible, exclusionEligible, invitationEligible } from '../../domain/pipeline';
import type { Campaign, Enrollment } from '../../domain/types';
import { ContactAvailability } from './ContactAvailability';
import { SynchronizeButton } from './SynchronizeButton';
export function CandidateActions({
  enrollment: e,
  campaign: c,
}: {
  enrollment: Enrollment;
  campaign: Campaign;
}) {
  const { t } = useTranslation();
  const command = useCommand('Action completed. Refresh the history to check delivery.');
  const contact = useLinkedInContact(e.id);
  const [confirm, setConfirm] = useState<{
    title: string;
    path: string;
    body?: unknown;
    variant: 'success' | 'info' | 'warning' | 'danger';
  } | null>(null);
  const enabled = !['Paused', 'Stopped'].includes(c.status);
  const action = (
    title: string,
    path: string,
    body?: unknown,
    variant: 'success' | 'info' | 'warning' | 'danger' = 'info',
  ) => (
    <Button
      key={path}
      variant={variant}
      disabled={
        command.isPending ||
        (path.endsWith('/send-introduction') &&
          (contact.isPending || contact.isError || contact.data?.canMessage === false))
      }
      onClick={() => setConfirm({ title, path, body, variant })}
    >
      {t(title)}
    </Button>
  );
  const enrollmentPath = `/api/enrollments/${e.id}`;
  const campaignPath = `/api/campaigns/${c.id}`;
  const selection = { enrollmentIds: [e.id] };
  const approved = c.autoApproveCandidates || e.approvalStatus === 'Approved';
  const buttons = enabled
    ? [
        e.status === 'Found' &&
          e.approvalStatus !== 'Excluded' &&
          action('Screen profile', `${enrollmentPath}/screen-profile`),
        !c.autoApproveCandidates &&
          contactEligible(e) &&
          (!e.outreachStartedAt || e.approvalStatus !== 'Approved') &&
          action('Approve outreach', `${campaignPath}/outreach/start`, selection, 'success'),
        e.status === 'Screened' &&
          approved &&
          e.approvalStatus !== 'Excluded' &&
          !e.hasSentInitialMessage &&
          (c.status === 'Active' || (c.status === 'Draft' && c.autoApproveCandidates)) &&
          action('Send first message', `${enrollmentPath}/send-introduction`),
        e.status === 'Screened' &&
          approved &&
          e.approvalStatus !== 'Excluded' &&
          !e.hasSentInitialMessage &&
          contact.data?.connected === false &&
          !contact.data?.invitationPending &&
          !contact.data?.connectionRequestDelivery &&
          action(
            'Send connection request',
            `${enrollmentPath}/linkedin/connection-request`,
            { generateNote: true },
            'warning',
          ),
        invitationEligible(e) &&
          e.invitationApprovalStatus !== 'Approved' &&
          action(
            'Approve invitation',
            `${campaignPath}/interview-invitations/approve`,
            selection,
            'success',
          ),
        invitationEligible(e) &&
          (e.invitationApprovalStatus === 'Approved' ||
            (c.autoApproveInterviewInvitations && e.invitationApprovalStatus !== 'Rejected')) &&
          c.status === 'Active' &&
          action('Send interview link', `${enrollmentPath}/send-interview-invitation`),
        exclusionEligible(e) &&
          action('Exclude from outreach', `${campaignPath}/outreach/exclude`, selection, 'danger'),
      ].filter(Boolean)
    : [];
  return (
    <section className="candidate-actions">
      <h3>{t('Actions')}</h3>
      {buttons.length ? (
        <div className="action-buttons">{buttons}</div>
      ) : (
        <p className="field-hint">
          {t(
            enabled
              ? 'No actions are available at this stage.'
              : 'Campaign is paused or stopped. Resume it to run pipeline actions.',
          )}
        </p>
      )}
      <Button variant="ghost" disabled={contact.isFetching} onClick={() => void contact.refetch()}>
        {t('Check LinkedIn contact')}
      </Button>
      {contact.error && <ErrorState error={contact.error} />} <ContactAvailability id={e.id} />
      <SynchronizeButton id={e.id} lastSynchronizedAt={e.lastSynchronizedAt} compact={false} />
      {confirm && (
        <Modal
          title={t(confirm.title)}
          subtitle={t(
            confirm.path.endsWith('/screen-profile')
              ? 'Run AI screening for this profile.'
              : /\/(send-introduction|send-interview-invitation|connection-request)$/.test(
                    confirm.path,
                  )
                ? 'This action can send a message or connection request to the candidate.'
                : 'Save this decision. The server worker handles subsequent delivery.',
          )}
          onClose={() => setConfirm(null)}
        >
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              {t('Cancel')}
            </Button>
            <Button
              variant={confirm.variant}
              disabled={command.isPending}
              onClick={() =>
                command.mutate(
                  { path: confirm.path, body: confirm.body },
                  { onSuccess: () => setConfirm(null) },
                )
              }
            >
              {t(command.isPending ? 'Saving…' : 'Confirm')}
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
