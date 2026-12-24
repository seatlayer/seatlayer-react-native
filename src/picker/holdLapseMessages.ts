import { useEffect, useRef } from 'react';

import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { seatLayerPickerHoldLapseNews, seatLayerPickerToastRequest } from './toastBridge';
import type { SeatLayerToastRequest } from './toastQueue';

/**
 * §3.12 — tells of a lapsed hold once, as a message fed by the buyer-state
 * machine's own payloads. `reselectLapsedSeats` is the only recovery there is.
 */
export function useSeatLayerPickerHoldLapseMessages(
  scope: SeatLayerPickerScopeValue,
  show: (request: SeatLayerToastRequest) => void,
): void {
  const told = useRef<string | undefined>(undefined);
  useEffect(() => {
    const news = seatLayerPickerHoldLapseNews(scope.holdLapse, scope.holdLapsed, scope.strings.locale);
    if (news === undefined) { told.current = undefined; return; }
    if (told.current === news.key) return;
    told.current = news.key;
    show(seatLayerPickerToastRequest(news, scope));
  }, [scope.holdLapse, scope.holdLapsed, scope.strings, show]);
}
