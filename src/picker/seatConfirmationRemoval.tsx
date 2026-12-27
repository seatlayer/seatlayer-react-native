import React from 'react';

import { seatLayerSeatViewThumbnailCapability } from '../bridge/protocol';
import type { SelectedSeat } from '../types';
import { useSeatLayerPickerHeldCard, type SeatLayerPickerHeldCard } from './cardPresence';
import { SeatLayerPickerBuyerAssetLoader } from './buyerAssetLoader';
import type { SeatLayerPickerSeatConfidence, SeatLayerPickerSelectedSeat } from './models';
import { seatLayerPickerSeatIdentity } from './pendingConfirmationState';
import {
  seatLayerPickerSeatRemovalStoreFor, useSeatLayerPickerSeatRemoval,
  type SeatLayerPickerConfirmCardMode, type SeatLayerPickerSeatRetapPolicy,
} from './seatRetap';
import {
  inspectionActions,
  type SeatLayerPickerConfirmationAction, type SeatLayerPickerConfirmationActions,
  type SeatLayerPickerConfirmationModel,
} from './seatConfirmationState';
import { useSeatLayerPickerSeatsAsked } from './seatsAsked';
import { seatLayerSoldTogether } from './seatsTogether';
import { seatLayerPickerPartyVaries, useSeatLayerPickerTableParty } from './tableParty';
import { useSeatLayerPickerScope, type SeatLayerPickerScopeValue } from './SeatLayerPickerScope';

/**
 * §3.8.4a — the remove question, and the evidence both questions draw from.
 *
 * The remove card is the SAME card: same box, same placement, same spotlight
 * glass, same lines and view. Only the primary answer changes, so it is
 * modelled as one more mode of the confirmation model rather than as a card of
 * its own.
 */

export interface SeatLayerPickerConfirmCardModel extends SeatLayerPickerConfirmationModel {
  readonly mode: SeatLayerPickerConfirmCardMode;
  /** Keeps the table in the cart for the guests the card has now; undefined where there is no choice. */
  readonly change?: () => void;
}

/** The add question, as the card sees it. */
export function seatLayerPickerConfirmCardModel(
  model: SeatLayerPickerConfirmationModel,
): SeatLayerPickerConfirmCardModel {
  return Object.freeze({ ...model, mode: 'add' as const });
}

export interface SeatLayerPickerSeatEvidence {
  readonly assetLoader: SeatLayerPickerBuyerAssetLoader | undefined;
  /** The authored photograph's reference, on `seat-view-thumbnail-v1` only. */
  readonly photoReference: string | undefined;
  /** Metres to the stage, already rounded the way the runtime prints it. */
  readonly sightlineMetres: number | undefined;
  /** What the 3D model of this seat is based on (§3.8.7). */
  readonly confidence: SeatLayerPickerSeatConfidence | undefined;
}

const loaders = new WeakMap<object, { key: string; loader: SeatLayerPickerBuyerAssetLoader }>();

/**
 * Whether the bundle speaks the seat-view fields at all. Read off the
 * handshake, not off the snapshot: a runtime that predates them simply omits
 * them, and the card is then the card it was before this existed.
 */
export function seatLayerPickerSupportsSeatViewThumbnails(scope: SeatLayerPickerScopeValue): boolean {
  try {
    return scope.controller.mapController.supportsPickerCapability(seatLayerSeatViewThumbnailCapability);
  } catch { return false; }
}

/** One session-scoped transport per controller, bound to the picker's event. */
export function seatLayerPickerAssetLoaderFor(
  scope: SeatLayerPickerScopeValue,
): SeatLayerPickerBuyerAssetLoader | undefined {
  const event = scope.configuration?.event;
  if (typeof event !== 'string' || event.length === 0) return undefined;
  const key = `${scope.sessionId}:${event}`;
  const held = loaders.get(scope.controller);
  if (held !== undefined && held.key === key) return held.loader;
  held?.loader.clear();
  const loader = SeatLayerPickerBuyerAssetLoader.fromConfiguration(scope.configuration);
  loaders.set(scope.controller, { key, loader });
  return loader;
}

