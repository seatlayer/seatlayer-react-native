import { useMemo } from 'react';
import { I18nManager } from 'react-native';

import type { SeatLayerPickerViewportInsets } from './models';
import type { SeatLayerPickerResolvedChromeOptions } from './options';
import { seatLayerPickerTokens } from './tokens.g';

type PhoneColumn = Pick<SeatLayerPickerResolvedChromeOptions, 'accessibility' | 'fit' | 'mapControls' | 'zoom'>;

/** The least room between a venue and the column, as on the web. */
const venueAir = 8;

/**
 * What the ready-made column of the phone covers, from the map's bottom right
 * corner. Undefined when all its discs are turned off. Read from right to left
 * it stands in the other corner, so only its height counts.
 */
export function seatLayerPickerPhoneCorner(
  chrome: PhoneColumn,
): SeatLayerPickerViewportInsets['corner'] {
  const discs = Number(chrome.accessibility) + Number(chrome.zoom) + Number(chrome.fit);
  if (!chrome.mapControls || discs === 0) return undefined;
  const { mapAnchorInset, mapControlSize, zoomColumnGap } = seatLayerPickerTokens.size;
  const edge = mapAnchorInset + venueAir;
  return Object.freeze({
    width: I18nManager.isRTL ? 0 : edge + mapControlSize,
    height: edge + discs * mapControlSize + (discs - 1) * zoomColumnGap,
  });
}

/** The same for a layout: undefined while the column is not `shown`. */
export function useSeatLayerPickerPhoneCorner(shown: boolean, chrome: PhoneColumn): SeatLayerPickerViewportInsets['corner'] {
  return useMemo(() => shown ? seatLayerPickerPhoneCorner(chrome) : undefined, [chrome, shown]);
}
