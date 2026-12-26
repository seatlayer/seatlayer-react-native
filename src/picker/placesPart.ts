import { createContext, useContext, useLayoutEffect } from 'react';

import type { SeatLayerToastRequest } from './toastQueue';

/**
 * What the ready-made layout gives the question about places that stands in it:
 * its own, or one of the host's, which may have the ready-made one inside.
 */
export interface SeatLayerPickerPlacesPart {
  /** Says why a press on the map was given back. */
  readonly say: (toast: SeatLayerToastRequest) => void;
  /** The ready-made question is in there, and so it has the place of a card. */
  readonly stands: () => void;
}

/** Undefined in a layout of the host's own. */
export const SeatLayerPickerPlacesPartContext = createContext<SeatLayerPickerPlacesPart | undefined>(undefined);

/** Told before anything is drawn, so that the card does not come up in the place of a part of the host's. */
export function useSeatLayerPickerReadyMadePlaces(): void {
  const part = useContext(SeatLayerPickerPlacesPartContext);
  useLayoutEffect(() => { part?.stands(); }, [part]);
}
