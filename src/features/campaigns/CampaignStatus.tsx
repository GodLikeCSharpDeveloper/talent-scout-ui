import { Activity, FilePenLine, Pause, Square } from 'lucide-react';
import type { CampaignStatus as Status } from '../../domain/types';
import { t } from '../../i18n';

const icons = { Active: Activity, Draft: FilePenLine, Paused: Pause, Stopped: Square };

export function CampaignStatus({ status }: { status: Status }) {
  const Icon = icons[status];
  return (
    <span className="campaign-status" data-status={status}>
      <Icon size={14} strokeWidth={2} aria-hidden="true" />
      {t(status)}
    </span>
  );
}
