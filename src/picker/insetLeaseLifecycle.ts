import { useEffect, useMemo } from 'react';

import type { SeatLayerPickerInsetLease } from './insetOwnership';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import type { SeatLayerPickerViewportInsetInput } from './viewportInsets';

const noInset: SeatLayerPickerViewportInsetInput = Object.freeze({});

/** An inset lease survives visibility and measurement updates, but not its owner. */
export function useSeatLayerPickerInsetLease(
  lease: SeatLayerPickerInsetLease | undefined,
  insets: SeatLayerPickerViewportInsetInput | undefined,
): void {
  useEffect(() => { lease?.set(insets ?? noInset); }, [insets, lease]);
  useEffect(() => () => { lease?.remove(); }, [lease]);
}

/**
 * Reports what the ready-made layout draws over its map; `insets` is undefined
 * where nothing stands on it.
 *
 * That is reported too, once the page is ready: the page keeps the venue's own
 * blocks over the map until it has the first report.
 */
export function useSeatLayerPickerMapInsets(
  scope: Pick<SeatLayerPickerScopeValue, 'claimViewportInsetBand' | 'controller' | 'isReady' | 'sessionId' | 'snapshot'>,
  insets: SeatLayerPickerViewportInsetInput | undefined,
): void {
  const { claimViewportInsetBand, controller, sessionId } = scope;
  // Not before the snapshot, which says what a phone draws over its map.
  const reports = insets !== undefined || (scope.isReady && scope.snapshot !== undefined);
  const lease = useMemo(
    () => reports ? claimViewportInsetBand('adaptive-phone') : undefined,
    [reports, claimViewportInsetBand, controller, sessionId],
  );
  useSeatLayerPickerInsetLease(lease, insets);
}
