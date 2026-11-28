import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useConnections, useIntegration } from '../../api/hooks';
import { useApp } from '../../app/context';
import { formatDate } from '../../domain/pipeline';
import type { Integration } from '../../domain/types';
import { t } from '../../i18n';

export function AccountRestrictionBanner() {
  const { settings } = useApp();
  const query = useIntegration();
  const connections = useConnections();
  if (settings.mode !== 'live') return null;
  const issues = connections.data
    ? connections.data.connections
        .filter((c) => c.restriction)
        .map((c) => ({ id: c.id, name: c.name, issue: c.restriction! }))
    : query.data?.accountRestriction
      ? [{ id: 'legacy', name: '', issue: query.data.accountRestriction }]
      : [];
  return (
    <>
      {issues.map(({ id, name, issue }) => (
        <RestrictionNotice
          key={id}
          name={name}
          issue={issue}
          busy={connections.isFetching}
          refresh={() => {
            void connections.refetch();
            void query.refetch();
          }}
        />
      ))}
    </>
  );
}
function RestrictionNotice({
  name,
  issue,
  busy,
  refresh,
}: {
  name: string;
  issue: NonNullable<Integration['accountRestriction']>;
  busy: boolean;
  refresh: () => void;
}) {
  const active = !issue.retryAt || Date.parse(issue.retryAt) > Date.now();
  const title = !active
    ? 'LinkedIn restriction was reported. The next check is now allowed.'
    : issue.scope === 'Invitations'
      ? 'LinkedIn temporarily blocks connection requests.'
      : issue.scope === 'Messages'
        ? 'LinkedIn temporarily blocks outgoing messages.'
        : issue.scope === 'Account'
          ? 'LinkedIn account is disconnected or needs attention.'
          : 'LinkedIn temporarily limits API requests.';
  return (
    <aside className="account-restriction" role="alert">
      <AlertTriangle size={19} aria-hidden="true" />
      <div>
        <strong>
          {name ? `${name}: ` : ''}
          {t(title)}
        </strong>
        <p>{issue.reason}</p>
        {issue.retryAt && (
          <small>
            {t('Next allowed check')}: {formatDate(issue.retryAt, true)} ·{' '}
            {t('The provider may keep the restriction longer.')}
          </small>
        )}
        {!issue.retryAt && (
          <small>
            {t('Reconnect or check the account in Unipile. Automatic sending is paused.')}
          </small>
        )}
      </div>
      <button
        className="icon-button"
        aria-label={t('Refresh account status')}
        disabled={busy}
        onClick={refresh}
      >
        <RefreshCw size={16} />
      </button>
    </aside>
  );
}
