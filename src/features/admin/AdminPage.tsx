import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShieldCheck } from 'lucide-react';
import { useAdminActions, useAdminUsers } from '../../api/admin';
import { Avatar, Empty, ErrorState, Loading, PageHeading } from '../../components/ui';
import { formatDate } from '../../domain/pipeline';
import type { AdminUser } from '../../domain/types';
import { t } from '../../i18n';
import { AccessPill, ConnectionPill, adminActionLabel } from './labels';

export function AdminPage() {
  const [tab, setTab] = useState<'users' | 'log'>('users');
  return (
    <>
      <PageHeading
        title={t('Administration')}
        description={t('Recruiter accounts, their activity and access.')}
      />
      <div className="section-toolbar">
        <div className="tabs">
          <button className={tab === 'users' ? 'selected' : ''} onClick={() => setTab('users')}>
            {t('Users')}
          </button>
          <button className={tab === 'log' ? 'selected' : ''} onClick={() => setTab('log')}>
            {t('Action log')}
          </button>
        </div>
      </div>
      {tab === 'users' ? <UsersTable /> : <ActionLog />}
    </>
  );
}

function matches(user: AdminUser, search: string) {
  const text = search.trim().toLowerCase();
  return (
    !text ||
    user.name.toLowerCase().includes(text) ||
    (user.email ?? '').toLowerCase().includes(text)
  );
}

function UsersTable() {
  const query = useAdminUsers();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'disabled'>('all');
  if (query.isPending) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const rows = query.data.filter(
    (user) =>
      matches(user, search) && (filter === 'all' || (filter === 'disabled') === !!user.disabledAt),
  );
  return (
    <div className="panel admin-panel">
      <div className="table-toolbar">
        <div className="search-input">
          <Search size={16} />
          <input
            aria-label={t('Search users')}
            placeholder={t('Name or email…')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="tabs">
          {(
            [
              ['all', t('All users')],
              ['active', t('Active users')],
              ['disabled', t('Disabled users')],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              className={filter === value ? 'selected' : ''}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="table-total">{t('{{count}} users', { count: rows.length })}</span>
      </div>
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t('User')}</th>
                <th>{t('Access')}</th>
                <th>LinkedIn</th>
                <th>{t('Campaigns')}</th>
                <th>{t('Candidates')}</th>
                <th>{t('Sent in 7 days')}</th>
                <th>{t('Last sign-in')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((user) => (
                <tr key={user.id}>
                  <td>
                    <Link
                      to={`/admin/users/${user.id}`}
                      className="admin-user"
                      aria-label={t('Open user: {{name}}', { name: user.name })}
                    >
                      <Avatar name={user.name} />
                      <span>
                        <strong>{user.name}</strong>
                        <small>{user.email ?? t('No email')}</small>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <AccessPill disabledAt={user.disabledAt} reason={user.disabledReason} />
                  </td>
                  <td>
                    <ConnectionPill status={user.linkedInStatus} />
                  </td>
                  <td>
                    {user.activeCampaigns} / {user.campaigns}
                  </td>
                  <td>{user.candidates}</td>
                  <td>{user.messagesSentLastWeek}</td>
                  <td>{user.lastSignInAt ? formatDate(user.lastSignInAt, true) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title={t('No users found')} text={t('Change the search or filter.')} />
      )}
    </div>
  );
}

export function ActionList({
  actions,
  showTarget = true,
}: {
  actions: {
    id: string;
    actorName: string;
    targetName: string;
    targetUserId: string;
    action: string;
    details: string;
    occurredAt: string;
  }[];
  showTarget?: boolean;
}) {
  return (
    <div className="activity-list">
      {actions.map((action) => (
        <div className="activity-item" key={action.id}>
          <span className="activity-dot dot-1">
            <ShieldCheck size={13} />
          </span>
          <div>
            <strong>{adminActionLabel(action.action)}</strong>
            <p>
              {showTarget ? (
                <>
                  <Link to={`/admin/users/${action.targetUserId}`}>{action.targetName}</Link>
                  {' · '}
                </>
              ) : null}
              {t('by {{name}}', { name: action.actorName })}
              {action.details ? ` · ${action.details}` : ''}
            </p>
            <time>{formatDate(action.occurredAt, true)}</time>
          </div>
        </div>
      ))}
    </div>
  );
}

function ActionLog() {
  const query = useAdminActions();
  if (query.isPending) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  if (!query.data.length)
    return (
      <Empty
        title={t('No administrator actions yet')}
        text={t('Disabling, enabling and role changes appear here.')}
      />
    );
  return (
    <div className="panel">
      <ActionList actions={query.data} />
    </div>
  );
}
