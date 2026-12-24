import { useLayoutEffect, useRef } from 'react';

import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';

/**
 * Answers a selected seat that no card and no prompt asks about, so it counts
 * as chosen. `candidate` names that seat.
 */
export function useSeatLayerPickerRetirePendingSeat(
  scope: Pick<SeatLayerPickerScopeValue, 'confirmPending'>,
  retire: boolean,
  candidate: string | undefined,
): void {
  const retired = useRef<string | undefined>(undefined);
  const { confirmPending } = scope;
  useLayoutEffect(() => {
    if (!retire || candidate === undefined || retired.current === candidate) return;
    retired.current = candidate;
    confirmPending();
  }, [candidate, confirmPending, retire]);
  useLayoutEffect(() => {
    if (!retire) retired.current = undefined;
  }, [retire]);
}
