import React, { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import type { SelectedSeat } from '../types';
import { seatLayerPickerAnswerBegins } from './answersInFlight';
import { useSeatLayerPickerHeldCard, type SeatLayerPickerHeldCard } from './cardPresence';
import { seatLayerPickerConfirmMotionPlan } from './confirmCardMotion';
import type { SeatLayerPickerController } from './controller';
import {
  commitSeatLayerPickerTierDecision,
  createSeatLayerPickerTierCandidate,
  type SeatLayerPickerDecisionCandidate,
  type SeatLayerPickerDecisionScope,
} from './decisionPrompts';
import type { SeatLayerPickerSelectedSeat, SeatLayerPickerSnapshot } from './models';
import { seatLayerPickerSeatIdentity } from './pendingConfirmationState';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { resolveSeatLayerSeatCardOptions, type SeatLayerSeatCardOptions } from './seatCardOptions';
import { seatLayerPickerMayAskAboutSeat } from './seatRetap';
import { useSeatLayerPickerSeatsAsked } from './seatsAsked';
import { seatLayerSoldTogether } from './seatsTogether';
import { useSeatLayerPickerScope, type SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import { useSeatLayerPickerTableParty, type SeatLayerPickerTableParty } from './tableParty';

export type SeatLayerPickerConfirmationAction = 'confirm' | 'cancel' | 'seatView' | 'venue3d';
export type SeatLayerPickerDeepReadonly<Value> = Value extends (...args: never[]) => unknown ? Value
  : Value extends readonly (infer Item)[] ? readonly SeatLayerPickerDeepReadonly<Item>[]
    : Value extends object ? { readonly [Key in keyof Value]: SeatLayerPickerDeepReadonly<Value[Key]> } : Value;

export interface SeatLayerPickerConfirmationActionEvent {
  readonly action: SeatLayerPickerConfirmationAction;
  readonly seat: SeatLayerPickerDeepReadonly<SelectedSeat>;
  /**
   * Set where the card asked whether a seat goes back: `confirm` took these out of the
   * cart, the pressed one first, with those that are sold only together with it.
   */
  readonly removed?: readonly SeatLayerPickerDeepReadonly<SelectedSeat>[];
}

export interface SeatLayerPickerConfirmationActions {
  readonly showSeatView?: boolean;
  readonly show3D?: boolean;
  /** Called once for each seat where the buyer adds several together. */
  readonly onAction?: (event: SeatLayerPickerConfirmationActionEvent) => void | Promise<void>;
  /** What the card shows, and your own words on it. The ready-made picker takes it from `options.seatCard`. */
  readonly seatCard?: SeatLayerSeatCardOptions;
  /**
   * `false` where your layout asks how many guests come to a table: the card then
   * leaves a table that is sold to a party of any size to it. Without it, the card asks.
   */
  readonly asksForGuests?: boolean;
}

/** The free seats beside the pressed one, which the same card can take. */
export interface SeatLayerPickerConfirmationTogether {
  /** How many the buyer has asked for: their own number while the page still answers. */
  readonly count: number;
  /** How many there can be. */
  readonly most: number;
  /**
   * One seat more or fewer than the newest number, which may not be drawn yet:
   * of several quick presses each one counts. Returns the number asked for, or
   * undefined where there is no such number or the card has been answered.
   */
  readonly step: (by: 1 | -1) => number | undefined;
}

export interface SeatLayerPickerConfirmationModel {
  readonly scope: SeatLayerPickerScopeValue;
  readonly seat: SelectedSeat;
  readonly observedSeat: SeatLayerPickerDeepReadonly<SelectedSeat>;
  /** Every seat the card asks about, the pressed one first. */
  readonly seats: readonly [SelectedSeat, ...SelectedSeat[]];
  /** Undefined for a seat that is sold on its own. */
  readonly together: SeatLayerPickerConfirmationTogether | undefined;
  /** The guests of a table whose party says how many come. */
  readonly party: SeatLayerPickerTableParty | undefined;
  readonly candidate: SeatLayerPickerDecisionCandidate | undefined;
  readonly tierId: string | null | undefined;
  readonly setTierId: React.Dispatch<React.SetStateAction<string | null | undefined>>;
  readonly busy: boolean;
  /** An answer given on this card is on its way. */
  readonly answering: boolean;
  /** The seats are in the cart, and the card says so before it goes. */
  readonly added: boolean;
  /** How the card comes in and goes, and whether it is on its way out. */
  readonly presence: Pick<SeatLayerPickerHeldCard<unknown>, 'leaving' | 'moves'>;
  readonly inspection: readonly Readonly<{ kind: 'seatView' | 'venue3d'; label: string }>[];
  readonly run: (action: SeatLayerPickerConfirmationAction) => void;
}

export interface SeatLayerPickerConfirmationPrice {
  readonly amount: number;
  readonly currency: string | undefined;
}

/** The price shown on a confirmation follows the buyer's pending tier choice. */
export function seatLayerPickerConfirmationPrice(
  seat: SelectedSeat,
  tierId: string | null | undefined,
): SeatLayerPickerConfirmationPrice | undefined {
  const effectiveTierId = tierId === undefined
    ? seat.tierId ?? seat.tiers?.[0]?.id
    : tierId;
  const tier = effectiveTierId == null
    ? undefined
    : seat.tiers?.find((candidate) => candidate.id === effectiveTierId);
  const amount = tier?.price ?? seat.price;
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return undefined;
  return Object.freeze({ amount, currency: tier?.currency ?? seat.currency });
}

type PendingLease = Readonly<{
  readonly controller: SeatLayerPickerController;
  readonly scopeSessionId: number;
  readonly runtimeSessionId: string;
  readonly identity: string;
  readonly key: string;
}>;
type Flight = Readonly<{ readonly key: string; readonly token: object }>;

/** What the buyer has chosen on a card that waits behind the view from its seat. */
interface CoveredChoices { readonly key: string; readonly tierId: string | null | undefined; readonly count: number; readonly guests?: number }
const coveredChoices = new WeakMap<object, CoveredChoices>();

const controllerKeys = new WeakMap<object, number>();
let controllerKeyCount = 0;
const noSeatView = () => undefined;
const noSeatViewSubscription = () => () => undefined;

/** Shares one pending-seat action workflow between compact and wide presentations. */
export function SeatLayerPickerConfirmationState(props: SeatLayerPickerConfirmationActions & {
  readonly children: (model: SeatLayerPickerConfirmationModel) => React.ReactElement;
}): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const seatView = useSyncExternalStore(
    scope.controller.subscribeSeatView ?? noSeatViewSubscription,
    scope.controller.getSeatView ?? noSeatView,
    scope.controller.getSeatView ?? noSeatView,
  );
  const candidate = currentPending(scope);
  const pending = props.asksForGuests === false && candidate?.objectType === 'table' && candidate.bookingMode === 'variable'
    ? undefined : candidate;
  const lease = useMemo(
    () => pending === undefined ? undefined : pendingLease(scope, pending),
    [scope.controller, scope.sessionId, scope.snapshot?.sessionId, pending],
  );
  // The view from this very seat covers the whole map, and the question waits
  // behind it. The 3D venue does not: a seat is asked about inside it.
  const insideSeatView = seatView?.seatId !== undefined && seatView.seatId === pending?.id;
  const card = useSeatLayerPickerHeldCard<CardQuestion>({
    cut: insideSeatView,
    id: lease?.key,
    live: pending && lease ? { lease, pending } : undefined,
    session: `${scope.sessionId}:${scope.snapshot?.sessionId ?? ''}`,
  });
  if (card === undefined) return null;
  return <Session card={card} key={card.value.lease.key} props={props} scope={scope} />;
}

interface CardQuestion { readonly lease: PendingLease; readonly pending: SelectedSeat }

function Session({ card, props, scope }: Readonly<{
  card: SeatLayerPickerHeldCard<CardQuestion>;
  props: SeatLayerPickerConfirmationActions & { readonly children: (model: SeatLayerPickerConfirmationModel) => React.ReactElement };
  scope: SeatLayerPickerScopeValue;
}>): React.ReactElement {
  const { hold, leaving, value: { lease, pending } } = card;
  const { controller } = scope;
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const [covered] = useState(() => {
    const choices = coveredChoices.get(controller);
    return choices?.key === lease.key ? choices : undefined;
  });
  const [tierId, setTierId] = useState<string | null | undefined>(covered?.tierId);
  const [added, setAdded] = useState(false);
  const [flightKey, setFlightKey] = useState<string | undefined>(undefined);
  const flightRef = useRef<Flight | undefined>(undefined);
  const waitForSeatViewRef = useRef<(() => void) | undefined>(undefined);
  const answerIsBackRef = useRef<(() => void) | undefined>(undefined);
  const activeRef = useRef(false);
  const scopeRef = useRef(scope);
  const propsRef = useRef(props);
  // The seats of an answered card stay as they were: the page has let go of them.
  const seatsRef = useRef<readonly [SelectedSeat, ...SelectedSeat[]]>([pending]);
  const seats = leaving ? seatsRef.current : seatLayerPickerSeatsOfCard(scope.snapshot, pending);
  const offersMore = resolveSeatLayerSeatCardOptions(props.seatCard).showSeatsTogether
    && controller.supportsSeatsTogether === true;
  const leftRef = useRef(leaving);
  leftRef.current = leaving;
  const party = useSeatLayerPickerTableParty(scope, seats[0], {
    first: covered?.guests, still: () => leftRef.current || flightRef.current !== undefined,
  });
  const asked = useSeatLayerPickerSeatsAsked(
    controller, pending.id, offersMore ? covered?.count ?? 1 : undefined, !leaving, party?.guests,
  );
  const beside = scope.snapshot?.together;
  const together = useRef<SeatLayerPickerConfirmationTogether | undefined>(undefined);
  if (!leaving) {
    together.current = !offersMore || beside?.seatId !== pending.id || beside.most < 2 || beside.whole ? undefined : {
      count: asked.count ?? seats.length,
      most: beside.most,
      step: (by) => {
        if (leftRef.current || flightRef.current !== undefined) return undefined;
        const now = controller.getSnapshot?.() ?? scopeRef.current.snapshot;
        const next = (asked.newest() ?? seatLayerPickerSeatsOfCard(now, pending).length) + by;
        const most = now?.together?.seatId === pending.id ? now.together.most : beside.most;
        if (next < 1 || next > most) return undefined;
        asked.ask(next);
        return next;
      },
    };
  }
  const partyRef = useRef(party);
  const choices = useRef<CoveredChoices>({ count: 1, key: lease.key, tierId });
  useLayoutEffect(() => {
    scopeRef.current = scope;
    propsRef.current = props;
    seatsRef.current = seats;
    partyRef.current = party;
    choices.current = { count: together.current?.count ?? 1, guests: party?.guests, key: lease.key, tierId };
  });
  useLayoutEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      waitForSeatViewRef.current?.();
      answerIsBackRef.current?.();
      // A buyer back from the seat finds the card as it was.
      if ((controller.getSeatView ?? noSeatView)() === undefined) coveredChoices.delete(controller);
      else coveredChoices.set(controller, choices.current);
    };
  }, [controller]);
  const candidate = useMemo(
    () => tierCandidate(scope, pending, tierEpoch(lease.key)),
    [lease.key, pending, scope.controller, scope.isBusy, scope.readOnly, scope.sessionId, scope.snapshot],
  );
  const observedSeat = useMemo(() => immutableSeat(pending), [lease.key, pending]);
  const inspection = inspectionActions(scope, props);
  const observe = (action: SeatLayerPickerConfirmationAction, seat = observedSeat) => {
    const callback = propsRef.current.onAction;
    try { void Promise.resolve(callback?.(Object.freeze({ action, seat }))).catch(() => undefined); } catch { /* observational */ }
  };
  const answer = (action: SeatLayerPickerConfirmationAction) => {
    const live = scopeRef.current;
    if (leaving || !isActiveCurrent(activeRef, live, lease) || flightRef.current?.key === lease.key) return;
    const flight = Object.freeze({ key: lease.key, token: Object.freeze({}) });
    flightRef.current = flight;
    setFlightKey(lease.key);
    if (action === 'confirm') answerIsBackRef.current = seatLayerPickerAnswerBegins(controller);
    const task = (async () => {
      if (action === 'cancel') {
        if (await live.cancelPending() && mayComplete(activeRef, scopeRef.current, lease)) observe('cancel');
        return;
      }
      if (action === 'confirm') {
        // A press on plus and one on this button right after it: the seats are
        // those the page has answered with, not the ones from before.
        const answered = asked.settled();
        if (answered !== undefined) {
          await answered;
          if (!isActiveCurrent(activeRef, scopeRef.current, lease)) return;
        }
        // One ticket type counts for all of them, and is set for the pressed one.
        const tierNow = candidateTier(candidate, controller);
        let tier: string | null | undefined;
        if (candidate && tierId !== undefined && tierId !== tierNow) {
          const committed = await commitSeatLayerPickerTierDecision(() => decisionScope(scopeRef.current), candidate, tierId);
          if (!committed || !isActiveCurrent(activeRef, scopeRef.current, lease)) return;
          tier = tierId;
        }
        // The table is the buyer's once the page knows how many come to it.
        if (partyRef.current !== undefined) {
          await controller.setTableQuantity(pending.label, partyRef.current.guests);
          if (!isActiveCurrent(activeRef, scopeRef.current, lease)) return;
        }
        const taken = seatLayerPickerSeatsOfCard(controller.getSnapshot?.() ?? scopeRef.current.snapshot, pending)
          .map((seat) => tier === undefined ? immutableSeat(seat) : seatInTier(seat, tier));
        // The card says "Added" and stays for it; its question goes last. Where
        // React draws after every update, nothing that waits for the answer may
        // see the question gone before it has heard of the answer.
        setAdded(true);
        hold(seatLayerPickerConfirmMotionPlan(reducedMotion).pressSweepMs);
        taken.forEach((seat) => observe('confirm', seat));
        scopeRef.current.confirmPending();
        return;
      }
      try {
        const current = scopeRef.current;
        if (!isActiveCurrent(activeRef, current, lease) || !canInspect(current, pending, action)) return;
        const mounted = action === 'seatView'
          ? await inspectSeatView(current.controller, pending.id, waitForSeatViewRef)
          : await inspectVenue3D(current.controller, pending.id);
        if (!mounted) {
          if (action === 'venue3d') reportCurrentError(activeRef, scopeRef.current, lease, new Error('Venue view did not mount.'));
          return;
        }
        if (!isActiveCurrent(activeRef, scopeRef.current, lease)) return;
        if (mayComplete(activeRef, scopeRef.current, lease)) observe(action);
      } catch (error) { reportCurrentError(activeRef, scopeRef.current, lease, error); }
    })().catch((error) => reportCurrentError(activeRef, scopeRef.current, lease, error));
    void task.finally(() => {
      if (flightRef.current !== flight) return;
      answerIsBackRef.current?.();
      flightRef.current = undefined;
      if (activeRef.current) setFlightKey((current) => current === lease.key ? undefined : current);
    });
  };
  const answering = leaving || flightKey === lease.key;
  return props.children(Object.freeze({
    scope, seat: seats[0], observedSeat, seats, together: together.current, party, candidate, tierId, setTierId,
    busy: scope.isBusy || scope.readOnly || answering, answering, added, presence: card, inspection, run: answer,
  }));
}

