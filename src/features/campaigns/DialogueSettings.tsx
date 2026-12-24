import { t } from '../../i18n';
import { Toggle } from '../../components/ui';

export const MAX_DIALOGUE_REPLIES = 20;

export function DialogueSettings({
  enabled,
  onEnabledChange,
  replyLimit,
  onReplyLimitChange,
  disabled = false,
}: {
  enabled: boolean;
  onEnabledChange: (value: boolean) => void;
  replyLimit: number;
  onReplyLimitChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <>
      <Toggle
        checked={enabled}
        onChange={onEnabledChange}
        disabled={disabled}
        title={t('AI conversation')}
        description={t(
          'AI answers candidates and sends the booking link without approval when it sees a prospect. Unclear cases are passed to you.',
        )}
      />
      {enabled && (
        <label>
          {t('Maximum AI replies per candidate') + ' '}
          <input
            type="number"
            min={1}
            max={MAX_DIALOGUE_REPLIES}
            required
            value={replyLimit || ''}
            onChange={(e) => onReplyLimitChange(Number(e.target.value))}
            disabled={disabled}
          />
        </label>
      )}
    </>
  );
}
