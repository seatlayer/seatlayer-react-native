import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import type { SeatLayerPriceOffer } from '../types';
import { seatLayerPickerBoldStyles } from './boldText';
import { blendSeatLayerPickerColor } from './colors';
import { seatLayerPickerInnerCorners } from './confirmCardFace';
import { seatLayerPickerMarkContrast, seatLayerPickerReadableAccent } from './confirmCardIdentity';
import { seatLayerPickerLineStart } from './drawnShape';
import { SeatLayerOfferBadge } from './offerMark';
import type { SeatLayerPickerThemeData } from './theme';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * One ticket type, as a row the buyer presses: its name with its offer and its
 * guidance under it, and its price at the end.
 *
 * The chosen row is marked three ways at once, by an accent edge, an accent
 * wash and a rail at its start, because on a phone the difference between two
 * rows a few points apart has to survive a glance.
 */
export function SeatLayerPickerTierRow(props: Readonly<{
  compact: boolean;
  disabled: boolean;
  guidance?: string;
  name: string;
  /** The ticket offer that sets the price. */
  offer?: Readonly<SeatLayerPriceOffer> | null;
  onPress: () => void;
  paintStyle?: StyleProp<ViewStyle>;
  price: string;
  selected: boolean;
  textStyle?: StyleProp<TextStyle>;
  theme: Pick<SeatLayerPickerThemeData, 'colors' | 'fontFamily' | 'themeMode'>;
}>): React.ReactElement {
  const { compact, disabled, guidance, offer, selected, theme: { colors, fontFamily } } = props;
  const words = [props.name, offer?.name, props.price, guidance].filter(Boolean).join(' · ');
  const chosenGround = blendSeatLayerPickerColor(colors.accent, colors.surface, 0.13, colors.surface);
  // A pale brand colour, or a dark one on a dark card, still marks the choice.
  const mark = seatLayerPickerReadableAccent(colors.accent, chosenGround, chosenGround, colors.text, seatLayerPickerMarkContrast);
  // A shade off the surface, so the rows read as choices on the card rather
  // than as lines ruled across it.
  const ground = selected ? chosenGround : blendSeatLayerPickerColor(colors.background, colors.surface, 0.72, colors.surface);
  const paint = StyleSheet.flatten([styles.paint, compact ? styles.paintCompact : null, {
    backgroundColor: ground,
    borderColor: selected ? mark : colors.divider,
  }, props.paintStyle]) as ViewStyle;
  const edge = typeof paint.borderWidth === 'number' ? paint.borderWidth : 0;
  return <Pressable
    accessibilityLabel={words}
    accessibilityRole="radio"
    accessibilityState={{ checked: selected, disabled }}
    disabled={disabled}
    onPress={props.onPress}
    style={styles.hit}
  ><View style={paint}>
      {selected ? <View pointerEvents="none" style={[styles.railRoom, seatLayerPickerInnerCorners(paint, edge)]}>
        <View style={[styles.rail, { backgroundColor: mark }]} />
      </View> : null}
      <View style={styles.words}>
        <Text style={[styles.name, { color: colors.text, fontFamily }, props.textStyle]}>{props.name}</Text>
        {offer?.name ? <View style={styles.offer}><SeatLayerOfferBadge
          color={seatLayerPickerReadableAccent(colors.accent, ground, ground, colors.text)}
          earlyBird={offer.earlyBird}
          name={offer.name}
          textStyle={props.textStyle}
          theme={props.theme}
        /></View> : null}
        {guidance ? <Text style={[
          styles.guidance, { color: selected ? colors.text : colors.mutedText, fontFamily }, props.textStyle,
        ]}>{guidance}</Text> : null}
      </View>
      <Text numberOfLines={1} style={[styles.price, { color: colors.text, fontFamily }, props.textStyle]}>{props.price}</Text>
    </View></Pressable>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  hit: { justifyContent: 'center', minHeight: seatLayerPickerTokens.size.minimumHitTarget },
  paint: {
    alignItems: 'center',
    borderRadius: seatLayerPickerTokens.radius.button,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 9,
    minHeight: seatLayerPickerTokens.size.confirmActionHeight,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  paintCompact: { minHeight: seatLayerPickerTokens.size.confirmTierHeight, paddingHorizontal: 10 },
  railRoom: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  rail: { bottom: 0, position: 'absolute', start: 0, top: 0, width: 3 },
  words: { flexBasis: 0, flexGrow: 1, flexShrink: 1 },
  name: { ...seatLayerPickerLineStart, fontSize: 12.5, fontWeight: '800' },
  offer: { marginTop: 1 },
  guidance: { ...seatLayerPickerLineStart, fontSize: 10.5, lineHeight: 10.5 * 1.3, marginTop: 1 },
  price: { flexShrink: 0, fontSize: 13, fontVariant: ['tabular-nums'], fontWeight: '800' },
}));
