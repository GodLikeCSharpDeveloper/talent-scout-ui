import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Cable, CheckCircle2, FlaskConical, KeyRound } from 'lucide-react';
import { useApp } from '../../app/context';
import { useIntegration } from '../../api/hooks';
import { Button, ErrorState, Loading, PageHeading } from '../../components/ui';
import { connectToServer } from '../../platform/connect';
import { AppearanceSettings } from './Appearance';
import { ConnectionBadge } from '../../realtime/ConnectionBadge';
export function SettingsPage() {
  const { settings, saveSettings, notify } = useApp();
  const { t } = useTranslation();
  const [url, setUrl] = useState(settings.baseUrl);
  const [key, setKey] = useState(settings.apiKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const integration = useIntegration();
  const apiConnected = settings.mode === 'live' && integration.isSuccess;
  const apiState =
    settings.mode === 'demo'
      ? 'demo'
      : !settings.apiKey
        ? 'key-required'
        : integration.isError
          ? 'offline'
          : apiConnected
            ? 'connected'
            : 'connecting';
  const apiLabel =
    apiState === 'demo'
      ? 'Demo mode'
      : apiState === 'key-required'
        ? 'API key required'
        : apiState === 'offline'
          ? 'Server disconnected'
          : apiState === 'connected'
            ? 'Live API'
            : 'Connecting…';
  useEffect(() => {
    setUrl(settings.baseUrl);
    setKey(settings.apiKey);
  }, [settings]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      // No await before this call: host permission needs the submit gesture.
      const connection = connectToServer(url, key);
      setBusy(true);
      const next = await connection;
      await saveSettings(next);
      notify('Connected to TalentScout API. Demo mode is off.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save connection settings.');
    } finally {
      setBusy(false);
    }
  }
  async function demo() {
    setError('');
    setBusy(true);
    try {
      await saveSettings({ ...settings, mode: 'demo' });
      notify('Demo mode enabled. No requests will be sent to your API.');
    } catch {
      setError('Could not save connection settings.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading title={t('Settings')} />
      <AppearanceSettings />
      <div className="settings-layout">
        <section className={`panel settings-panel ${apiConnected ? 'connected-panel' : ''}`}>
          <div className="panel-heading">
            <div className="section-title">
              <Cable size={21} />
              <h2>{t('API connection')}</h2>
            </div>
            <ConnectionBadge state={apiState} label={t(apiLabel)} />
          </div>
          <form className="form-stack" onSubmit={submit} noValidate>
            <label>
              {t('API address')}
              <input
                type="text"
                aria-label={t('API address')}
                inputMode="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="http://localhost:5262"
                autoComplete="url"
              />
              <span className="field-hint">
                {t('Use HTTP for localhost, HTTPS for a remote server.')}
              </span>
            </label>
            <label>
              {t('TalentScout API key')}
              <div className="input-icon">
                <KeyRound size={16} />
                <input
                  type="password"
                  aria-label={t('TalentScout API key')}
                  autoComplete="off"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="API_KEY"
                />
              </div>
              <span className="field-hint">
                {t('Stored for this browser session. Enter it again after restarting the browser.')}
              </span>
            </label>
            {error && (
              <div className="field-error" role="alert">
                {t(error)}
              </div>
            )}
            <div className="settings-submit">
              <Button type="submit" variant={apiConnected ? 'success' : 'info'} disabled={busy}>
                <CheckCircle2 size={16} />
                {t(busy ? 'Connecting…' : 'Connect server')}
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => void demo()}>
                <FlaskConical size={16} />
                {t('Use demo mode')}
              </Button>
            </div>
            <p className="field-hint">
              {t(
                'Connecting checks your API key and switches to live data. Demo mode uses sample data only.',
              )}
            </p>
          </form>
        </section>
        <aside className="settings-aside">
          <section className="panel integration-card">
            <h3>{t('LinkedIn integration')}</h3>
            {settings.mode === 'demo' ? (
              <p>{t('Connect your API to check the real integration status.')}</p>
            ) : integration.isPending ? (
              <Loading />
            ) : integration.error ? (
              <ErrorState error={integration.error} retry={() => void integration.refetch()} />
            ) : (
              <>
                <div className="integration-status">
                  <ConnectionBadge
                    state={integration.data?.configured ? 'connected' : 'offline'}
                    label={t(
                      integration.data?.configured ? 'Configured on server' : 'Not configured',
                    )}
                  />
                </div>
                <p>
                  {t('Provider')}: {integration.data?.provider ?? '—'}
                </p>
                <p>
                  {t('Webhooks')}:{' '}
                  <span
                    className={`integration-value ${integration.data?.webhookUrlConfigured ? 'configured' : 'unconfigured'}`}
                  >
                    {t(integration.data?.webhookUrlConfigured ? 'Configured' : 'Not configured')}
                  </span>
                </p>
                <Button
                  variant="info"
                  disabled={integration.isFetching}
                  onClick={() => void integration.refetch()}
                >
                  {t('Check connection')}
                </Button>
              </>
            )}
          </section>
          <section className="panel integration-card">
            <h3>{t('Server configuration')}</h3>
            <p>
              {t(
                'Only the TalentScout API key belongs here. Configure OpenAI, Unipile and the pipeline worker on your server.',
              )}
            </p>
            <p>{t('Changes to the API address or key take effect after connecting again.')}</p>
          </section>
        </aside>
      </div>
    </>
  );
}
