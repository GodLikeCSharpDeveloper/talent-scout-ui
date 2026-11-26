import { Radio, WifiOff, LoaderCircle, FlaskConical, KeyRound } from 'lucide-react';

type State = 'connected' | 'offline' | 'connecting' | 'reconnecting' | 'key-required' | 'demo';
export function ConnectionBadge({ state, label }: { state: State; label: string }) {
  const waiting = state === 'connecting' || state === 'reconnecting';
  const Icon = waiting
    ? LoaderCircle
    : state === 'connected'
      ? Radio
      : state === 'demo'
        ? FlaskConical
        : state === 'key-required'
          ? KeyRound
          : WifiOff;
  return (
    <span className={`connection-pill ${state}`}>
      <Icon size={14} className={waiting ? 'spin' : undefined} aria-hidden="true" />
      {label}
    </span>
  );
}
