import { createContext } from 'react';

import type { JsonObject } from '../json';
import { parseSeatLayerPickerColor } from './colors';
import type { SeatLayerPickerViewportInsets } from './models';

/**
 * The page draws the venue's own blocks while it builds the map
 * (`venue-sketch-v1`).
 *
 * The chart reaches the page a good second before a phone can show its map:
 * every seat is worked out in between. The picker covers the page in that time
 * and cannot know the venue, so the page draws it and says so.
 */

/** What the layout around a map says of the blocks. */
export interface SeatLayerVenueSketchLayout {
  /** What the buttons cover of the map, where they stand on it. */
  readonly insets?: SeatLayerPickerViewportInsets;
  /** The same with the Map/3D control. */
  readonly insets3D?: SeatLayerPickerViewportInsets;
}

/** Set where the loading picture around the map gives way to the venue, as the ready-made layout's does. */
export const SeatLayerVenueSketchContext = createContext<SeatLayerVenueSketchLayout | undefined>(undefined);

/**
 * `init.config.venueSketch`: what the blocks stand on, and what will cover
 * them. An older page ignores it.
 *
 * Undefined where `ground` lets the app's own picture through: the blocks need
 * a ground to stand on until the map takes their place.
 */
export function seatLayerVenueSketchConfig({ ground, ink, insets, insets3D }: SeatLayerVenueSketchLayout & Readonly<{
  ground: unknown;
  ink: unknown;
}>): JsonObject | undefined {
  const under = parseSeatLayerPickerColor(ground);
  const over = parseSeatLayerPickerColor(ink);
  if (under === undefined || under.alpha < 1 || over === undefined) return undefined;
  return {
    ground: hex(under),
    ink: hex(over),
    ...(insets === undefined ? {} : { insets: { ...insets } }),
    ...(insets3D === undefined ? {} : { insets3D: { ...insets3D } }),
  };
}

function hex({ blue, green, red }: Readonly<{ red: number; green: number; blue: number }>): string {
  return `#${[red, green, blue].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}
