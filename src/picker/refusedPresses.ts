import { useContext, useLayoutEffect, useReducer, useRef } from 'react';

import { SeatLayerError } from '../errors';
import { seatLayerPickerAnswerIsInFlight } from './answersInFlight';
import { projectSeatLayerPickerGAAmounts } from './generalAdmissionAmounts';
import { seatLayerPickerHoldOwnershipNotice } from './holdOwnership';
import { seatLayerPickerLimitToast } from './pageMessages';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { SeatLayerPickerPlacesPartContext } from './placesPart';
import { seatLayerPickerSeatsOfCard } from './seatConfirmationState';
import { seatLayerSalesClosedWords } from './salesClosed';
import { seatLayerPickerTicketsOfLimit } from './suites';
import type { SeatLayerToastRequest } from './toastQueue';
import { useSeatLayerWaitingLineSpeaks } from './waitingLineHooks';

/** The presses on the map that no card can answer: they are given back, and a message says why. */

type Say = (toast: SeatLayerToastRequest) => void;
type Press = Readonly<{ areaId?: string; clickEpoch?: number }> | null | undefined;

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
  const part = useContext(SeatLayerPickerPlacesPartContext);
  useLayoutEffect(() => {
    if (!click || state === 'answering') return;
    const refusal = seatLayerPickerAreaRefusal(scope, click.areaId);
    if (refusal === undefined) return;
    scope.controller.clearGACandidate?.(click.clickEpoch);
    if (state !== 'told') part?.say(refusal);
  }, [click, part, scope, state]);
}

function closedSaleToast({ snapshot, strings }: SeatLayerPickerScopeValue): SeatLayerToastRequest {
  return { message: seatLayerSalesClosedWords(snapshot, strings).toast, tone: 'warning' };
}

/**
 * Gives every press on the map back while sales are closed, and says whether
 * they are. The page selects a seat before the picker hears of it, so what
 * comes into the selection now goes out again, and so does a seat whose card
 * was still asking when sales closed. The rest of the cart stays, and a hold.
 *
 * Not while a waiting line speaks: that sale has not opened yet, and the buyer
 * chooses for their turn.
 */
export function useSeatLayerPickerClosedSale(scope: SeatLayerPickerScopeValue, area: Press, say: Say): boolean {
  const { controller, pendingSeat, snapshot } = scope;
  const lineSpeaks = useSeatLayerWaitingLineSpeaks(controller);
  const closed = scope.isReady && !scope.readOnly && !lineSpeaks && snapshot?.event.salesClosed === true;
  const latest = useRef({ say, scope });
  latest.current = { say, scope };
  const cart = useRef({ held: false, returning: new Set<string>(), session: '', stays: new Set<string>() });
  const [returned, answered] = useReducer((count: number) => count + 1, 0);

  useLayoutEffect(() => {
    if (!closed || !area) return;
    if (area.clickEpoch !== undefined) controller.clearGACandidate?.(area.clickEpoch);
    latest.current.say(closedSaleToast(latest.current.scope));
  }, [area, closed, controller]);

  useLayoutEffect(() => {
    // While the picker itself is at work on the cart, a seat may be out of it for a moment.
    if (snapshot === undefined || scope.isBusy) return;
    const session = `${scope.sessionId}:${snapshot.sessionId}`;
    // A stand-in for the page need not carry every part of a snapshot.
    const { cartLines = [], selection = [] } = snapshot;
    const held = snapshot.hold?.active === true;
    const labels = selection.map(({ label }) => label);
    const asked = pendingSeat === null ? [] : seatLayerPickerSeatsOfCard(snapshot, pendingSeat as never).map(({ label }) => label);
    const { current } = cart;
    if (current.session !== session) Object.assign(current, { held: false, returning: new Set(), session, stays: new Set(labels) });
    // Seats that a hold arrives with were chosen before.
    if (held && !current.held) current.stays = new Set(labels);
    current.held = held;
    if (!closed) {
      current.stays = new Set(labels.filter((label) => !asked.includes(label)));
      return;
    }
    for (const label of current.stays) if (!labels.includes(label)) current.stays.delete(label);
    for (const label of current.returning) if (!labels.includes(label)) current.returning.delete(label);
    for (const line of cartLines) if (line.held === true && line.label) current.stays.add(line.label);
    for (const seat of selection) if (seat.status === 'held') current.stays.add(seat.label);
    if (seatLayerPickerAnswerIsInFlight(controller)) for (const label of asked) current.stays.add(label);
    // A seat that is in the cart for good has no card to answer it.
    else if (asked.some((label) => current.stays.has(label))) scope.confirmPending();
    const back = labels.filter((label) => !current.stays.has(label) && !current.returning.has(label));
    if (back.length === 0) return;
    for (const label of back) current.returning.add(label);
    latest.current.say(closedSaleToast(scope));
    void controller.deselectObjects(back).catch((error: unknown) => {
      latest.current.scope.reportError(error);
      return undefined;
    }).then((after) => {
      if (cart.current.session !== session) return;
      // What the page keeps all the same is not asked for again.
      const left = (after ?? controller.getSnapshot())?.selection.map(({ label }) => label) ?? [];
      for (const label of back) if (cart.current.returning.delete(label) && left.includes(label)) cart.current.stays.add(label);
      answered();
    });
  }, [closed, controller, pendingSeat, returned, scope, snapshot]);
  return closed;
}
