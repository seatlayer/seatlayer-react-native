import type { ReactNode } from 'react';

import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import type { SeatLayerPickerController } from './controller';
import type { SeatLayerPickerSnapshot } from './models';

export type SeatLayerPickerPartName =
  | 'header'
  | 'legend'
  | 'floorSelector'
  | 'floorStrip'
  | 'sectionNavigator'
  | 'dockBar'
  | 'accessibilityFilters'
  | 'map'
  | 'mapControls'
  | 'bestAvailable'
  | 'seatConfirmation'
  | 'confirmCard'
  | 'generalAdmissionPrompt'
  | 'tablePrompt'
  | 'suiteRequest'
  | 'cartList'
  | 'cartSheet'
  | 'venue3D'
  | 'seatViewChrome'
  | 'holdCountdown'
  | 'holdLapse'
  | 'actionError'
  | 'checkoutBar'
  | 'loading'
  | 'error'
  | 'empty'
  | 'accessPanel'
  | 'bookedOverlay'
  | 'toast';

/** The exact active scope and default child for one replaceable ready-made part. */
export interface SeatLayerPickerPartContext {
  readonly part: SeatLayerPickerPartName;
  readonly scope: SeatLayerPickerScopeValue;
  readonly snapshot: SeatLayerPickerSnapshot | undefined;
  readonly controller: SeatLayerPickerController;
  readonly defaultChild: ReactNode;
}

export type SeatLayerPickerPartBuilder = (context: SeatLayerPickerPartContext) => ReactNode;

/**
 * Optional builder slots. Aliases retain the same canonical part context.
 *
 * A builder gets the ready-made part as `defaultChild`: return it inside your
 * own view to wrap it, leave it out to replace it, and return `null` to remove
 * it. Each works on a phone and in the wide layout, except where it says
 * otherwise, and only while the option that shows its part is on.
 *
 * A part that comes and goes is drawn only while it is up, except
 * `holdCountdown`, `holdLapse`, `actionError` and, in the wide layout,
 * `cartList`: read the scope in them and return `null` where it has nothing for
 * them.
 */