/** The seats one card asks about, as `snapshot` has them: the pressed one first, and those beside it. */
export function seatLayerPickerSeatsOfCard(
  snapshot: Pick<SeatLayerPickerSnapshot, 'selection' | 'together'> | undefined, pending: SeatLayerPickerSelectedSeat,
): readonly [SeatLayerPickerSelectedSeat, ...SeatLayerPickerSelectedSeat[]] {
  const selection: readonly SeatLayerPickerSelectedSeat[] = snapshot?.selection ?? [];
  const identity = seatLayerPickerSeatIdentity(pending);
  const pressed = selection.find((seat) => seatLayerPickerSeatIdentity(seat) === identity) ?? pending;
  if (snapshot?.together?.seatId !== pending.id) return seatLayerSoldTogether(selection, pressed);
  const run = snapshot.together.seatIds;
  return [pressed, ...selection.filter((seat) => seat.id !== pending.id && run.includes(seat.id))];
}

function currentPending(scope: SeatLayerPickerScopeValue): SelectedSeat | undefined {
  const pending = scope.pendingSeat;
  if (!pending) return undefined;
  const identity = seatLayerPickerSeatIdentity(pending);
  const seat = identity === null ? undefined : scope.snapshot?.selection.find((item) => seatLayerPickerSeatIdentity(item) === identity);
  if (seat === undefined) return undefined;
  // `SeatLayerPickerTablePrompt` stands in this layout, and asks already.
  if (seat.objectType === 'table' && scope.presentation?.prompt?.kind === 'tableDecision') return undefined;
  // §3.8.10 — a sold seat, one not for sale, or one another buyer holds is
  // inert: it raises no card, and therefore no notes either.
  return seatLayerPickerMayAskAboutSeat(seat, scope.snapshot?.hold?.active === true) ? seat : undefined;
}
function pendingLease(scope: SeatLayerPickerScopeValue, seat: SelectedSeat): PendingLease {
  const controller = scope.controller;
  const known = controllerKeys.get(controller);
  const controllerKey = known ?? ++controllerKeyCount;
  if (known === undefined) controllerKeys.set(controller, controllerKey);
  const runtimeSessionId = scope.snapshot?.sessionId ?? '';
  const identity = seatLayerPickerSeatIdentity(seat) ?? '';
  return Object.freeze({ controller, scopeSessionId: scope.sessionId, runtimeSessionId, identity, key: `${controllerKey}:${scope.sessionId}:${runtimeSessionId}:${identity}` });
}
function sameLease(scope: SeatLayerPickerScopeValue, lease: PendingLease): boolean {
  return scope.controller === lease.controller && scope.sessionId === lease.scopeSessionId && scope.snapshot?.sessionId === lease.runtimeSessionId;
}
function isActiveCurrent(active: React.MutableRefObject<boolean>, scope: SeatLayerPickerScopeValue, lease: PendingLease): boolean {
  const seat = currentPending(scope);
  return active.current && seat !== undefined && sameLease(scope, lease) && seatLayerPickerSeatIdentity(seat) === lease.identity;
}
function mayComplete(active: React.MutableRefObject<boolean>, scope: SeatLayerPickerScopeValue, lease: PendingLease): boolean {
  const next = currentPending(scope);
  return active.current && sameLease(scope, lease) && (next === undefined || seatLayerPickerSeatIdentity(next) === lease.identity);
}
function decisionScope(scope: SeatLayerPickerScopeValue): SeatLayerPickerDecisionScope {
  return Object.freeze({ controller: scope.controller, snapshot: scope.snapshot, sessionId: scope.sessionId, readOnly: scope.readOnly, isBusy: scope.isBusy });
}
function tierCandidate(scope: SeatLayerPickerScopeValue, seat: SelectedSeat, epoch: number): SeatLayerPickerDecisionCandidate | undefined {
  // A whole suite has one price, and no ticket type to choose.
  if (seat.suite !== undefined) return undefined;
  return createSeatLayerPickerTierCandidate(decisionScope(scope), seat.id, epoch);
}
function tierEpoch(key: string): number {
  let value = 2_166_136_261;
  for (let index = 0; index < key.length; index += 1) value = Math.imul(value ^ key.charCodeAt(index), 16_777_619);
  return (value >>> 0) % 2_147_483_646 + 1;
}
function candidateTier(candidate: SeatLayerPickerDecisionCandidate | undefined, controller: SeatLayerPickerController): string | null | undefined {
  return candidate === undefined ? undefined : controller.getSnapshot()?.selection.find((seat) => seat.id === candidate.id)?.tierId;
}
/** The seat once its ticket type has changed: as the page has it, or with that type's price where it has not said so yet. */
function seatInTier(seat: SelectedSeat, tierId: string | null | undefined): SeatLayerPickerDeepReadonly<SelectedSeat> {
  if ((seat.tierId ?? null) === (tierId ?? null)) return immutableSeat(seat);
  const tier = seat.tiers?.find((candidate) => candidate.id === tierId);
  return immutableSeat(tier === undefined ? seat : { ...seat, tierId: tier.id, price: tier.price, ...(tier.currency === undefined ? {} : { currency: tier.currency }) });
}
function immutableSeat(seat: SelectedSeat): SeatLayerPickerDeepReadonly<SelectedSeat> {
  return Object.freeze({ ...seat, ...(seat.tiers === undefined ? {} : { tiers: Object.freeze(seat.tiers.map((tier) => Object.freeze({ ...tier }))) }), ...(seat.accessibility === undefined ? {} : { accessibility: Object.freeze([...seat.accessibility]) }), ...(seat.commercial === undefined ? {} : { commercial: Object.freeze({ ...seat.commercial }) }) });
}
function reportCurrentError(active: React.MutableRefObject<boolean>, scope: SeatLayerPickerScopeValue, lease: PendingLease, error: unknown): void {
  if (!isActiveCurrent(active, scope, lease)) return;
  try { scope.reportError(error); } catch { /* contained */ }
}
/** Whether the card may take the buyer to a seat in the 3D venue, from the map or inside it. */
export function seatLayerPickerMayShowVenue3D(scope: SeatLayerPickerScopeValue, props: Pick<SeatLayerPickerConfirmationActions, 'show3D'>): boolean {
  return props.show3D !== false && scope.snapshot?.capabilities.includes('venue3d') === true && scope.controller.supportsVenue3D;
}
/** The ways to look at a seat from its card. Inside the 3D venue there is no door into it. */
export function inspectionActions(scope: SeatLayerPickerScopeValue, props: SeatLayerPickerConfirmationActions): readonly Readonly<{ kind: 'seatView' | 'venue3d'; label: string }>[] {
  const capabilities = scope.snapshot?.capabilities ?? [];
  return Object.freeze([
    ...(props.showSeatView !== false && capabilities.includes('seatView') && scope.controller.supportsSeatView ? [{ kind: 'seatView' as const, label: scope.strings.translate('viewFromHere') }] : []),
    ...(scope.snapshot?.map.buyerView !== 'venue3d' && seatLayerPickerMayShowVenue3D(scope, props) ? [{ kind: 'venue3d' as const, label: scope.strings.translate('venue3D') }] : []),
  ]);
}
function canInspect(scope: SeatLayerPickerScopeValue, seat: SelectedSeat, action: 'seatView' | 'venue3d'): boolean {
  const snapshot = scope.controller.getSnapshot();
  if (!snapshot || snapshot.sessionId !== scope.snapshot?.sessionId || !snapshot.selection.some((item) => sameInspectionSeat(item, seat))) return false;
  return action === 'seatView' ? snapshot.capabilities.includes('seatView') && scope.controller.supportsSeatView : snapshot.capabilities.includes('venue3d') && scope.controller.supportsVenue3D;
}
/** A recycled inventory id is not the same inspectable seat in another section. */
function sameInspectionSeat(item: SelectedSeat, seat: SelectedSeat): boolean {
  if (item.id !== seat.id || item.label !== seat.label) return false;
  const expected = seat.sectionLabel?.trim();
  return !expected || item.sectionLabel?.trim().toLocaleLowerCase() === expected.toLocaleLowerCase();
}
async function inspectVenue3D(controller: SeatLayerPickerController, seatId: string): Promise<boolean> {
  await controller.setBuyerView('venue3d', { flyToSeatId: seatId });
  // The card stays up inside the venue, so a flight that ends beside the seat
  // is still an open venue and nothing to report.
  return controller.getSnapshot()?.map.buyerView === 'venue3d';
}
async function inspectSeatView(controller: SeatLayerPickerController, seatId: string, cancellation: React.MutableRefObject<(() => void) | undefined>): Promise<boolean> {
  await controller.openSeatView(seatId);
  if (!controller.supportsNativeSeatViewChrome || controller.getSeatView()?.seatId === seatId) return true;
  return new Promise((resolve) => {
    let unsubscribe: (() => void) | undefined;
    const finish = (mounted: boolean) => { if (!unsubscribe) return; unsubscribe(); unsubscribe = undefined; if (cancellation.current === cancel) cancellation.current = undefined; resolve(mounted); };
    const cancel = () => finish(false);
    unsubscribe = controller.subscribeSeatView(() => { if (controller.getSeatView()?.seatId === seatId) finish(true); });
    cancellation.current = cancel;
    if (controller.getSeatView()?.seatId === seatId) finish(true);
  });
}
