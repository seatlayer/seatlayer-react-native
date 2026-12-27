import { useEffect, useRef } from 'react';

import type { SeatLayerPickerStringResolver } from './locale';
import type { SeatLayerPickerSnapshot } from './models';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import type { SeatLayerToastRequest } from './toastQueue';

/**
 * What the picker says about an event whose tickets can not be bought now: one
 * reason, in the same words in every place.
 */
export interface SeatLayerSalesClosedWords {
  /** The cart's own line, and the statement's bold one. */
  readonly title: string;
  /** The line under it, when there is something to add. */
  readonly sentence?: string;
  /** The header's short words. */
  readonly pill: string;
  /** The checkout button's words, while it can not be pressed. */
  readonly button: string;
  /** Said once, when the sale closes while the picker is open. */
  readonly toast: string;
  /** Said about a press that is given back. The sale may have closed long before it. */
  readonly press: string;
}

/** Reads the reason from the event. `held` is the number of tickets the buyer holds. */
export function seatLayerSalesClosedWords(
  snapshot: Pick<SeatLayerPickerSnapshot, 'event' | 'hold'> | undefined,
  strings: Pick<SeatLayerPickerStringResolver, 'translate'>,
  held = 0,
): SeatLayerSalesClosedWords {
  const event = snapshot?.event;
  switch (event?.salesState) {
    case 'setup':
    case 'testable': {
      const title = strings.translate('salesNotOpenPill');
      const sentence = strings.translate('salesNotOpenCopy');
      return { title, sentence, pill: title, button: title, toast: sentence, press: sentence };
    }
    case 'paused':
    case 'live': {
      const sentence = snapshot?.hold.active === true && held > 0
        ? strings.translate('salesCloseHeld', { count: held, values: { count: held } })
        : event.venueSelling === true ? strings.translate('salesCloseVenue') : undefined;
      return {
        title: strings.translate('salesCloseTitle'),
        ...(sentence === undefined ? {} : { sentence }),
        pill: strings.translate('salesClosedPill'),
        button: strings.translate('salesClosedCta'),
        toast: strings.translate('salesCloseSwitch'),
        press: strings.translate('salesCloseTap'),
      };
    }
    case 'ended': {
      // The event's own date stands under the title and says when.
      const title = strings.translate('eventEndedTitle');
      return {
        title, pill: title,
        button: strings.translate('salesClosedCta'),
        toast: strings.translate('eventEndedToast'),
        press: strings.translate('eventEndedToast'),
      };
    }
    default:
      return {
        title: strings.translate('salesClosed'),
        sentence: strings.translate('salesClosedCopy'),
        pill: strings.translate('salesClosedPill'),
        button: strings.translate('salesClosedCta'),
        toast: strings.translate('salesClosedToast'),
        press: strings.translate('salesClosedToast'),
      };
  }
}

/**
 * Whether there is nothing left to buy or to pay for. Seats held before online
 * sales closed can still be paid for; after the event they can not.
 */
export function seatLayerClosedForThisBuyer(
  snapshot: Pick<SeatLayerPickerSnapshot, 'event' | 'hold'> | undefined,
): boolean {
  return snapshot?.event.salesClosed === true &&
    (snapshot.hold.active !== true || snapshot.event.salesState === 'ended');
}

/** Tells once that the sale closed while the picker was open. */
export function useSeatLayerPickerSalesClosedMessages(
  scope: SeatLayerPickerScopeValue,
  lineSpeaks: boolean,
  show: (request: SeatLayerToastRequest) => void,
): void {
  const closed = scope.snapshot?.event.salesClosed;
  const before = useRef<boolean | undefined>(undefined);
  const latest = useRef({ lineSpeaks, scope, show });
  latest.current = { lineSpeaks, scope, show };
  useEffect(() => {
    const now = latest.current;
    // Not while a waiting line speaks: that sale has not opened yet.
    if (closed === true && before.current === false && !now.lineSpeaks) {
      now.show({
        message: seatLayerSalesClosedWords(now.scope.snapshot, now.scope.strings).toast,
        tone: 'warning',
      });
    }
    before.current = closed;
  }, [closed]);
}
