import { createContext } from 'react';

import type { JsonObject } from '../json';

/**
 * Whether the layout around a map draws the card of a suite without a price
 * (`suite-ask-v1`). The ready-made layout says so for its own map; a layout of
 * the app's own says it with `suiteRequests` in its options.
 */
export const SeatLayerSuiteAskingContext = createContext(false);

/** What a page is started with where the layout around the map draws that card. */
export function seatLayerSuiteAskingConfig(
  bridgeConfig: JsonObject | undefined,
  askForSuites: boolean,
): JsonObject | undefined {
  return askForSuites ? { askForSuites: true, ...bridgeConfig } : bridgeConfig;
}
