import { useApp } from '../../app/context';
import { PageHeading, Button } from '../../components/ui';
import { AppearanceSettings } from './Appearance';
import { AuthenticationPanel } from './Authentication';
import { ConnectionsPanel } from './Connections';
import { t } from '../../i18n';

export function SettingsPage() {
  const { settings, saveSettings } = useApp();
  return <>
    <PageHeading title={t('Settings')} />
    <AppearanceSettings />
    <div className="settings-layout">
      <AuthenticationPanel />
      <aside className="settings-aside">{!settings.user?.isAdmin && <ConnectionsPanel />}
        {settings.mode === 'demo' && <Button variant="info" onClick={() => void saveSettings({...settings, mode: 'live', apiKey: ''})}>{t('Sign in with LinkedIn')}</Button>}
      </aside>
    </div>
  </>;
}
