import { useEffect, useRef } from 'react';

import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import type { SeatLayerToastRequest } from './toastQueue';

/** The most tickets of one order, in words; undefined without a usable number. */
export function seatLayerPickerLimitWords(
  maxSelection: number | undefined,
  strings: SeatLayerPickerScopeValue['strings'],
): string | undefined {
  if (maxSelection === undefined || !Number.isInteger(maxSelection) || maxSelection < 1) return undefined;
  return maxSelection === 1
    ? strings.translate('maxOneTicketForOrder')
    : strings.translate('maxTicketsForOrder', { count: maxSelection, values: { count: maxSelection } });
}

/**
 * What a tap past the order's ticket limit says. The page selects nothing and
 * reports the limit; without a usable number there is nothing to say.
 */
export function seatLayerPickerLimitToast(
  maxSelection: number,
  strings: SeatLayerPickerScopeValue['strings'],
): SeatLayerToastRequest | undefined {
  const message = seatLayerPickerLimitWords(maxSelection, strings);
  return message === undefined ? undefined : { message, tone: 'warning' };
}

/**
 * The page's own news, in the picker's toast: a tap past the ticket limit
 * (§3.13.16) and the messages it writes for the buyer (§3.13.15). A good one,
 * such as the buyer's turn, is felt too: the phone may be lying on a table.
 */
export function useSeatLayerPickerPageMessages(
  scope: SeatLayerPickerScopeValue,
  show: (request: SeatLayerToastRequest) => void,
): void {
  const latest = useRef({ scope, show });
  latest.current = { scope, show };
  const { controller } = scope;
  useEffect(() => {
    const offLimit = controller.mapController.on?.('selectionLimit', (maxSelection) => {
      const toast = seatLayerPickerLimitToast(maxSelection, latest.current.scope.strings);
      if (toast !== undefined) latest.current.show(toast);
    });
    const offNotice = controller.subscribeNotice?.(({ message, tone }) => {
      latest.current.show({ message, tone });
      if (tone === 'success') latest.current.scope.emitHaptic('holdCreated');
    });
    return () => {
      offLimit?.();
      offNotice?.();
    };
  }, [controller]);
}
