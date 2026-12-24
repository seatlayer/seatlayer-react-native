import type { SeatLayerPickerBuilders } from './builders';
import { resolveSeatLayerPickerLayoutMode, type SeatLayerPickerResolvedOptions } from './options';
import { seatLayerPickerViewModeBand } from './phoneTop';
import type { SeatLayerVenueSketchLayout } from './venueSketch';

const besideTheMap: SeatLayerVenueSketchLayout = Object.freeze({});
const onThePhonesMap: SeatLayerVenueSketchLayout = Object.freeze({
  insets3D: Object.freeze({ top: seatLayerPickerViewModeBand, right: 0, bottom: 0, left: 0 }),
});

/**
 * What the ready-made layout says of the venue's blocks. Undefined under a
 * loading picture of the app's own, which stays over the page.
 */
export function seatLayerReadyMadeVenueSketch({ builders, options, shortestSide, width }: Readonly<{
  builders: SeatLayerPickerBuilders | undefined;
  options: SeatLayerPickerResolvedOptions;
  shortestSide: number;
  /** The layout's own width, or the window's until that is measured: the page is started before. */
  width: number;
}>): SeatLayerVenueSketchLayout | undefined {
  if (builders?.loading !== undefined) return undefined;
  const { chrome, enable3D, layout } = options;
  return enable3D && chrome.mapControls && chrome.map3D &&
    resolveSeatLayerPickerLayoutMode(layout, width, shortestSide) === 'phone' ? onThePhonesMap : besideTheMap;
}
