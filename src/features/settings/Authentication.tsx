import { useState, type FormEvent } from 'react';
import { KeyRound, Linkedin, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useApp } from '../../app/context';
import { signInToServer, connectOutreachAfterSignIn, signInAsAdministrator } from '../../platform/authentication';
import { apiAddressEditable } from '../../platform/settings';
import { Button, PageHeading } from '../../components/ui';
import { AppearanceSettings } from './Appearance';
import { Toast } from '../../components/Toast';
import { t } from '../../i18n';
import { useAuthFlow } from './useAuthFlow';

export function AuthenticationPanel() {
  const { settings, saveSettings, api, notify } = useApp();
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl);
  const [action, setAction] = useState<'signin' | 'connect' | 'signout' | null>(null);
  const [adminForm, setAdminForm] = useState(false);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const auth = useAuthFlow();
  const busy = action !== null || auth.busy;
  const cache = useQueryClient();
  const navigate = useNavigate();
  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (busy || auth.isBusy()) return;
    setAction('signin');
    try {
      await auth.run(async () => {
        const signedIn = await signInToServer(baseUrl);
        await saveSettings(signedIn);
        navigate('/settings');
        notify('Signed in to TalentScout.');
        try { await connectOutreachAfterSignIn(signedIn); await cache.invalidateQueries(); }
        catch (e) { notify(e instanceof Error ? e.message : 'Signed in. Connect LinkedIn in settings to enable outreach.', 'error'); }
      });
    } catch (e) { notify(e instanceof Error ? e.message : 'Sign-in was not completed.', 'error'); }
    finally { setAction(null); }
  }
  async function signInAdmin(event: FormEvent) {
    event.preventDefault();
    if (busy || auth.isBusy()) return;
    setAction('signin');
    try {
      const signedIn = await signInAsAdministrator(baseUrl, login, password);
      setPassword('');
      await saveSettings(signedIn);
      navigate('/admin');
      notify('Signed in to TalentScout.');
    } catch (e) { notify(e instanceof Error ? e.message : 'Sign-in was not completed.', 'error'); }
    finally { setAction(null); }
  }
  async function signOut() {
    if (busy || auth.isBusy()) return;
    setAction('signout');
    try { await api('/api/auth/logout', 'POST', {}); }
    catch { notify('Signed out on this device. Server logout could not be confirmed.', 'error'); }
    finally {
      await saveSettings({ ...settings, apiKey: '', sessionToken: undefined, user: undefined, mode: 'live' });
      setAction(null);
    }
  }
  return <section className="panel settings-panel authentication-panel">
    <div className="section-title"><Linkedin size={21}/><h2>{t('TalentScout account')}</h2></div>
    {settings.sessionToken && settings.user ? <div className="form-stack">
      <strong>{settings.user.name}</strong>
      {settings.user.email && <span className="field-hint">{settings.user.email}</span>}
      {apiAddressEditable() && <span className="field-hint">{settings.baseUrl}</span>}
      <Button variant="secondary" disabled={busy} loading={action === 'signout'} onClick={() => void signOut()}><LogOut size={16}/>{t('Sign out')}</Button>
    </div> : adminForm ? <form className="form-stack" onSubmit={signInAdmin}>
      {apiAddressEditable() && <label>{t('API address')}<input aria-label={t('API address')} value={baseUrl} disabled={busy} onChange={e => setBaseUrl(e.target.value)} autoComplete="url" /></label>}
      <label>{t('Login')}<input aria-label={t('Login')} value={login} disabled={busy} onChange={e => setLogin(e.target.value)} autoComplete="username" required /></label>
      <label>{t('Password')}<input aria-label={t('Password')} type="password" value={password} disabled={busy} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required /></label>
      <Button type="submit" disabled={busy} loading={action === 'signin'}><KeyRound size={17}/>{t('Sign in as administrator')}</Button>
      <button type="button" className="text-button" disabled={busy} onClick={() => setAdminForm(false)}>{t('Sign in with LinkedIn')}</button>
    </form> : <form className="form-stack" onSubmit={signIn}>
      {apiAddressEditable() && <label>{t('API address')}<input aria-label={t('API address')} value={baseUrl} disabled={busy} onChange={e => setBaseUrl(e.target.value)} autoComplete="url" /></label>}
      <Button type="submit" variant="info" disabled={busy} loading={action === 'signin' || auth.busy}><Linkedin size={18}/>{t(action === 'signin' || auth.busy ? 'Signing in…' : 'Sign in with LinkedIn')}</Button>
      <p className="field-hint">{t('After sign-in, connect LinkedIn for outreach. Each account has its own workspace.')}</p>
      <button type="button" className="text-button" disabled={busy} onClick={() => setAdminForm(true)}>{t('Administrator sign-in')}</button>
    </form>}
  </section>;
}
export function ConnectLinkedInPage() {
  const { settings, saveSettings, api, notify } = useApp();
  const [action, setAction] = useState<'signin' | 'connect' | 'signout' | null>(null);
  const auth = useAuthFlow();
  const busy = action !== null || auth.busy;
  const cache = useQueryClient();
  async function connect() {
    if (busy || auth.isBusy()) return;
    setAction('connect');
    try {
      await auth.run(async () => {
        await connectOutreachAfterSignIn(settings);
        await cache.invalidateQueries();
        notify('LinkedIn connected.');
      });
    } catch (e) { notify(e instanceof Error ? e.message : 'Could not connect account.', 'error'); }
    finally { setAction(null); }
  }
  async function signOut() {
    if (busy || auth.isBusy()) return;
    setAction('signout');
    try { await api('/api/auth/logout', 'POST', {}); } catch {  }
    finally {
      await saveSettings({ ...settings, apiKey: '', sessionToken: undefined, user: undefined, mode: 'live' });
      setAction(null);
    }
  }
  return <div className="signin-page"><PageHeading title="TalentScout"/>
    <section className="panel settings-panel authentication-panel">
      <div className="section-title"><Linkedin size={21}/><h2>{t('Connect LinkedIn to continue')}</h2></div>
      <div className="form-stack">
        {settings.user && <strong>{settings.user.name}</strong>}
        <p className="field-hint">{t('TalentScout sends messages from your LinkedIn account through Unipile. Connect it to open your workspace.')}</p>
        <Button variant="info" disabled={busy} loading={action === 'connect' || auth.busy} onClick={() => void connect()}><Linkedin size={18}/>{t(action === 'connect' || auth.busy ? 'Connecting…' : 'Connect LinkedIn')}</Button>
        <Button variant="secondary" disabled={busy} loading={action === 'signout'} onClick={() => void signOut()}><LogOut size={16}/>{t('Sign out')}</Button>
      </div>
    </section>
    <Toast/>
  </div>;
}

export function SignInPage() {
  return <div className="signin-page"><PageHeading title="TalentScout"/><AuthenticationPanel/><AppearanceSettings/><Toast/></div>;
}