/** What the card may say about one seat beyond its own identity. */
export function useSeatLayerPickerSeatEvidence(
  scope: SeatLayerPickerScopeValue,
  seat: SelectedSeat,
): SeatLayerPickerSeatEvidence {
  const supported = seatLayerPickerSupportsSeatViewThumbnails(scope);
  const evidence = seat as SeatLayerPickerSelectedSeat;
  const reference = supported ? evidence.seatViewThumb?.reference : undefined;
  const metres = supported ? evidence.sightlineMetres : undefined;
  const loader = React.useMemo(
    () => supported ? seatLayerPickerAssetLoaderFor(scope) : undefined,
    [scope.configuration, scope.controller, scope.sessionId, supported],
  );
  const confidence = supported ? evidence.seatViewConfidence : undefined;
  return React.useMemo(() => Object.freeze({
    assetLoader: loader,
    confidence,
    photoReference: typeof reference === 'string' && reference.length > 0 ? reference : undefined,
    sightlineMetres: typeof metres === 'number' && Number.isFinite(metres) ? metres : undefined,
  }), [confidence, loader, metres, reference]);
}

/**
 * The remove question, or `undefined` when there is none.
 *
 * Cancel, the outside tap, the drag and the back gesture all leave the seat
 * where it is; only the primary takes it back out, down the same path the
 * cart's ✕ uses (`picker.removeCartLine`).
 */
export function seatLayerPickerRemovalPolicy(
  scope: SeatLayerPickerScopeValue,
): SeatLayerPickerSeatRetapPolicy {
  const pending = scope.pendingSeat;
  return Object.freeze({
    hasPendingAdd: pending !== null,
    holdActive: scope.snapshot?.hold?.active === true,
    pendingSeatIdentity: pending === null ? null : seatLayerPickerSeatIdentity(pending),
    readOnly: scope.readOnly,
  });
}

/** Raises the card about a seat of the cart from beside the map, as a press on the seat does. */
export function seatLayerPickerAskAgain(scope: SeatLayerPickerScopeValue, seat: SelectedSeat): void {
  seatLayerPickerSeatRemovalStoreFor(
    scope.controller, seatLayerPickerRemovalSessionKey(scope), seatLayerPickerRemovalPolicy(scope),
  ).store.ask(seat);
}

/**
 * Whether a seat card is ASKING right now — either question.
 *
 * The one boolean the rest of the chrome turns on while a card is up: the
 * sheet hides its handle (§3.9 — the drawer handle over a card reads as a
 * second thing to press while the card is the only question on screen), the
 * map's disc column fades (§3.5), the anchors stop taking presses and the
 * cart sheet goes inert (§3.8.1). It is deliberately ONE value: two surfaces
 * deciding separately what "a card is up" means is how the bottom-centre
 * region ended up above the card while the sheet still thought it was live.
 *
 * The bottom-centre toast region is the ONE exception and does not read this:
 * it comes forward at full opacity above the card, press-through, because it
 * carries the reply to the tap.
 */
export function seatLayerPickerCardAsking(
  scope: Readonly<{ pendingSeat: unknown }>,
  seatAwaitingRemoval: unknown,
): boolean {
  return (scope.pendingSeat ?? null) !== null || (seatAwaitingRemoval ?? null) !== null;
}

/** The session key the remove question is held under. */
export function seatLayerPickerRemovalSessionKey(scope: SeatLayerPickerScopeValue): string {
  return `${scope.sessionId}:${scope.snapshot?.sessionId ?? ''}`;
}

/**
 * Whether a remove card is up, for a reader that draws nothing itself — the
 * layout's spotlight glass and its map-gesture gate both turn on it.
 *
 * @deprecated Internal; goes away in 2.0.
 */
export function useSeatLayerPickerSeatRemovalSeat(): SelectedSeat | null {
  const scope = useSeatLayerPickerScope();
  const removal = useSeatLayerPickerSeatRemoval(
    scope.controller,
    seatLayerPickerRemovalPolicy(scope),
    scope.snapshot?.selection ?? emptySelection,
    seatLayerPickerRemovalSessionKey(scope),
  );
  return scope.pendingSeat === null ? removal.seatAwaitingRemoval : null;
}

/** Shares the remove question between the cards that ask it. */
export function SeatLayerPickerRemovalState(props: SeatLayerPickerConfirmationActions & {
  readonly children: (model: SeatLayerPickerConfirmCardModel) => React.ReactElement;
}): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const session = seatLayerPickerRemovalSessionKey(scope);
  const removal = useSeatLayerPickerSeatRemoval(
    scope.controller,
    seatLayerPickerRemovalPolicy(scope),
    scope.snapshot?.selection ?? emptySelection,
    session,
  );
  const seat = scope.pendingSeat === null ? removal.seatAwaitingRemoval : null;
  const card = useSeatLayerPickerHeldCard<SelectedSeat>({ id: seat?.label, live: seat ?? undefined, session });
  if (card === undefined) return null;
  return <RemovalSession
    card={card} dismiss={removal.dismissSeatRemoval} key={`${session}:${seatLayerPickerSeatIdentity(card.value) ?? ''}`}
    props={props} scope={scope}
  />;
}

