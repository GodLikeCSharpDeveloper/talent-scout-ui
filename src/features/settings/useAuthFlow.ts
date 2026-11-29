import { useSyncExternalStore } from 'react';
import { isAuthFlowBusy, runAuthFlow, subscribeAuthFlow } from '../../platform/authFlow';

export function useAuthFlow() {
  return {
    busy: useSyncExternalStore(subscribeAuthFlow, isAuthFlowBusy, isAuthFlowBusy),
    run: runAuthFlow,
    isBusy: isAuthFlowBusy,
  };
}
