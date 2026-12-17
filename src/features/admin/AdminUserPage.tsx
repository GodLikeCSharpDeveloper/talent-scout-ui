import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, CheckCircle2, Unplug } from 'lucide-react';
import { useAdminUser } from '../../api/admin';
import { useCommand } from '../../api/hooks';
import { Avatar, Badge, Button, Empty, ErrorState, Loading, Modal } from '../../components/ui';
import { formatDate } from '../../domain/pipeline';
import type { AdminUserDetail } from '../../domain/types';
import { t } from '../../i18n';
import { ActionList } from './AdminPage';
import { ConnectionPill, eventLabel } from './labels';

export function AdminUserPage() {
  const { id = '' } = useParams();
  const query = useAdminUser(id);
  return (
    <>
      <Link to="/admin" className="back-link">
        <ArrowLeft size={15} />
        {t('All users')}
      </Link>
      {query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : (
        <UserDetail detail={query.data} />
      )}
    </>
  );
}

function UserDetail({ detail }: { detail: AdminUserDetail }) {
  const { user } = detail;
  const command = useCommand(t('Changes saved.'));
  const [disabling, setDisabling] = useState(false);
  const [reason, setReason] = useState('');

  function enable() {
    command.mutate({
      path: `/api/admin/users/${user.id}/access`,
      method: 'PUT',
      body: { enabled: true },
    });
  }

  function disable() {
    command.mutate(
      {
        path: `/api/admin/users/${user.id}/access`,
        method: 'PUT',
        body: { enabled: false, reason: reason.trim() || null },
      },
      { onSuccess: () => setDisabling(false) },
    );
  }

  function disconnect(connection: AdminUserDetail['connections'][number]) {
    if (
      window.confirm(
        t('Disconnect {{provider}} account {{name}}? The user will need to connect it again.', {
          provider: connection.provider,
          name: connection.name,
        }),
      )
    )
      command.mutate({ path: `/api/admin/connections/${connection.id}/disconnect` });
  }

  return (
    <>
      <div className="page-heading admin-heading">
        <div className="admin-user">
          <Avatar name={user.name} large />
          <span>
            <h1>{user.name}</h1>
            <p>
              {user.email ?? t('No email')} ·{' '}
              {t('Registered {{date}}', { date: formatDate(user.createdAt) })}
            </p>
          </span>
        </div>
        <div className="heading-actions">
          {user.disabledAt ? (
            <Button variant="success" loading={command.isPending} onClick={enable}>
              <CheckCircle2 size={16} />
              {t('Enable account')}
            </Button>
          ) : (
            <Button
              variant="danger"
              disabled={command.isPending}
              onClick={() => setDisabling(true)}
            >
              <Ban size={16} />
              {t('Disable account')}
            </Button>
          )}
        </div>
      </div>
      {user.disabledAt && (
        <div className="inline-note admin-disabled" role="status">
          <Ban size={15} />
          <span>
            {t('Disabled {{date}}', { date: formatDate(user.disabledAt, true) })}
            {user.disabledReason ? ` · ${user.disabledReason}` : ''}
          </span>
        </div>
      )}
      <section className="stats-grid">
        {[
          [t('Campaigns'), `${user.activeCampaigns} / ${user.campaigns}`, t('Active / total')],
          [t('Candidates'), user.candidates, t('In all campaigns')],
          [t('Sent in 7 days'), user.messagesSentLastWeek, t('Messages and invitations')],
          [
            t('Active sessions'),
            user.activeSessions,
            user.lastSignInAt
              ? t('Last sign-in {{date}}', { date: formatDate(user.lastSignInAt, true) })
              : t('Never signed in'),
          ],
        ].map(([label, value, hint]) => (
          <div className="stat-card" key={String(label)}>
            <div className="stat-top">
              <span>{label}</span>
            </div>
            <div className="stat-value">{value}</div>
            <div className="stat-hint">{hint}</div>
          </div>
        ))}
      </section>
      <div className="admin-columns">
        <div className="panel">
          <div className="panel-heading">
            <h2>{t('Connected accounts')}</h2>
          </div>
          {detail.connections.length ? (
            <div className="admin-list">
              {detail.connections.map((connection) => (
                <div className="admin-row" key={connection.id}>
                  <div>
                    <strong>
                      {connection.provider} · {connection.name}
                    </strong>
                    <small>{connection.lastError ?? connection.externalId}</small>
                  </div>
                  <ConnectionPill status={connection.status} />
                  {connection.status !== 'Disconnected' && (
                    <Button
                      variant="ghost"
                      aria-label={t('Disconnect {{provider}} account {{name}}', {
                        provider: connection.provider,
                        name: connection.name,
                      })}
                      disabled={command.isPending}
                      onClick={() => disconnect(connection)}
                    >
                      <Unplug size={15} />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title={t('No connected accounts')}
              text={t('The user has not connected LinkedIn or Calendly.')}
            />
          )}
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h2>{t('Campaigns')}</h2>
          </div>
          {detail.campaigns.length ? (
            <div className="admin-list">
              {detail.campaigns.map((campaign) => (
                <div className="admin-row" key={campaign.id}>
                  <div>
                    <strong>{campaign.name}</strong>
                    <small>
                      {campaign.jobTitle} ·{' '}
                      {t(
                        '{{candidates}} candidates, {{messages}} sent, {{interviews}} interviews',
                        {
                          candidates: campaign.candidates,
                          messages: campaign.messagesSent,
                          interviews: campaign.interviews,
                        },
                      )}
                    </small>
                  </div>
                  <Badge status={campaign.status} />
                </div>
              ))}
            </div>
          ) : (
            <Empty title={t('No campaigns')} text={t('The user has not created campaigns yet.')} />
          )}
        </div>
      </div>
      <div className="admin-columns">
        <div className="panel">
          <div className="panel-heading">
            <h2>{t('Recent activity')}</h2>
          </div>
          {detail.activity.length ? (
            <div className="activity-list">
              {detail.activity.map((event, index) => (
                <div className="activity-item" key={`${event.occurredAt}-${index}`}>
                  <span className={`activity-dot dot-${index % 3}`} />
                  <div>
                    <strong>{eventLabel(event.action)}</strong>
                    <p>
                      {event.campaignName}
                      {event.details ? ` · ${event.details}` : ''}
                    </p>
                    <time>{formatDate(event.occurredAt, true)}</time>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              title={t('No activity yet')}
              text={t('Search, screening and conversation events appear here.')}
            />
          )}
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h2>{t('Administrator actions')}</h2>
          </div>
          {detail.actions.length ? (
            <ActionList actions={detail.actions} showTarget={false} />
          ) : (
            <Empty
              title={t('No administrator actions yet')}
              text={t('Disabling, enabling and role changes appear here.')}
            />
          )}
        </div>
      </div>
      {disabling && (
        <Modal
          title={t('Disable account')}
          subtitle={t(
            '{{name}} will be signed out everywhere. Automatic outreach stops until the account is enabled.',
            { name: user.name },
          )}
          onClose={() => setDisabling(false)}
        >
          <div className="form-stack">
            <label>
              {t('Reason (optional)')}
              <textarea
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setDisabling(false)}>
                {t('Cancel')}
              </Button>
              <Button variant="danger" loading={command.isPending} onClick={disable}>
                {t('Disable account')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