function RemovalSession({ card, dismiss, props, scope }: Readonly<{
  card: SeatLayerPickerHeldCard<SelectedSeat>;
  dismiss: () => void;
  props: SeatLayerPickerConfirmationActions & { readonly children: (model: SeatLayerPickerConfirmCardModel) => React.ReactElement };
  scope: SeatLayerPickerScopeValue;
}>): React.ReactElement {
  const { leaving, value: seat } = card;
  const [removing, setRemoving] = React.useState(false);
  const removingRef = React.useRef(false);
  const propsRef = React.useRef(props);
  propsRef.current = props;
  const run = (action: SeatLayerPickerConfirmationAction) => {
    if (leaving || removingRef.current) return;
    // Read before the seat goes.
    const removed = action === 'confirm' ? leavingWith(seat, scope.snapshot?.selection) : undefined;
    const observe = () => {
      try {
        void Promise.resolve(propsRef.current.onAction?.(Object.freeze({
          action, seat: seat as never, ...(removed === undefined ? {} : { removed: removed as never }),
        }))).catch(() => undefined);
      } catch { /* observational */ }
    };
    if (action === 'cancel') { dismiss(); observe(); return; }
    if (action === 'confirm') {
      removingRef.current = true;
      setRemoving(true);
      // One line of a whole suite gives back all of it, and its hold with it.
      void scope.controller.removeCartLine(seat.label)
        .then(() => { dismiss(); observe(); })
        .catch((error: unknown) => { try { scope.reportError(error); } catch { /* contained */ } })
        .finally(() => { removingRef.current = false; setRemoving(false); });
      return;
    }
    if (action === 'venue3d') void scope.controller.setBuyerView('venue3d', { flyToSeatId: seat.id }).catch(() => undefined);
    if (action === 'seatView') void scope.controller.openSeatView(seat.id).catch(() => undefined);
    observe();
  };
  const inspection = React.useMemo(
    () => inspectionActions(scope, props),
    [props.show3D, props.showSeatView, scope.controller, scope.snapshot],
  );
  const table = useSeatLayerPickerTableParty(scope, seat, {
    had: scope.snapshot?.cartLines?.find((line) => line.label === seat.label)?.quantity ?? seat.quantity,
    still: () => leaving || removingRef.current,
  });
  const party = props.asksForGuests === false ? undefined : table;
  // The page marks the seat the buyer is asked to give back as well.
  useSeatLayerPickerSeatsAsked(scope.controller, seat.id, undefined, !leaving, party?.guests);
  const change = party === undefined || !seatLayerPickerPartyVaries(party) ? undefined : () => {
    if (leaving || removingRef.current) return;
    if (party.guests === party.had) { dismiss(); return; }
    removingRef.current = true;
    setRemoving(true);
    void scope.controller.setTableQuantity(seat.label, party.guests)
      .then(dismiss)
      .catch((error: unknown) => { try { scope.reportError(error); } catch { /* contained */ } })
      .finally(() => { removingRef.current = false; setRemoving(false); });
  };
  const answering = leaving || removing;
  return props.children(Object.freeze({
    added: false,
    answering,
    busy: scope.isBusy || answering,
    candidate: undefined,
    change,
    inspection,
    mode: 'remove' as const,
    observedSeat: seat as never,
    party,
    presence: card,
    run,
    scope,
    seat,
    seats: seatLayerSoldTogether(scope.snapshot?.selection ?? emptySelection, seat),
    setTierId: noTier,
    tierId: undefined,
    together: undefined,
  }));
}

/** The seats that leave the cart with this one: those of its suite, or those sold only with it. */
function leavingWith(
  seat: SelectedSeat, selection: readonly SelectedSeat[] = emptySelection,
): readonly SelectedSeat[] {
  const suite = seat.suite?.id;
  if (suite === undefined) return Object.freeze(seatLayerSoldTogether(selection, seat).slice());
  return Object.freeze([seat, ...selection.filter((one) => one.suite?.id === suite && one.label !== seat.label)]);
}

const emptySelection: readonly SelectedSeat[] = Object.freeze([]);
const noTier: React.Dispatch<React.SetStateAction<string | null | undefined>> = () => undefined;
