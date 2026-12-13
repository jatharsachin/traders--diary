import { useEffect, useReducer } from 'react';
import { useTradeStore } from '../store/useTradeStore';
import {
  assertWriteAllowed,
  canPerformAction,
  getAccessState,
  isProEntitled,
  isReadOnlyAccess,
  type SubscriptionAction,
} from '../utils/subscriptionEntitlements';

export function useEntitlements() {
  const access = useTradeStore((s) => s.access);

  const [tick, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const expiry = access?.status === 'trialing' ? access.trialEndsAt : access?.currentPeriodEnd;
    const delay = expiry ? Date.parse(expiry) - Date.now() : 0;
    if (!(delay > 0)) return;
    const timer = setTimeout(refresh, Math.min(delay + 1, 2147483647));
    return () => clearTimeout(timer);
  }, [access, tick]);
  const accessState = getAccessState(access);
  const readOnly = isReadOnlyAccess(access);
  const proEntitled = Boolean(access?.personal) || isProEntitled(access) || access?.pricing?.enforcementEnabled === false;
  return {
    access,
    accessState,
    isReadOnly: readOnly,
    canWrite: !readOnly && accessState !== 'SUSPENDED',
    isOwner: accessState === 'OWNER_LIFETIME',
    isProEntitled: proEntitled,
    canPerform: (action: SubscriptionAction) => canPerformAction(useTradeStore.getState().access, action),
    assertWrite: (action: SubscriptionAction = 'edit_trade') => assertWriteAllowed(useTradeStore.getState().access, action),
  };
}
