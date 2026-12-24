import { useSyncExternalStore } from 'react';

import type { SeatLayerPickerController } from './controller';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import type { SeatLayerPickerSuiteRequest } from './suiteRequest';

/** The prompt of the suite's card, which leaves the map its touches. */
export const seatLayerSuitePromptKind = 'suiteRequest';

const noSubscription = (): (() => void) => () => {};
const noSuite = (): SeatLayerPickerSuiteRequest | null => null;

/** The suite `controller` asks about. A stand-in controller without one asks about none. */
export function useSeatLayerSuiteRequestOf(controller: SeatLayerPickerController): SeatLayerPickerSuiteRequest | null {
  const subscribe = typeof controller.subscribeSuiteRequest === 'function' ? controller.subscribeSuiteRequest : noSubscription;
  const read = typeof controller.getSuiteRequest === 'function' ? controller.getSuiteRequest : noSuite;
  return useSyncExternalStore(subscribe, read, read);
}

/** The suite without a price that the buyer has pressed and may ask the organizer for, or null. */
export function useSeatLayerSuiteRequest(): SeatLayerPickerSuiteRequest | null {
  return useSeatLayerSuiteRequestOf(useSeatLayerPickerScope().controller);
}

/** Takes the suite's card down, as its × does. */
export function dismissSeatLayerSuite(scope: Pick<SeatLayerPickerScopeValue, 'controller' | 'emitHaptic'>): void {
  if (scope.controller.getSuiteRequest() === null) return;
  scope.emitHaptic('cardCancelled');
  // The light may stay on the map; the card has gone either way.
  void scope.controller.dismissSuiteRequest().catch(() => undefined);
}
