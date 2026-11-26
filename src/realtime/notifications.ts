import { t } from '../i18n';

export interface WorkspaceNotification {
  id: string;
  type: 'SearchCompleted';
  campaignId: string;
  campaignName: string;
  count: number;
  automaticApproval: boolean;
}

export function searchCompletedMessage(
  count: number,
  automaticApproval: boolean,
  campaign: string,
) {
  if (count === 0) return t('{{campaign}}: no new candidates found.', { campaign });
  return t(
    automaticApproval
      ? '{{campaign}}: found {{count}} candidates. Suitable profiles will be approved automatically.'
      : '{{campaign}}: found {{count}} candidates. Review and approve suitable profiles.',
    { campaign, count },
  );
}
