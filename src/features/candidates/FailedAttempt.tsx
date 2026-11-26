import { TriangleAlert } from 'lucide-react';
import { Tooltip } from '../../components/Tooltip';
import { formatDate } from '../../domain/pipeline';
import type { Enrollment } from '../../domain/types';
import { t } from '../../i18n';
import { useState } from 'react';
import { Button, Modal } from '../../components/ui';
import { useCommand } from '../../api/hooks';

export function FailedAttempt({ enrollment }: { enrollment: Enrollment }) {
  const [open, setOpen] = useState(false);
  if (
    ['Inactive', 'Declined', 'Withdrawn'].includes(enrollment.connectionState ?? '') &&
    !enrollment.retryRequiresConfirmation
  )
    return null;
  if (
    !enrollment.lastFailedAttemptAt &&
    !['Unknown', 'Sending'].includes(enrollment.connectionRequestDelivery ?? '')
  )
    return null;
  let text = enrollment.lastFailedAttemptAt
    ? t('Previous attempt failed: {{time}}.', {
        time: formatDate(enrollment.lastFailedAttemptAt, true),
      })
    : t('Check delivery in LinkedIn');
  if (enrollment.nextContactAt && Date.parse(enrollment.nextContactAt) > Date.now())
    text +=
      ' ' + t('Next attempt: {{time}}.', { time: formatDate(enrollment.nextContactAt, true) });
  return (
    <>
      <Tooltip content={text + ' ' + t('Click to synchronize and retry.')} interactive>
        <button
          type="button"
          className="candidate-icon attempt-failure"
          aria-label={t('Previous attempt failed')}
          onClick={() => setOpen(true)}
        >
          <TriangleAlert size={16} aria-hidden="true" />
        </button>
      </Tooltip>
      {open && <RetryDialog enrollment={enrollment} onClose={() => setOpen(false)} />}
    </>
  );
}

function RetryDialog({ enrollment, onClose }: { enrollment: Enrollment; onClose: () => void }) {
  const retry = useCommand(t('Candidate synchronized. Retry processed.'));
  const [confirmed, setConfirmed] = useState(false);
  return (
    <Modal
      title={t('Retry for {{name}}', { name: enrollment.name })}
      subtitle={t(
        'Sync LinkedIn first, then retry only this candidate. Existing sent items are not repeated.',
      )}
      onClose={onClose}
    >
      {enrollment.retryRequiresConfirmation && (
        <label className="retry-confirm">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          {t('I checked LinkedIn: the previous attempt was not sent.')}
        </label>
      )}
      <div className="modal-actions">
        <Button variant="secondary" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button
          variant="danger"
          disabled={retry.isPending || (!!enrollment.retryRequiresConfirmation && !confirmed)}
          onClick={() =>
            retry.mutate(
              {
                path: `/api/enrollments/${enrollment.id}/linkedin/retry`,
                body: { confirmNotSent: confirmed },
              },
              { onSuccess: onClose },
            )
          }
        >
          {t('Synchronize and retry')}
        </Button>
      </div>
    </Modal>
  );
}