export interface SeatLayerPickerBuilders {
  /** The bar at the top. Your own draws the hold's clock and the way out itself. */
  readonly header?: SeatLayerPickerPartBuilder;
  /** The prices: chips over a phone's map, a list in the wide layout's side panel. */
  readonly legend?: SeatLayerPickerPartBuilder;
  /** Another name for `legend`, which wins where both are given. */
  readonly priceRail?: SeatLayerPickerPartBuilder;
  /**
   * The level button on the map. The wide layout has it in 3D, and on the flat
   * map with `chrome.floorStrip: false`.
   */
  readonly floorSelector?: SeatLayerPickerPartBuilder;
  /** The strip of levels. One of your own is drawn on a phone too. */
  readonly floorStrip?: SeatLayerPickerPartBuilder;
  /** The list of sections. Only the wide layout has one; your own needs no option. */
  readonly sectionNavigator?: SeatLayerPickerPartBuilder;
  /** The bar of the section the buyer is in. It needs `chrome.showDockBar: true`, your own too. */
  readonly dockBar?: SeatLayerPickerPartBuilder;
  /** The accessibility button. It stands in the column of `mapControls`. */
  readonly accessibilityFilters?: SeatLayerPickerPartBuilder;
  readonly map?: SeatLayerPickerPartBuilder;
  /** Another name for `map`, which wins where both are given. */
  readonly chart?: SeatLayerPickerPartBuilder;
  /** The buttons on the map, with `accessibilityFilters` among them. */
  readonly mapControls?: SeatLayerPickerPartBuilder;
  /** The best-seats form, there while the cart is empty. */
  readonly bestAvailable?: SeatLayerPickerPartBuilder;
  /** The wide layout's card for a seat to add. A phone uses it where there is no `confirmCard`. */
  readonly seatConfirmation?: SeatLayerPickerPartBuilder;
  /**
   * A phone's seat card. The wide layout uses it only to ask whether a seat in
   * the cart should go; its card for a seat to add is `seatConfirmation`.
   */
  readonly confirmCard?: SeatLayerPickerPartBuilder;
  readonly generalAdmissionPrompt?: SeatLayerPickerPartBuilder;
  readonly tablePrompt?: SeatLayerPickerPartBuilder;
  /**
   * The card of a suite that buyers ask the organizer for. It reads the
   * controller's `getSuiteRequest`, sends the answers with `sendSuiteRequest`
   * and leaves with `dismissSuiteRequest`.
   */
  readonly suiteRequest?: SeatLayerPickerPartBuilder;
  /** The tickets in the cart. A phone has them while there are any. */
  readonly cartList?: SeatLayerPickerPartBuilder;
  /** Another name for `cartList`, which wins where both are given. */
  readonly selectionTray?: SeatLayerPickerPartBuilder;
  /**
   * A phone's whole cart, with `cartList`, `bestAvailable`, `holdLapse`,
   * `actionError` and `checkoutBar` in it. The wide layout has a side panel,
   * whose parts are replaced one by one.
   */
  readonly cartSheet?: SeatLayerPickerPartBuilder;
  /** The controls over the 3D venue. */
  readonly venue3D?: SeatLayerPickerPartBuilder;
  /** The frame around the view from a seat. */
  readonly seatViewChrome?: SeatLayerPickerPartBuilder;
  /**
   * The notice that a hold ran out. `scope.holdLapse` has it, `reselectHoldLapse`
   * takes the seats back and `dismissHoldLapse` puts the notice away.
   */
  readonly holdLapse?: SeatLayerPickerPartBuilder;
  /** The hold's clock in the ready-made header. */
  readonly holdCountdown?: SeatLayerPickerPartBuilder;
  /** What a refused action says, over the checkout button. `scope.clearError` puts it away. */
  readonly actionError?: SeatLayerPickerPartBuilder;
  readonly checkoutBar?: SeatLayerPickerPartBuilder;
  readonly loading?: SeatLayerPickerPartBuilder;
  /** The map did not load. `scope.retry` loads it again. */
  readonly error?: SeatLayerPickerPartBuilder;
  /** Nothing is on sale. An event that is sold out has a statement of its own, which has no builder. */
  readonly empty?: SeatLayerPickerPartBuilder;
  /**
   * The panel that says why the map is closed to this buyer: the access ran out,
   * was taken back or could not be checked, or sales are paused.
   * `snapshot.accessStatus` and `accessReason` say which. Offer `scope.retry`,
   * which loads the map again, or `controller.mapController.refreshAccess`, which
   * keeps the map and answers false where that did not help.
   */
  readonly accessPanel?: SeatLayerPickerPartBuilder;
  /**
   * The thank-you after a completed sale. The controller's `getBookedHandoff`
   * has the sale, and `dismissBookedOverlay` gives the map back.
   */
  readonly bookedOverlay?: SeatLayerPickerPartBuilder;
  /**
   * The short messages on the map. Wrap or remove them: the text itself is not
   * handed over. Removed, they are not said to a screen reader either.
   */
  readonly toast?: SeatLayerPickerPartBuilder;
}

