import { seatLayerSeatListCapability } from '../bridge/protocol';
import type { SeatLayerPickerController } from './controller';
import type { SeatLayerPickerMapState, SeatLayerPickerSnapshot } from './models';
import { supportsSeatLayerPickerSurface } from './surfaces';
import { seatLayerPickerTokens } from './tokens.g';

/** What a buyer can look at: the map, the venue in 3D, and the seats as a list. */
export type SeatLayerPickerView = 'map' | 'venue3d' | 'list';

/** The view that is up; undefined for one this version does not know. */
export function seatLayerPickerViewOf(snapshot: SeatLayerPickerSnapshot | undefined): SeatLayerPickerView | undefined {
  const view = snapshot?.map.buyerView;
  return view === 'map' || view === 'venue3d' || view === 'list' ? view : undefined;
}

/** The levels to choose from on the map. The list has the sections of all of them. */
export function seatLayerPickerLevelsOf(map: SeatLayerPickerMapState | undefined): SeatLayerPickerMapState['floors'] {
  return map === undefined || map.buyerView === 'list' ? [] : map.floors;
}

/**
 * What a buyer can look at beside the map. A list that is up is always among them, so
 * the buyer can leave one the app has opened.
 */
export function seatLayerPickerViewsBesideTheMap(
  controller: SeatLayerPickerController,
  snapshot: SeatLayerPickerSnapshot | undefined,
  { enable3D = true, enableList = true }: Readonly<{ enable3D?: boolean; enableList?: boolean }> = {},
): Readonly<{ venue3D: boolean; list: boolean }> {
  const may = (capability: string) => supportsSeatLayerPickerSurface(
    controller, ['native-chrome-contract-v1', capability], ['picker.setBuyerView'],
  );
  return {
    venue3D: enable3D && snapshot?.capabilities.includes('venue3d') === true && may('venue-3d-v1'),
    list: snapshot !== undefined && (enableList || snapshot.map.buyerView === 'list') &&
      may(seatLayerSeatListCapability),
  };
}

/**
 * What a wide layout's controls cover of the list: the test badge at its top, and the
 * column at its foot. Nothing of the map, which the buyer moves under them.
 */
export function seatLayerPickerWideListInsets(input: Readonly<{
  badge: boolean;
  controls: number;
}>): Readonly<{ top: number; bottom: number }> {
  const { mapAnchorInset, minimumHitTarget, viewModeControlHeight } = seatLayerPickerTokens.size;
  return {
    top: input.badge ? mapAnchorInset + viewModeControlHeight : 0,
    bottom: input.controls === 0 ? 0 : mapAnchorInset + input.controls * minimumHitTarget,
  };
}
