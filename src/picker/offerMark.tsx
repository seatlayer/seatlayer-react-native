import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { blendSeatLayerPickerColor } from './colors';
import { seatLayerPickerReadableAccent } from './confirmCardIdentity';
import { seatLayerPickerLineStart } from './drawnShape';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

/**
 * The mark of an offer: a ticket tag in `color`, or the early bird's orange tag
 * with a percent sign. React Native draws no gradient, so the early bird's is
 * the middle colour of its two.
 *
 * It says nothing to a screen reader. Whoever places it reads out the offer's
 * name.
 */
export function SeatLayerOfferMark({ color, earlyBird, size = seatLayerPickerTokens.size.offerMarkSize, theme }: Readonly<{
  color: string;
  earlyBird: boolean;
  size?: number;
  theme: Pick<SeatLayerPickerThemeData, 'themeMode'>;
}>): React.ReactElement {
  const { offerGold, offerGoldDeep } = seatLayerPickerTokens.color[theme.themeMode];
  return <SeatLayerPickerUiGlyph
    color={earlyBird ? blendSeatLayerPickerColor(offerGoldDeep, offerGold, 0.5, offerGold) : color}
    name={earlyBird ? 'earlyBird' : 'offer'}
    nodeID={earlyBird ? 'seatlayer-offer-mark-early-bird' : 'seatlayer-offer-mark'}
    size={size}
  />;
}

/** The accent as the ink of a mark or a word on the picker's own grounds. */
export function seatLayerOfferInk({ colors }: Pick<SeatLayerPickerThemeData, 'colors'>): string {
  return seatLayerPickerReadableAccent(colors.accent, colors.surface, colors.background, colors.text);
}

/** The mark and the name of an offer in one line, where it says that a price is on offer. */
export function SeatLayerOfferBadge({ color, earlyBird, name, textStyle, theme }: Readonly<{
  color: string;
  earlyBird: boolean;
  name: string;
  textStyle?: StyleProp<TextStyle>;
  theme: Pick<SeatLayerPickerThemeData, 'fontFamily' | 'themeMode'>;
}>): React.ReactElement {
  return <View style={styles.badge} testID="seatlayer-offer-badge">
    <SeatLayerOfferMark color={color} earlyBird={earlyBird} size={badgeMarkSize} theme={theme} />
    <Text
      maxFontSizeMultiplier={seatLayerPickerTypeScaleClamp('sheet')}
      style={[styles.name, { fontFamily: theme.fontFamily }, textStyle, { color }]}
    >{name}</Text>
  </View>;
}

const badgeMarkSize = 13;

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  badge: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  name: { ...seatLayerPickerLineStart, flexShrink: 1, fontSize: 11, fontWeight: '700', lineHeight: 11 * 1.3 },
}));
