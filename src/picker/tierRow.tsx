import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import type { SeatLayerPriceOffer } from '../types';
import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerMarkContrast } from './confirmCardIdentity';
import { seatLayerPickerInkOnQuiet, seatLayerPickerQuietGround } from './confirmCardTheme';
import { seatLayerPickerLineStart } from './drawnShape';
import { SeatLayerOfferBadge } from './offerMark';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

const size = seatLayerPickerTokens.size;
/** The ring round the chosen row, and the edge of the mark in the others. */
const ring = 2;
/** How much of the chosen row's mark is filled, from its edge inwards. */
const filled = 6;

/**
 * One ticket type, as a row the buyer presses: a mark, its name with its offer
 * and its guidance under it, and its price at the end.
 *
 * The chosen row carries a filled mark and a ring of the accent. A brand colour
 * too close to the row's ground draws both in its readable shade.
 */
export function SeatLayerPickerTierRow(props: Readonly<{
  /** How far the text size setting may grow the row's words; as far as it likes without. */
  clamp?: number;
  disabled: boolean;
  guidance?: string;
  name: string;
  /** The ticket offer that sets the price. */
  offer?: Readonly<SeatLayerPriceOffer> | null;
  onPress: () => void;
  paintStyle?: StyleProp<ViewStyle>;
  /** Undefined draws none. */
  price?: string;
  selected: boolean;
  textStyle?: StyleProp<TextStyle>;
  theme: Pick<SeatLayerPickerThemeData, 'colors' | 'fontFamily' | 'themeMode'>;
}>): React.ReactElement {
  const { clamp, disabled, guidance, offer, price, selected, theme: { colors, fontFamily } } = props;
  const ground = seatLayerPickerQuietGround(colors);
  const muted = colors.mutedText ?? colors.text;
  const mark = seatLayerPickerInkOnQuiet(colors, colors.accent, seatLayerPickerMarkContrast);
  const words = [styles.name, { color: colors.text, fontFamily }, props.textStyle];
  return <Pressable
    accessibilityLabel={[props.name, offer?.name, price, guidance].filter(Boolean).join(' · ')}
    accessibilityRole="radio"
    accessibilityState={{ checked: selected, disabled }}
    disabled={disabled}
    onPress={props.onPress}
    style={styles.hit}
  ><View style={[styles.paint, { backgroundColor: ground, borderColor: selected ? mark : ground }, props.paintStyle]}>
      <View style={[styles.mark, { borderColor: selected ? mark : muted, borderWidth: selected ? filled : ring }]} />
      <View style={styles.words}>
        <View style={styles.nameLine}>
          <Text maxFontSizeMultiplier={clamp} style={[words, styles.whole]}>{props.name}</Text>
          {offer?.name ? <SeatLayerOfferBadge
            color={seatLayerPickerInkOnQuiet(colors, colors.accent)}
            earlyBird={offer.earlyBird}
            name={offer.name}
            textStyle={props.textStyle}
            theme={props.theme}
          /> : null}
        </View>
        {guidance ? <Text
          maxFontSizeMultiplier={clamp}
          style={[styles.guidance, { color: seatLayerPickerInkOnQuiet(colors, muted), fontFamily }, props.textStyle]}
        >{guidance}</Text> : null}
      </View>
      {price === undefined ? null
        : <Text maxFontSizeMultiplier={clamp} numberOfLines={1} style={[words, styles.price]}>{price}</Text>}
    </View></Pressable>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  hit: { justifyContent: 'center', minHeight: size.minimumHitTarget },
  paint: {
    alignItems: 'center',
    borderRadius: seatLayerPickerTokens.radius.confirmTier,
    borderWidth: ring,
    flexDirection: 'row',
    gap: size.confirmTierMarkGap,
    minHeight: size.confirmTierHeight,
    paddingHorizontal: size.confirmTierPadX - ring,
    paddingVertical: size.confirmTierPadY - ring,
  },
  mark: { borderRadius: size.confirmTierMark / 2, height: size.confirmTierMark, width: size.confirmTierMark },
  words: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
  nameLine: { alignItems: 'center', columnGap: 8, flexDirection: 'row', flexWrap: 'wrap', rowGap: 2 },
  whole: { flexShrink: 1 },
  name: {
    ...seatLayerPickerLineStart,
    fontSize: size.confirmTierFontSize, fontWeight: '600', lineHeight: size.confirmTierFontSize * 1.3,
  },
  guidance: {
    ...seatLayerPickerLineStart,
    fontSize: size.confirmTierNoteFontSize, fontWeight: '400', lineHeight: size.confirmTierNoteFontSize * 1.3, marginTop: 2,
  },
  price: { flexShrink: 0, fontVariant: ['tabular-nums'] },
}));
