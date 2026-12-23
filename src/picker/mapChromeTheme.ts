import type { SeatLayerPickerSnapshot } from "./models";
import type {
  SeatLayerPickerThemeData,
  SeatLayerPickerThemeRoleDefaults,
} from "./theme";
import { seatLayerPickerTokens } from "./tokens.g";
import { seatLayerPickerColorAlpha as colorAlpha } from './colors';

function groundRole(
  current: SeatLayerPickerThemeRoleDefaults | undefined,
  background: string,
  foreground: string,
  border: string,
): SeatLayerPickerThemeRoleDefaults {
  return Object.freeze({
    ...current,
    background,
    foreground,
    border,
  });
}

/**
 * The dark look of what is drawn on the 3D scene itself, with the brand accent
 * kept. What stands around the scene keeps the picker's own look.
 */
export function resolveSeatLayerPickerMapChromeTheme(
  theme: SeatLayerPickerThemeData,
  snapshot: SeatLayerPickerSnapshot | undefined,
): SeatLayerPickerThemeData {
  if (snapshot?.map.buyerView !== "venue3d") return theme;
  const ground = seatLayerPickerTokens.color.dark;
  const roles = Object.freeze({
    ...theme.roles,
    header: groundRole(
      theme.roles.header,
      ground.surface,
      ground.text,
      ground.divider,
    ),
    dockBar: groundRole(
      theme.roles.dockBar,
      ground.surface,
      ground.text,
      ground.divider,
    ),
    sheet: groundRole(
      theme.roles.sheet,
      ground.surface,
      ground.text,
      ground.divider,
    ),
    notice: groundRole(
      theme.roles.notice,
      ground.background,
      ground.mutedText,
      ground.divider,
    ),
  });
  return Object.freeze({
    ...theme,
    themeMode: "dark",
    roles,
    colors: Object.freeze({
      ...theme.colors,
      background: ground.background,
      surface: ground.surface,
      text: ground.text,
      mutedText: ground.mutedText,
      divider: ground.divider,
      error: ground.error,
      mapBackground: ground.mapBackground,
      mapRowLabel: ground.mapRowLabel,
      mapSelection: ground.mapSelection,
      mapText: ground.mapText,
    }),
  });
}

/** Converts a valid CSS colour to an alpha overlay without an opaque fallback. */
export function seatLayerPickerColorAlpha(
  color: string,
  opacity: number,
): string {
  return colorAlpha(color, opacity);
}

/**
 * The ground and the edge of a control that floats on the map. The panel's
 * `surface` and `divider` are the colours of a plate the map is drawn beside;
 * over the venue a dark one of them all but vanishes (1.14:1). A dark control
 * stands out by its fill and a light one by its edge, so they are two tokens.
 */
export function seatLayerPickerMapChromeGround(
  theme: SeatLayerPickerThemeData,
): Readonly<{ ground: string; line: string }> {
  const side = theme.themeMode === "dark"
    ? seatLayerPickerTokens.color.dark
    : seatLayerPickerTokens.color.light;
  return Object.freeze({ ground: side.chrome, line: side.chromeLine });
}
