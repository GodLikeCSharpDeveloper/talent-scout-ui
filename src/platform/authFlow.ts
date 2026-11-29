let busy = false;
const listeners = new Set<() => void>();

export function subscribeAuthFlow(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function isAuthFlowBusy() { return busy; }

function setBusy(value: boolean) {
  busy = value;
  listeners.forEach(listener => listener());
}

export async function runAuthFlow<T>(operation: () => Promise<T>): Promise<T> {
  if (busy) throw new Error('Account connection is already in progress.');
  setBusy(true);
  try { return await operation(); }
  finally { setBusy(false); }
}
