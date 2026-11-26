import { t } from '../../i18n';
import { useLinkedInContact } from '../../api/hooks';
import type { LinkedInContactState } from '../../domain/types';
import { AlertCircle, CheckCircle, Clock, LoaderCircle, Mail, UserPlus } from 'lucide-react';
import { Tooltip } from '../../components/Tooltip';

export function contactAvailabilityText(contact: LinkedInContactState) {
  if (contact.connected) return t('Connected. You can message.');
  if (
    contact.connectionRequestDelivery === 'Unknown' ||
    contact.connectionRequestDelivery === 'Sending'
  )
    return t('Check the request in LinkedIn. No automatic resend.');
  if (contact.canMessage) return t('InMail enabled. Requires account access and credits.');
  if (contact.invitationPending) return t('Connection request sent. Awaiting acceptance.');
  return t('After approval: AI connection note, then messaging once accepted.');
}

export function ContactAvailability({ id }: { id: string }) {
  const contact = useLinkedInContact(id);
  const text = contact.isPending
    ? t('Checking LinkedIn messaging availability…')
    : contact.error
      ? t('Could not check messaging availability. Open the profile to retry.')
      : contact.data
        ? contactAvailabilityText(contact.data)
        : '';
  const Icon = contact.isPending
    ? LoaderCircle
    : contact.error
      ? AlertCircle
      : ['Unknown', 'Sending'].includes(contact.data?.connectionRequestDelivery ?? '')
        ? AlertCircle
        : contact.data?.connected
          ? CheckCircle
          : contact.data?.canMessage
            ? Mail
            : contact.data?.invitationPending
              ? Clock
              : UserPlus;
  const tone =
    contact.error || ['Unknown', 'Sending'].includes(contact.data?.connectionRequestDelivery ?? '')
      ? 'danger'
      : contact.data?.connected || contact.data?.canMessage
        ? 'success'
        : contact.data?.invitationPending
          ? 'warning'
          : 'muted';
  return (
    <Tooltip content={text}>
      <span
        className={`contact-availability candidate-icon tone-${tone}`}
        role="img"
        aria-label={text}
      >
        <Icon size={16} aria-hidden="true" className={contact.isPending ? 'spin' : undefined} />
      </span>
    </Tooltip>
  );
}
