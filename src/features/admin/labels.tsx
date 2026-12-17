import { t } from '../../i18n';
import type { IntegrationConnection } from '../../domain/types';

export function adminActionLabel(action: string) {
  return (
    (
      {
        UserDisabled: t('Account disabled'),
        UserEnabled: t('Account enabled'),
        ConnectionDisconnected: t('Account connection disconnected'),
      } as Record<string, string>
    )[action] ?? action
  );
}

const tones = { ok: 'Active', warning: 'Paused', danger: 'Stopped', muted: 'Draft' } as const;

function Pill({ tone, label, title }: { tone: keyof typeof tones; label: string; title?: string }) {
  return (
    <span className={`badge status-${tones[tone]}`} title={title}>
      <span />
      {label}
    </span>
  );
}

export function AccessPill({
  disabledAt,
  reason,
}: {
  disabledAt: string | null;
  reason?: string | null;
}) {
  return disabledAt ? (
    <Pill tone="danger" label={t('Disabled')} title={reason ?? undefined} />
  ) : (
    <Pill tone="ok" label={t('Enabled')} />
  );
}

export function ConnectionPill({ status }: { status: IntegrationConnection['status'] | null }) {
  if (!status) return <Pill tone="muted" label={t('Not connected')} />;
  const tone = status === 'Connected' ? 'ok' : status === 'Disconnected' ? 'muted' : 'warning';
  const label = {
    Connected: t('Account active'),
    NeedsReconnect: t('Reconnect required'),
    WebhookError: t('Webhook error'),
    Disconnected: t('Account disconnected'),
  }[status];
  return <Pill tone={tone} label={label} />;
}

export function eventLabel(action: string) {
  const words = action.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
