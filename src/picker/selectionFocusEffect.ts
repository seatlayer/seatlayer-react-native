import { useEffect } from 'react';

import type { SeatLayerPickerController } from './controller';

/** While a card is up, the page paints the seat it asks about and reports where it is. */
export function useSeatLayerPickerSelectionFocus(
  controller: Pick<SeatLayerPickerController, 'supportsSelectionFocus' | 'setSelectionFocus'>,
  seatId: string,
): void {
  useEffect(() => {
    if (!controller.supportsSelectionFocus) return undefined;
    let live = true;
    void Promise.resolve().then(() => {
      if (live) void controller.setSelectionFocus(seatId).catch(() => undefined);
    });
    return () => {
      live = false;
      void controller.setSelectionFocus(null).catch(() => undefined);
    };
  }, [controller, seatId]);
}
