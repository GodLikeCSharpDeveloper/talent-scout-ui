import { RefreshCw } from 'lucide-react';
import { useCommand } from '../../api/hooks';
import { Button } from '../../components/ui';
import { Tooltip } from '../../components/Tooltip';
import { t } from '../../i18n';
import { formatDate } from '../../domain/pipeline';

export function SynchronizeButton({
  id,
  lastSynchronizedAt,
  compact = true,
}: {
  id: string;
  lastSynchronizedAt?: string | null;
  compact?: boolean;
}) {
  const sync = useCommand(t('LinkedIn synchronized'));
  const hint =
    t('Changed something on LinkedIn? Sync messages and connection status here.') +
    (lastSynchronizedAt
      ? ' ' + t('Last sync: {{time}}.', { time: formatDate(lastSynchronizedAt, true) })
      : '');
  return (
    <Tooltip content={hint} interactive>
      <Button
        variant="ghost"
        className={compact ? 'candidate-icon tone-info' : ''}
        aria-label={t('Synchronize LinkedIn')}
        disabled={sync.isPending}
        onClick={() => sync.mutate({ path: `/api/enrollments/${id}/linkedin/sync` })}
      >
        <RefreshCw size={15} className={sync.isPending ? 'spin' : undefined} />
        {!compact && t('Synchronize LinkedIn')}
      </Button>
    </Tooltip>
  );
}
