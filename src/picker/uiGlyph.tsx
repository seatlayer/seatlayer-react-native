import React from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';

import type { SeatLayerPickerUiGlyphName } from './uiGlyphs';
import { seatLayerPickerUiGlyphMasks } from './uiGlyphMasks.g';

/** A mark on one of the picker's own buttons, in the ink the button hands it. */
export function SeatLayerPickerUiGlyph({ color, name, nodeID, size, style }: Readonly<{
  color: string;
  name: SeatLayerPickerUiGlyphName;
  nodeID?: string;
  size: number;
  style?: StyleProp<ImageStyle>;
}>): React.ReactElement {
  return <Image
    accessibilityElementsHidden
    fadeDuration={0}
    importantForAccessibility="no-hide-descendants"
    source={{ uri: `data:image/png;base64,${seatLayerPickerUiGlyphMasks[name]}` }}
    style={[{ height: size, tintColor: color, width: size }, style]}
    testID={nodeID}
  />;
}
