import React from 'react';
import { View, type TextStyle } from 'react-native';

import type { SeatLayerCheckoutCtaLine } from './checkoutCta';
import { seatLayerPickerColorAlpha } from './colors';

/** The accent's part of the ground under the line's words (§3.13.15). */
const fillOpacity = .3;

/**
 * How the line's words are set: figures of one width, so that a countdown does
 * not move the button each second.
 */
export const seatLayerWaitingLineLetters: TextStyle = {
  fontVariant: ['tabular-nums'],
  textAlign: 'center',
};

/**
 * `label` with each figure as wide as the others, to measure a countdown once
 * and not again each second.
 */
export function seatLayerWaitingLineMeasure(label: string): string {
  return label.replace(/[0-9]/g, '0').replace(/[\u0660-\u0669]/g, '\u0668').replace(/[\u06F0-\u06F9]/g, '\u06F8');
}

/**
 * The ink of a disabled button. Over the painted part the muted words are too
 * faint to read, so they take the ink of the text.
 */
export function seatLayerWaitingLineInk(
  colors: Readonly<{ mutedText: string; text: string }>,
  line: SeatLayerCheckoutCtaLine | undefined,
): string {
  return line === undefined || line.fill === null ? colors.mutedText : colors.text;
}

/**
 * How far the buyer has come, painted on the button's own ground from the
 * reading start, under the words. The button keeps it inside its corner.
 */
export function SeatLayerWaitingLineFill({ accent, disabled, line }: Readonly<{
  accent: string;
  disabled: boolean;
  line: SeatLayerCheckoutCtaLine | undefined;
}>): React.ReactElement | null {
  if (!disabled || line === undefined || line.fill === null || line.fill <= 0) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        backgroundColor: seatLayerPickerColorAlpha(accent, fillOpacity),
        bottom: 0,
        position: 'absolute',
        start: 0,
        top: 0,
        width: `${line.fill}%`,
      }}
      testID="seatlayer-line-fill"
    />
  );
}
