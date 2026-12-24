import { useSyncExternalStore } from 'react';

import type { SeatLayerPickerController } from './controller';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';

const noSubscription = (): (() => void) => () => {};
const notShown = (): boolean => false;

/** Whether the venue's blocks stand on the page of `controller`. A stand-in controller without them has none. */
export function useSeatLayerVenueShownOf(controller: SeatLayerPickerController): boolean {
  const subscribe = typeof controller.subscribeVenueShown === 'function' ? controller.subscribeVenueShown : noSubscription;
  const read = typeof controller.getVenueShown === 'function' ? controller.getVenueShown : notShown;
  return useSyncExternalStore(subscribe, read, read);
}

/**
 * Whether the venue's own blocks stand on the page while it builds the map,
 * where `showVenueWhileLoading` of `SeatLayerPickerChart` asks for them. A cover
 * of your own over the map goes then.
 */
export function useSeatLayerVenueShown(): boolean {
  return useSeatLayerVenueShownOf(useSeatLayerPickerScope().controller);
}
