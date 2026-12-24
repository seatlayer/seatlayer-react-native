import { useRef } from 'react';

import { usePickerSingleFlight } from './pickerNavigation';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import { supportsSeatLayerPickerSurface } from './surfaces';

/** The key that stands for every price at once: it takes a filter off. */
export const seatLayerPickerEveryPrice = '';

/**
 * What a press on a price does, in the phone's row of chips and in the tablet's
 * list alike: the map shows that price's seats, or everything again.
 */
export function useSeatLayerPickerPriceFilter(scope: SeatLayerPickerScopeValue): Readonly<{
  /** The page takes no filter: the prices are there to read. */
  canFilter: boolean;
  disabled: boolean;
  toggle: (key: string) => void;
}> {
  const canFilter = supportsSeatLayerPickerSurface(
    scope.controller,
    ['native-chrome-contract-v1'],
    ['picker.setCategoryFilter'],
  );
  const requested = useRef<Readonly<{ key: string; sessionId: number }> | undefined>(undefined);
  const [busy, run] = usePickerSingleFlight(
    scope.sessionId,
    scope.reportError,
    async () => {
      const request = requested.current;
      const key = request?.key;
      const controller = scope.controller;
      const sessionId = scope.sessionId;
      const latest = controller.getSnapshot();
      if (key === undefined || request?.sessionId !== sessionId || controller !== scope.controller || latest === undefined ||
        !supportsSeatLayerPickerSurface(
          controller, ['native-chrome-contract-v1'], ['picker.setCategoryFilter'],
        )) return undefined;
      // Both exits carry the framing. Turning a band ON frames that band's
      // seats; turning it OFF — by `All prices` or by re-pressing the lit
      // price — frames the WHOLE venue. The unframed path strands the buyer
      // inside their drill-in while the block melt runs underneath.
      const selected = key !== seatLayerPickerEveryPrice && latest.map.categoryFilter.includes(key);
      await controller.setCategoryFilter(selected || key === seatLayerPickerEveryPrice ? [] : [key], true);
      return undefined;
    },
  );
  return {
    canFilter,
    disabled: scope.isBusy || busy || !canFilter,
    toggle: (key) => {
      if (!canFilter) return;
      requested.current = Object.freeze({ key, sessionId: scope.sessionId });
      run();
    },
  };
}
