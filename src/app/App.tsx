import { ConnectLinkedInPage, SignInPage } from '../features/settings/Authentication';
import { useSignedInAccount } from '../api/hooks';
import { t } from '../i18n';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  FlaskConical,
  LayoutDashboard,
  Settings2,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { useApp } from './context';
import { LiveStatus } from '../realtime/Realtime';
import { useTranslation } from 'react-i18next';
import { Dashboard } from '../features/dashboard/Dashboard';
import { CampaignsPage, CampaignPage } from '../features/campaigns/Campaigns';
import { CandidatesPage } from '../features/candidates/Candidates';
import { InterviewsPage } from '../features/interviews/Interviews';
import { SettingsPage } from '../features/settings/Settings';
import { AccountRestrictionBanner } from '../features/settings/AccountRestrictionBanner';
import { Toast } from '../components/Toast';
import { AdminPage } from '../features/admin/AdminPage';
import { AdminUserPage } from '../features/admin/AdminUserPage';
const links = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/campaigns', label: 'Campaigns', icon: BriefcaseBusiness },
  { to: '/candidates', label: 'Candidates', icon: UsersRound },
  { to: '/interviews', label: 'Interviews', icon: CalendarDays },
];
export function App() {
  const { settings } = useApp();
  useTranslation();
  const location = useLocation();
  const section = [
    ...links,
    { to: '/admin', label: t('Administration') },
    { to: '/settings', label: t('Settings') },
  ].find((l) => (l.to === '/' ? location.pathname === '/' : location.pathname.startsWith(l.to)));
  const account = useSignedInAccount();
  const isAdmin =
    settings.mode === 'live' && !!settings.sessionToken && settings.user?.isAdmin === true;
  const navigation = isAdmin
    ? [{ to: '/admin', label: 'Administration', icon: ShieldCheck, end: false }]
    : links;
  if (settings.mode === 'live' && !settings.sessionToken) return <SignInPage />;
  if (!isAdmin && settings.mode === 'live' && account.data?.linkedInConnected === false)
    return <ConnectLinkedInPage />;
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <img src="./brand.svg" alt="" />
          <span>
            talent<span className="brand-light">scout</span>
          </span>
        </NavLink>
        <div className="workspace">
          <span className="workspace-icon">T</span>
          <div>
            <strong>{t('Workspace') + ' '}</strong>
            <small>
              {isAdmin ? t('Administrator') : (settings.user?.name ?? t('Recruiter workspace'))}
            </small>
          </div>
          <span className="workspace-dot" />
        </div>
        <span className="nav-label">{t('WORKSPACE') + ' '}</span>
        <nav aria-label={t('Main navigation')}>
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={19} />
              {t(label)}
              {to === '/campaigns' && <span className="nav-pill">AI</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink to="/settings" className="nav-link">
            <Settings2 size={19} />
            {t('Settings') + ' '}
          </NavLink>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            {t('Workspace')} <ChevronRight size={13} />
            <strong>{t(section?.label ?? 'Campaign')}</strong>
          </div>
          <div className="topbar-right">
            {!isAdmin && <LiveStatus />}
            <span className="topbar-divider" />
            <NavLink to="/settings" className="mini-avatar" aria-label={t('Account settings')}>
              {settings.user?.name?.slice(0, 1) ?? 'T'}
            </NavLink>
          </div>
        </header>
        {settings.mode === 'demo' && (
          <div className="demo-banner">
            <FlaskConical size={14} />
            <span>{t('Demo mode · sample data, no API requests') + ' '}</span>
            <NavLink to="/settings">
              {t('Connect server') + ' '}
              <ArrowUpRight size={13} />
            </NavLink>
          </div>
        )}
        <main>
          {!isAdmin && <AccountRestrictionBanner />}
          {isAdmin ? (
            <Routes>
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/admin/users/:id" element={<AdminUserPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          ) : (
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/campaigns" element={<CampaignsPage />} />
              <Route path="/campaigns/:id" element={<CampaignPage />} />
              <Route path="/candidates" element={<CandidatesPage />} />
              <Route path="/interviews" element={<InterviewsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>
      </div>
      <Toast />
    </div>
  );
}
