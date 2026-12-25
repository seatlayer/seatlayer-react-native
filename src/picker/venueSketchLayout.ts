import type { SeatLayerPickerBuilders } from './builders';
import { resolveSeatLayerPickerLayoutMode, type SeatLayerPickerResolvedOptions } from './options';
import { seatLayerPickerPhoneCorner } from './phoneCorner';
import { seatLayerPickerViewModeBand } from './phoneTop';
import type { SeatLayerVenueSketchLayout } from './venueSketch';

const besideTheMap: SeatLayerVenueSketchLayout = Object.freeze({});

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
  if (resolveSeatLayerPickerLayoutMode(layout, width, shortestSide) !== 'phone') return besideTheMap;
  const corner = builders?.mapControls === undefined ? seatLayerPickerPhoneCorner(chrome) : undefined;
  const sides = { top: 0, right: 0, bottom: 0, left: 0, ...(corner === undefined ? {} : { corner }) };
  return {
    ...(corner === undefined ? {} : { insets: sides }),
    ...(enable3D && chrome.mapControls && chrome.map3D ? { insets3D: { ...sides, top: seatLayerPickerViewModeBand } } : {}),
  };
}
