import React from 'react';
import { I18nManager, View, type ViewStyle } from 'react-native';

import { seatLayerPickerDrawnShape } from './drawnShape';

/**
 * The zoom glyphs, measured off the reference frame rather than drawn to a
 * round number: `Icons.add_rounded` / `Icons.remove_rounded` at twenty points
 * (`picker_map_controls.dart`) print an arm 11.33 pt long and 1.33 pt thick,
 * where these were fourteen by two — a fifth too long and half again as heavy.
 */
const zoomGlyphArm = 11 + 1 / 3;
const zoomGlyphStroke = 4 / 3;

export function SeatLayerPickerPlusIcon({ color }: { readonly color: string }): React.ReactElement {
  return (
    <View style={{ backgroundColor: color, borderRadius: zoomGlyphStroke / 2, height: zoomGlyphStroke, width: zoomGlyphArm }}>
      <View
        style={{
          backgroundColor: color,
          borderRadius: zoomGlyphStroke / 2,
          height: zoomGlyphArm,
          left: (zoomGlyphArm - zoomGlyphStroke) / 2,
          position: 'absolute',
          top: (zoomGlyphStroke - zoomGlyphArm) / 2,
          width: zoomGlyphStroke,
        }}
      />
    </View>
  );
}

export function SeatLayerPickerMinusIcon({ color }: { readonly color: string }): React.ReactElement {
  return <View style={{ backgroundColor: color, borderRadius: zoomGlyphStroke / 2, height: zoomGlyphStroke, width: zoomGlyphArm }} />;
}

/** Points to the start of the line, so it is turned round with the reading direction. */
export function SeatLayerPickerBackIcon({ color }: { readonly color: string }): React.ReactElement {
  return (
    <View style={[
      seatLayerPickerDrawnShape,
      { height: 16, width: 18 },
      I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : null,
    ]}>
      <View
        style={{
          backgroundColor: color,
          height: 2,
          left: 2,
          position: 'absolute',
          top: 7,
          width: 15,
        }}
      />
      <View
        style={{
          borderColor: color,
          borderLeftWidth: 2,
          borderTopWidth: 2,
          height: 8,
          left: 1,
          position: 'absolute',
          top: 4,
          transform: [{ rotate: '-45deg' }],
          width: 8,
        }}
      />
    </View>
  );
}

/** The whole-venue frame: a corner's arm, its stroke, and the frame it stands in. */
const frameArm = 5;
const frameStroke = 5 / 3;
const frameSize = 15;

/** The four corners of a frame: the venue, whole. */
export function SeatLayerPickerFocusCornersIcon({ color }: { readonly color: string }): React.ReactElement {
  const corner = (position: ViewStyle, rotate: string) => (
    <View
      key={rotate}
      style={[
        {
          borderColor: color,
          borderLeftWidth: frameStroke,
          borderTopLeftRadius: frameStroke,
          borderTopWidth: frameStroke,
          height: frameArm,
          position: 'absolute',
          transform: [{ rotate }],
          width: frameArm,
        },
        position,
      ]}
    />
  );
  return (
    <View style={[seatLayerPickerDrawnShape, { height: frameSize, width: frameSize }]}>
      {corner({ left: 0, top: 0 }, '0deg')}
      {corner({ right: 0, top: 0 }, '90deg')}
      {corner({ bottom: 0, right: 0 }, '180deg')}
      {corner({ bottom: 0, left: 0 }, '270deg')}
    </View>
  );
}