const aliases: Readonly<Record<SeatLayerPickerPartName, readonly string[]>> = Object.freeze({
  header: Object.freeze(['header']),
  legend: Object.freeze(['legend', 'priceRail']),
  floorSelector: Object.freeze(['floorSelector']),
  floorStrip: Object.freeze(['floorStrip']),
  sectionNavigator: Object.freeze(['sectionNavigator']),
  dockBar: Object.freeze(['dockBar']),
  accessibilityFilters: Object.freeze(['accessibilityFilters']),
  map: Object.freeze(['map', 'chart']),
  mapControls: Object.freeze(['mapControls']),
  bestAvailable: Object.freeze(['bestAvailable']),
  seatConfirmation: Object.freeze(['seatConfirmation']),
  /** Phone confirmation may reuse the wide replacement; wide never adopts phone chrome. */
  confirmCard: Object.freeze(['confirmCard', 'seatConfirmation']),
  generalAdmissionPrompt: Object.freeze(['generalAdmissionPrompt']),
  tablePrompt: Object.freeze(['tablePrompt']),
  suiteRequest: Object.freeze(['suiteRequest']),
  cartList: Object.freeze(['cartList', 'selectionTray']),
  cartSheet: Object.freeze(['cartSheet']),
  venue3D: Object.freeze(['venue3D']),
  seatViewChrome: Object.freeze(['seatViewChrome']),
  holdCountdown: Object.freeze(['holdCountdown']),
  holdLapse: Object.freeze(['holdLapse']),
  actionError: Object.freeze(['actionError']),
  checkoutBar: Object.freeze(['checkoutBar']),
  loading: Object.freeze(['loading']),
  error: Object.freeze(['error']),
  empty: Object.freeze(['empty']),
  accessPanel: Object.freeze(['accessPanel']),
  bookedOverlay: Object.freeze(['bookedOverlay']),
  toast: Object.freeze(['toast']),
});

function ownData(source: unknown, key: string): unknown {
  try {
    if (typeof source !== 'object' || source === null || Array.isArray(source)) return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    return descriptor?.enumerable && 'value' in descriptor ? descriptor.value : undefined;
  } catch {
    return undefined;
  }
}

function report(scope: SeatLayerPickerScopeValue, error: unknown): void {
  try {
    scope.reportError(error);
  } catch {
    // A host reporter is observational and cannot change the fallback child.
  }
}

function isThenable(value: unknown): boolean {
  if ((typeof value !== 'object' || value === null) && typeof value !== 'function') return false;
  try {
    if (value instanceof Promise) return true;
    let current: object | null = value as object;
    for (let depth = 0; current !== null && depth < 8; depth += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(current, 'then');
      if (descriptor !== undefined) return !('value' in descriptor) || typeof descriptor.value === 'function';
      current = Object.getPrototypeOf(current);
    }
  } catch {
    return true;
  }
  return false;
}

function discardRejectedPromise(value: unknown): void {
  try {
    if (value instanceof Promise) void value.catch(() => undefined);
  } catch {
    // Invalid async UI is already contained by the synchronous fallback.
  }
}

/** Returns a valid own-data builder, resolving aliases only when the primary slot is absent or invalid. */
export function resolveSeatLayerPickerPartBuilder(
  builders: SeatLayerPickerBuilders | unknown,
  part: SeatLayerPickerPartName,
): SeatLayerPickerPartBuilder | undefined {
  for (const slot of aliases[part]) {
    const candidate = ownData(builders, slot);
    if (typeof candidate === 'function') return candidate as SeatLayerPickerPartBuilder;
  }
  return undefined;
}

/** Creates one immutable context without cloning the live scope, controller, snapshot, or actions. */
export function createSeatLayerPickerPartContext(
  scope: SeatLayerPickerScopeValue,
  part: SeatLayerPickerPartName,
  defaultChild: ReactNode,
): SeatLayerPickerPartContext {
  return Object.freeze({
    part,
    scope,
    snapshot: scope.snapshot,
    controller: scope.controller,
    defaultChild,
  });
}

/** Invokes at most one synchronous builder and contains invalid async output. */
export function renderSeatLayerPickerPart(
  builders: SeatLayerPickerBuilders | unknown,
  scope: SeatLayerPickerScopeValue,
  part: SeatLayerPickerPartName,
  defaultChild: ReactNode,
): ReactNode {
  const builder = resolveSeatLayerPickerPartBuilder(builders, part);
  if (builder === undefined) return defaultChild;
  const context = createSeatLayerPickerPartContext(scope, part, defaultChild);
  try {
    const child = builder(context);
    if (isThenable(child)) {
      discardRejectedPromise(child);
      report(scope, new Error(`SeatLayer picker builder "${part}" must return synchronous React UI.`));
      return defaultChild;
    }
    return child;
  } catch (error) {
    report(scope, error);
    return defaultChild;
  }
}
