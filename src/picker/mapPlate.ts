import type { ViewStyle } from 'react-native';

import { parseSeatLayerPickerColor, seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerMarkContrast, seatLayerPickerReadableAccent } from './confirmCardIdentity';
import { useSeatLayerPickerIncreasedContrast } from './increasedContrast';
import { seatLayerPickerMapChromeGround } from './mapChromeTheme';
import { blendSeatLayerPickerColor } from './pickerNavigation';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

/** The line every plate on the map is drawn with. */
export const seatLayerPickerMapPlateLine = 1;

export type SeatLayerPickerMapPlateLook = Readonly<{
  /** Tints the plate with the accent. */
  active?: boolean;
  /** A plate that is not lifted has no shadow: it is not a thing to press. */
  lifted?: boolean;
}>;

/**
 * The ground, the edge and the shadow of a control that floats on the map: the
 * round buttons, the Map | 3D track and the level button.
 *
 * White on a light map and a raised dark plate on a dark one, lifted by a soft
 * shadow, with an edge that is hardly there. With more contrast asked for on
 * the platform the edge is drawn in the text colour.
 */
export function seatLayerPickerMapPlate(
  theme: SeatLayerPickerThemeData,
  increasedContrast: boolean,
  { active = false, lifted = true }: SeatLayerPickerMapPlateLook = {},
): ViewStyle {
  const { ground, line } = seatLayerPickerMapChromeGround(theme);
  const size = seatLayerPickerTokens.size;
  const shadow = seatLayerPickerTokens.color[theme.themeMode === 'dark' ? 'dark' : 'light'].chromeShadow;
  return {
    backgroundColor: active
      ? blendSeatLayerPickerColor(theme.colors.accent, ground, .13, ground)
      : ground,
    borderColor: increasedContrast
      ? theme.colors.text
      : active ? seatLayerPickerColorAlpha(theme.colors.accent, .52) : line,
    borderRadius: seatLayerPickerTokens.radius.pill,
    borderWidth: seatLayerPickerMapPlateLine,
    ...(lifted
      ? {
        elevation: size.mapControlShadowDrop,
        // iOS multiplies the two, so the colour's own strength goes into one.
        shadowColor: seatLayerPickerColorAlpha(shadow, 1),
        shadowOffset: { height: size.mapControlShadowDrop, width: 0 },
        shadowOpacity: parseSeatLayerPickerColor(shadow)?.alpha ?? 0,
        // A blur is about twice the radius the platform is given.
        shadowRadius: size.mapControlShadowBlur / 2,
      }
      : { elevation: 0, shadowOpacity: 0 }),
  };
}

/**
 * The ink of a mark on a map button that is on: the accent, as far toward the
 * text colour as the tinted plate asks for the mark to stay in sight.
 */
export function seatLayerPickerMapPlateMark(theme: SeatLayerPickerThemeData): string {
  const ground = String(seatLayerPickerMapPlate(theme, false, { active: true }).backgroundColor);
  return seatLayerPickerReadableAccent(theme.colors.accent, ground, ground, theme.colors.text, seatLayerPickerMarkContrast);
}

export function useSeatLayerPickerMapPlate(
  theme: SeatLayerPickerThemeData,
  look?: SeatLayerPickerMapPlateLook,
): ViewStyle {
  return seatLayerPickerMapPlate(theme, useSeatLayerPickerIncreasedContrast(), look);
}
