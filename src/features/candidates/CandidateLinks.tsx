import {
  ExternalLink,
  MessageSquare,
  UserCheck,
  UserX,
  Clock,
  AlertCircle,
  RotateCcw,
  LoaderCircle,
  Circle,
  Users,
  CalendarCheck,
  CalendarClock,
} from 'lucide-react';
import type { Enrollment, LinkedInOutreachStatus } from '../../domain/types';
import { safeProfileUrl, formatDate } from '../../domain/pipeline';
import { linkedInStatus } from '../../domain/linkedinStatus';
import { Tooltip } from '../../components/Tooltip';
import { t } from '../../i18n';
import { SynchronizeButton } from './SynchronizeButton';
import { FailedAttempt } from './FailedAttempt';
import { useCommand } from '../../api/hooks';
import { Button } from '../../components/ui';

export function ProfileLink({ enrollment }: { enrollment: Enrollment }) {
  const url = enrollment.profileUrl && safeProfileUrl(enrollment.profileUrl);
  return url ? (
    <Tooltip content={t('Open LinkedIn profile')} interactive>
      <a
        className="candidate-icon tone-info"
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={t('Open LinkedIn profile')}
      >
        <ExternalLink size={15} />
      </a>
    </Tooltip>
  ) : null;
}

const states: Record<
  LinkedInOutreachStatus,
  { label: string; hint: string; tone: string; Icon: typeof Circle }
> = {
  NotStarted: {
    label: 'Not started',
    hint: 'LinkedIn outreach has not started.',
    tone: 'muted',
    Icon: Circle,
  },
  Sending: {
    label: 'Sending',
    hint: 'Sending in progress. Do not retry yet.',
    tone: 'info',
    Icon: LoaderCircle,
  },
  Pending: {
    label: 'Connections',
    hint: 'Connection request sent. Awaiting acceptance.',
    tone: 'warning',
    Icon: Clock,
  },
  Connected: {
    label: 'Connected',
    hint: 'Connected. You can message.',
    tone: 'success',
    Icon: UserCheck,
  },
  Conversation: {
    label: 'Conversation',
    hint: 'First contact sent. Follow the conversation in messages.',
    tone: 'info',
    Icon: MessageSquare,
  },
  InterviewLinkSent: {
    label: 'Interview link sent',
    hint: 'The booking link was sent. Waiting for the candidate to choose a time.',
    tone: 'info',
    Icon: CalendarClock,
  },
  InterviewBooked: {
    label: 'Interview booked',
    hint: 'The candidate booked an interview.',
    tone: 'success',
    Icon: CalendarCheck,
  },
  Withdrawn: {
    label: 'Withdrawn',
    hint: 'We withdrew this request. Only manual resend is allowed.',
    tone: 'muted',
    Icon: UserX,
  },
  Declined: {
    label: 'Declined',
    hint: 'Candidate declined the request. Resending is blocked.',
    tone: 'danger',
    Icon: UserX,
  },
  Inactive: {
    label: 'Inactive',
    hint: 'Request is no longer active. No automatic resend.',
    tone: 'muted',
    Icon: UserX,
  },
  Failed: {
    label: 'Failed',
    hint: 'Delivery failed or could not be confirmed. Check the details before retrying.',
    tone: 'danger',
    Icon: AlertCircle,
  },
};

export function LinkedInStatusCell({ enrollment: e }: { enrollment: Enrollment }) {
  const status = linkedInStatus(e);
  const { Icon, label, hint, tone } = states[status];
  return (
    <span className="linkedin-status-cell">
      <Tooltip
        content={
          status === 'InterviewBooked' && e.interviewStartsAt
            ? `${t(hint)} ${formatDate(e.interviewStartsAt, true)}`
            : e.synchronizationError || t(hint)
        }
      >
        <span
          className={`candidate-icon connection-status tone-${tone}`}
          role="img"
          aria-label={e.synchronizationError || t(hint)}
        >
          <Icon size={16} className={status === 'Sending' ? 'spin' : undefined} />
          {t(label)}
        </span>
      </Tooltip>
      {status === 'InterviewBooked' && e.interviewStartsAt && (
        <small className="booked-time">{formatDate(e.interviewStartsAt, true)}</small>
      )}
      {status === 'Failed' && <FailedAttempt enrollment={e} />}
      {status === 'Withdrawn' && <ResendConnectionButton id={e.id} />}
      <SynchronizeButton id={e.id} lastSynchronizedAt={e.lastSynchronizedAt} />
    </span>
  );
}

export function LinkedInLinks({ enrollment: e }: { enrollment: Enrollment }) {
  const providerId = e.providerChatId?.replace(/^urn:li:msg_conversation:/, '');
  const status = linkedInStatus(e);
  return (
    <span className="linkedin-external-links">
      <ProfileLink enrollment={e} />
      {status === 'Pending' && (
        <Tooltip content={t('Open sent requests and find this candidate.')} interactive>
          <a
            className="candidate-icon tone-warning"
            href="https://www.linkedin.com/mynetwork/invitation-manager/sent/"
            target="_blank"
            rel="noreferrer"
            aria-label={t('Open sent connection requests')}
          >
            <Users size={16} />
          </a>
        </Tooltip>
      )}
      {providerId && (
        <Tooltip content={t('Open LinkedIn conversation')} interactive>
          <a
            className="candidate-icon tone-info"
            href={`https://www.linkedin.com/messaging/thread/${encodeURIComponent(providerId)}/`}
            target="_blank"
            rel="noreferrer"
            aria-label={t('Open LinkedIn conversation')}
          >
            <MessageSquare size={16} />
          </a>
        </Tooltip>
      )}
    </span>
  );
}

function ResendConnectionButton({ id }: { id: string }) {
  const command = useCommand(t('Manual resend processed.'));
  return (
    <Tooltip
      content={t('Resend manually. LinkedIn may temporarily restrict resending after withdrawal.')}
      interactive
    >
      <Button
        variant="warning"
        className="approve-contact"
        disabled={command.isPending}
        onClick={() =>
          command.mutate({
            path: `/api/enrollments/${id}/linkedin/retry`,
            body: { confirmNotSent: false },
          })
        }
      >
        <RotateCcw size={14} />
        {t('Resend')}
      </Button>
    </Tooltip>
  );
}
