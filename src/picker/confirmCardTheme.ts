import { blendSeatLayerPickerColor, seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerReadableAccent } from './confirmCardIdentity';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

/** The colours the seat card is drawn in. */
export interface ConfirmCardTheme {
  readonly surface: string;
  readonly text: string;
  readonly mutedText: string;
  readonly divider: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly warnText: string;
  readonly premiumText: string;
  /** The ground of everything on the card that is not its answer: the text's own colour, barely there. */
  readonly quiet: string;
  /** Soft words on `quiet`. */
  readonly mutedOnQuiet: string;
  /** The accent as an ink on `quiet`. */
  readonly accentOnQuiet: string;
  readonly fontFamily?: string;
}

/** The ground of the card's boxes, its ticket types and its quiet buttons. */
export function seatLayerPickerQuietGround(colors: Readonly<{ surface: string; text: string }>): string {
  return blendSeatLayerPickerColor(
    colors.text, colors.surface, seatLayerPickerTokens.opacity.confirmQuiet, colors.surface,
  );
}

/**
 * `ink` as it is drawn on the quiet ground, which is a little darker than the
 * surface the theme chose it for: nearer to the text where it could not be read
 * there.
 */
export function seatLayerPickerInkOnQuiet(
  colors: Readonly<{ surface: string; text: string }>, ink: string, floor?: number,
): string {
  const ground = seatLayerPickerQuietGround(colors);
  return seatLayerPickerReadableAccent(ink, ground, ground, colors.text, floor);
}

/** The picker's colours, as the seat card uses them. */
export function seatLayerPickerConfirmCardTheme(
  scope: { readonly resolvedTheme: Pick<SeatLayerPickerThemeData, 'colors' | 'fontFamily'> },
): ConfirmCardTheme {
  const { colors, fontFamily } = scope.resolvedTheme;
  const mutedText = colors.mutedText ?? colors.text;
  return Object.freeze({
    accent: colors.accent,
    accentOnQuiet: seatLayerPickerInkOnQuiet(colors, colors.accent),
    divider: colors.divider,
    fontFamily,
    mutedOnQuiet: seatLayerPickerInkOnQuiet(colors, mutedText),
    mutedText,
    onAccent: colors.onAccent,
    premiumText: colors.premiumText ?? colors.text,
    quiet: seatLayerPickerQuietGround(colors),
    surface: colors.surface,
    text: colors.text,
    warnText: colors.warnText ?? colors.text,
  });
}

/**
 * The plate under a button on a picture, dark in both themes: a photograph can
 * be any colour, and white on near black is read on all of them.
 */
export const seatLayerPickerPicturePlate = seatLayerPickerColorAlpha(
  '#0F1117', seatLayerPickerTokens.opacity.confirmPlate,
);

/** What stands on the picture plate. */
export const seatLayerPickerPlateInk = '#FFFFFF';
