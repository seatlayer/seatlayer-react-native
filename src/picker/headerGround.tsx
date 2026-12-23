import React from 'react';
import { StyleSheet, View } from 'react-native';

import type { SeatLayerPickerStyles } from './styles';
import type { SeatLayerPickerThemeData } from './theme';

/** What the header is painted on when the host's header style names no colour. */
export function seatLayerPickerHeaderGround(theme: SeatLayerPickerThemeData): string {
  return theme.roles?.header?.background ?? theme.colors.background;
}

/** The strip under the system's status bar, in one colour with the header below it. */
export function SeatLayerPickerStatusBarGround({ height, styles, theme }: Readonly<{
  height: number;
  styles: SeatLayerPickerStyles;
  theme: SeatLayerPickerThemeData;
}>): React.ReactElement | null {
  if (height <= 0) return null;
  const own = StyleSheet.flatten(styles.headerContainer)?.backgroundColor;
  return <View
    accessible={false}
    pointerEvents="none"
    style={[nativeStyles.strip, { backgroundColor: own ?? seatLayerPickerHeaderGround(theme), height }]}
    testID="seatlayer-status-bar-ground"
  />;
}

const nativeStyles = StyleSheet.create({
  strip: { left: 0, position: 'absolute', right: 0, top: 0 },
});
