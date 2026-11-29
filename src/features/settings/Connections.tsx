import { useState } from 'react';
import { CalendarDays, Linkedin, Link2, LoaderCircle, RefreshCw, Unplug } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useConnections } from '../../api/hooks';
import { useApp } from '../../app/context';
import { Button, ErrorState, Loading } from '../../components/ui';
import { Tooltip } from '../../components/Tooltip';
import { ConnectionBadge } from '../../realtime/ConnectionBadge';
import type { IntegrationConnection } from '../../domain/types';
import { t } from '../../i18n';
import { useAuthFlow } from './useAuthFlow';

export function ConnectionsPanel() {
  const { settings, api, notify } = useApp();
  const query = useConnections();
  const cache = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const auth = useAuthFlow();
  const locked = !!busy || auth.busy;
  const hasLinkedIn = query.data?.connections.some(connection => connection.provider === 'LinkedIn' && connection.status !== 'Disconnected') ?? false;
  const hasCalendly = query.data?.connections.some(connection => connection.provider === 'Calendly' && connection.status !== 'Disconnected') ?? false;

  async function connect(provider: IntegrationConnection['provider'], id?: string) {
    if (locked || auth.isBusy()) return;
    if (!id && (provider === 'LinkedIn' ? hasLinkedIn : hasCalendly)) return;
    if (id && query.data?.connections.some(connection => connection.id === id && connection.status === 'Connected')) return;
    setBusy(id ?? provider);
    setError('');
    try {
      await auth.run(async () => {
        if (!globalThis.chrome?.identity?.launchWebAuthFlow)
          throw new Error('Reload the extension to enable account sign-in.');
        const returnUrl = chrome.identity.getRedirectURL('connections-complete');
        const result = await api<{ url: string; flowState: string }>(
          `/api/connections/${provider}/connect`,
          'POST',
          {
            reconnectId: id ?? null,
            returnUrl,
          },
        );
        if (new URL(result.url).protocol !== 'https:') throw new Error('Invalid connection URL.');
        const completed = await chrome.identity.launchWebAuthFlow({
          url: result.url,
          interactive: true,
        });
        if (!completed) throw new Error('Account connection was not completed.');
        const completion = new URL(completed);
        const expected = new URL(returnUrl);
        if (
          completion.origin !== expected.origin ||
          completion.pathname !== expected.pathname ||
          completion.searchParams.get('state') !== result.flowState
        )
          throw new Error('Invalid connection response.');
        await cache.invalidateQueries();
        if (completion.searchParams.get('status') !== 'connected')
          throw new Error(
            completion.searchParams.get('message') ||
              'Account connection was not completed. Check the account status in settings.',
          );
        notify('Account connected.');
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Could not connect account.'));
    } finally {
      setBusy(null);
    }
  }
  async function disconnect(connection: IntegrationConnection) {
    if (locked || auth.isBusy()) return;
    const confirmation = connection.provider === 'Calendly'
      ? 'Disconnect Calendly? New booking links will be unavailable.'
      : 'Disconnect this account? Campaigns using it will stop sending.';
    if (!window.confirm(t(confirmation))) return;
    setBusy(connection.id);
    setError('');
    try {
      await api(`/api/connections/${connection.id}/disconnect`, 'POST', {});
      await cache.invalidateQueries();
      notify('Account disconnected.');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('Could not disconnect account.'));
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="panel connections-panel">
      <div className="panel-heading">
        <h3>{t('Connected accounts')}</h3>
        <Button
          variant="secondary"
          disabled={query.isFetching || settings.mode !== 'live'}
          onClick={() => void query.refetch()}
        >
          <RefreshCw size={15} />
          {t('Refresh')}
        </Button>
      </div>
      {settings.mode !== 'live' ? (
        <p>{t('Connect your API to manage accounts.')}</p>
      ) : query.isPending ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {query.data.connections.map((connection) => (
            <div className="connected-account" key={connection.id}>
              {connection.provider === 'LinkedIn' ? (
                <Linkedin size={20} className={connection.status === 'Connected' ? 'tone-success' : 'tone-warning'} />
              ) : (
                <CalendarDays size={20} className={connection.status === 'Connected' ? 'tone-success' : 'tone-warning'} />
              )}
              <div className="connected-account-info">
                <strong>{connection.name}</strong>
                {connection.lastError && (
                  <small className="tone-danger">{connection.lastError}</small>
                )}
                <div className="connected-account-meta">
                  <small>{connection.provider}</small>
                  <ConnectionBadge
                  state={
                    connection.status === 'Connected' && !connection.restriction
                      ? 'connected'
                      : 'offline'
                  }
                    label={t(connection.status)}
                  />
                </div>
                {connection.restriction && (
                  <small className="tone-warning">{connection.restriction.reason}</small>
                )}
              </div>
              <div className="connected-account-actions">
                {connection.status !== 'Connected' && (
                  <Tooltip content={t('Reconnect account')} interactive>
                    <button
                      className="icon-button tone-info"
                      aria-label={`${t('Reconnect account')}: ${connection.name}`}
                      disabled={locked}
                      onClick={() => void connect(connection.provider, connection.id)}
                    >
                      <RefreshCw size={17} className={busy === connection.id && auth.busy ? 'spin' : undefined} />
                    </button>
                  </Tooltip>
                )}
                {connection.status !== 'Disconnected' && (
                  <Tooltip content={t('Disconnect account')} interactive>
                    <button
                      type="button"
                      className="icon-button tone-danger"
                      aria-busy={busy === connection.id && !auth.busy || undefined}
                      aria-label={`${t('Disconnect account')}: ${connection.name}`}
                      disabled={locked}
                      onClick={() => void disconnect(connection)}
                    >
                      {busy === connection.id && !auth.busy
                        ? <LoaderCircle size={17} className="spin" aria-hidden="true" />
                        : <Unplug size={17} aria-hidden="true" />}
                    </button>
                  </Tooltip>
                )}
              </div>
            </div>
          ))}
          {!query.data.connections.length && <p>{t('No accounts connected.')}</p>}
          {(!hasLinkedIn || !hasCalendly) && <div className="settings-submit">
            {!hasLinkedIn && <Button
              variant="info"
              disabled={locked || !query.data.linkedInAvailable}
              loading={busy === 'LinkedIn'}
              onClick={() => void connect('LinkedIn')}
            >
              <Link2 size={16} />
              {t('Connect LinkedIn')}
            </Button>}
            {!hasCalendly && <Button
              variant="info"
              disabled={locked || !query.data.calendlyAvailable}
              loading={busy === 'Calendly'}
              onClick={() => void connect('Calendly')}
            >
              <CalendarDays size={16} />
              {t('Connect Calendly')}
            </Button>}
          </div>}
          {(!query.data.linkedInAvailable || !query.data.calendlyAvailable) && (
            <p className="field-hint">
              {t('Account connection requires provider application settings on the server.')}
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="field-error">
          {t(error)}
        </p>
      )}
    </section>
  );
}
