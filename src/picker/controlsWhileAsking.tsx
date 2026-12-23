import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { seatLayerPickerTokens } from './tokens.g';

const size = seatLayerPickerTokens.size;

/**
 * How far over the map's foot the level button's press target starts: its
 * middle is on the middle of the round button in the corner opposite.
 */
export const seatLayerPickerLevelButtonFoot =
  size.mapAnchorInset - (size.minimumHitTarget - size.mapControlSize) / 2;

/**
 * Holds a control of the map that leaves for as long as a card asks about a
 * seat. It keeps its place, so nothing jumps when it comes back.
 */
export function SeatLayerPickerControlsWhileAsking({ asking, children, style }: Readonly<{
  asking: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}>): React.ReactElement {
  return <View
    accessibilityElementsHidden={asking}
    importantForAccessibility={asking ? 'no-hide-descendants' : 'auto'}
    pointerEvents={asking ? 'none' : 'box-none'}
    style={[style, asking ? { opacity: 0 } : null]}
  >{children}</View>;
}
