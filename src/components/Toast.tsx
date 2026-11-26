import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useApp } from '../app/context';
import { t } from '../i18n';

export function Toast() {
  const { notice, dismiss } = useApp();
  return notice ? <ToastMessage notice={notice} dismiss={dismiss} /> : null;
}

function ToastMessage({
  notice,
  dismiss,
}: {
  notice: { text: string; kind: 'success' | 'error' };
  dismiss: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (hovered || focused) return;
    const timer = setTimeout(dismiss, 5000);
    return () => clearTimeout(timer);
  }, [notice, hovered, focused, dismiss]);
  const Icon = notice.kind === 'error' ? AlertCircle : CheckCircle2;
  return (
    <div
      className={`toast ${notice.kind}`}
      role={notice.kind === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <Icon size={19} aria-hidden="true" />
      <span>{t(notice.text)}</span>
      <button className="icon-button" aria-label={t('Dismiss notification')} onClick={dismiss}>
        <X size={17} />
      </button>
    </div>
  );
}
