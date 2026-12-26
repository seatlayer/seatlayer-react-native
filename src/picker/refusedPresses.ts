import { createContext, useContext, useLayoutEffect } from 'react';

import { SeatLayerError } from '../errors';
import { projectSeatLayerPickerGAAmounts } from './generalAdmissionAmounts';
import { seatLayerPickerHoldOwnershipNotice } from './holdOwnership';
import { seatLayerPickerLimitToast } from './pageMessages';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { seatLayerPickerTicketsOfLimit } from './suites';
import type { SeatLayerToastRequest } from './toastQueue';

/** The presses on the map that no card can answer: they are given back, and a message says why. */

type Say = (toast: SeatLayerToastRequest) => void;

/** Says it in the ready-made picker. A layout of the app's own has no messages of the picker. */
export const SeatLayerPickerRefusalContext = createContext<Say | undefined>(undefined);

/** Why nothing of a standing area can be had; undefined where something can, and where that is not known. */
export function seatLayerPickerAreaRefusal(
  { controller, isBusy, isReady, readOnly, strings }: SeatLayerPickerScopeValue, areaId: string,
): SeatLayerToastRequest | undefined {
  const snapshot = controller.getSnapshot();
  const area = snapshot?.generalAdmissionAreas?.find(({ id }) => id === areaId);
  if (snapshot === undefined || area === undefined || !isReady || readOnly || isBusy) return undefined;
  const wheelchair = snapshot.map.accessibilityFilter.includes('wheelchair');
  const offers = (room: number) => projectSeatLayerPickerGAAmounts(area, room, wheelchair) !== undefined;
  const soldOut: SeatLayerToastRequest = { message: strings.translate('soldOutTitle'), tone: 'warning' };
  if (!offers(Number.MAX_SAFE_INTEGER)) return soldOut;
  if (snapshot.hold.active && snapshot.hold.owner === 'host') {
    // The page would refuse it with this error, and the picker has the words for that.
    const notice = seatLayerPickerHoldOwnershipNotice(
      new SeatLayerError('hold_owned_by_host', 'The app has the hold.'), controller.getCheckoutHandoff?.(),
    );
    return { message: strings.translate(notice?.titleKey ?? 'holdAlreadyHeldTitle'), tone: 'warning' };
  }
  return offers(Math.max(0, snapshot.maxSelection - seatLayerPickerTicketsOfLimit(snapshot))) ? undefined
    : seatLayerPickerLimitToast(snapshot.maxSelection, strings) ?? soldOut;
}

/** Gives the press on a standing area back where nothing of it can be had. */
export function useSeatLayerPickerAreaRefusal(
  scope: SeatLayerPickerScopeValue,
  click: Readonly<{ areaId: string; clickEpoch: number }> | null | undefined,
  /** `answering`: the buyer's answer decides. `told`: the card has said why it failed. */
  state: 'answering' | 'told' | undefined,
): void {
  const say = useContext(SeatLayerPickerRefusalContext);
  useLayoutEffect(() => {
    if (!click || state === 'answering') return;
    const refusal = seatLayerPickerAreaRefusal(scope, click.areaId);
    if (refusal === undefined) return;
    scope.controller.clearGACandidate?.(click.clickEpoch);
    if (state !== 'told') say?.(refusal);
  }, [click, say, scope, state]);
}
