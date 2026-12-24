import { useSyncExternalStore } from 'react';

import type { SeatLayerPickerController } from './controller';
import type { SeatLayerPickerCheckoutHandoff } from './models';

const noHandoff = () => undefined;
const noSubscription = () => () => undefined;

/** The sale whose thank-you is up, or `undefined` while there is none. */
export function useSeatLayerPickerBookedHandoff(
  controller: SeatLayerPickerController,
): SeatLayerPickerCheckoutHandoff | undefined {
  const read = controller.getBookedHandoff ?? noHandoff;
  return useSyncExternalStore(controller.subscribeBookedView ?? noSubscription, read, read);
}
