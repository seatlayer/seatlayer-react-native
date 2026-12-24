import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';

import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { chartSeatLayerPickerColor } from './chartColor';
import { seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerReadableAccent } from './confirmCardIdentity';
import { seatLayerPickerLineStart } from './drawnShape';
import { SeatLayerOfferMark } from './offerMark';
import { blendSeatLayerPickerColor } from './pickerNavigation';
import { useSeatLayerPickerPriceFilter } from './priceFilter';
import { seatLayerPickerPriceLines, seatLayerPickerPriceRange, seatLayerPickerSpokenPrice } from './priceLines';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { resolveSeatLayerPickerStyles } from './styles';
import { supportsSeatLayerPickerSurface } from './surfaces';
import { seatLayerPickerTokens } from './tokens.g';

const { opacity, radius, size } = seatLayerPickerTokens;
/** How much of the accent lies behind the price the map is narrowed to. */
const chosenWash = 0.09;

/**
 * The side panel's prices: one row for each ticket type, with its colour, its
 * name and its price, and one for its whole suites where single seats sell too.
 * A row is the toggle a chip is on the phone.
 *
 * A long list scrolls in a bound of its own, so the buyer's seats stay in view.
 */
export function SeatLayerPickerWidePriceList(): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const { disabled, toggle } = useSeatLayerPickerPriceFilter(scope);
  const { snapshot, strings, resolvedTheme: { colors, fontFamily } } = scope;
  const lines = seatLayerPickerPriceLines(scope);
  if (snapshot === undefined || lines.length === 0 ||
    !supportsSeatLayerPickerSurface(scope.controller, ['native-chrome-contract-v1'], [])) return null;
  const slots = resolveSeatLayerPickerStyles(scope.styles, undefined);
  const clamp = seatLayerPickerTypeScaleClamp('sheet');
  const chosenGround = blendSeatLayerPickerColor(colors.accent, colors.surface, chosenWash, colors.surface);
  const accentInk = seatLayerPickerReadableAccent(colors.accent, colors.surface, chosenGround, colors.text);
  return <View style={[styles.list, slots.legendContainer]} testID="seatlayer-wide-prices">
    <ScrollView nestedScrollEnabled style={styles.scroller}>
      {lines.map((line) => {
        const { before, category, offer, ofSuites, soldOut } = line;
        const chosen = snapshot.map.categoryFilter.includes(category.key);
        const price = seatLayerPickerPriceRange(line);
        const ink: TextStyle = { color: soldOut ? colors.mutedText : chosen ? accentInk : colors.text, fontFamily };
        return <Pressable
          accessibilityLabel={seatLayerPickerSpokenPrice(line, price, strings.translate('soldOutTitle'))}
          accessibilityRole="button"
          accessibilityState={{ disabled, selected: chosen }}
          disabled={disabled}
          hitSlop={rowReach}
          key={`${category.key} ${ofSuites}`}
          onPress={() => toggle(category.key)}
          style={({ pressed }) => pressed ? styles.pressed : null}
          testID={`seatlayer-wide-price-${category.key}${ofSuites ? '-suites' : ''}`}
        >
          <View style={[
            styles.row,
            chosen ? { backgroundColor: seatLayerPickerColorAlpha(colors.accent, chosenWash) } : null,
            slots.legendChipContainer,
          ]}>
            <View style={styles.words}>
              <View style={[styles.dot, {
                backgroundColor: soldOut ? colors.mutedText : chartSeatLayerPickerColor(category.color, colors.accent),
                opacity: soldOut ? opacity.legendSoldOut : 1,
              }]} />
              <Text maxFontSizeMultiplier={clamp} numberOfLines={1} style={[styles.name, ink, slots.legendChipText]}>{line.label}</Text>
              {offer?.name && !soldOut
                ? <SeatLayerOfferMark color={accentInk} earlyBird={offer.earlyBird} theme={scope.resolvedTheme} />
                : null}
            </View>
            {price === undefined ? null : <View style={styles.amounts}>
              {before === undefined ? null : <Text
                maxFontSizeMultiplier={clamp}
                numberOfLines={1}
                style={[styles.before, { color: colors.mutedText, fontFamily }]}
              >{before}</Text>}
              <Text
                maxFontSizeMultiplier={clamp}
                style={[styles.price, ink, soldOut ? styles.struck : null, slots.legendChipText]}
              >{price}</Text>
            </View>}
          </View>
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}

/** A row is drawn a little lower than a finger's target. */
const rowReach = { bottom: (size.minimumHitTarget - size.widePriceRowHeight) / 2, top: (size.minimumHitTarget - size.widePriceRowHeight) / 2 };

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  // The words are in line with the panel's headings, the row's ground is not.
  list: { paddingHorizontal: size.widePanelPadX - size.widePriceRowPadX },
  scroller: { flexGrow: 0, maxHeight: size.widePriceListMaxHeight },
  row: {
    alignContent: 'center',
    alignItems: 'center',
    borderRadius: radius.control,
    // Where a long price in large text leaves the name under this share of the
    // row, the price goes under it: a price says nothing without its name.
    columnGap: size.widePriceDotGap,
    flexDirection: 'row',
    flexWrap: 'wrap',
    minHeight: size.widePriceRowHeight,
    paddingHorizontal: size.widePriceRowPadX,
  },
  pressed: { opacity: 0.72 },
  dot: {
    borderRadius: size.widePriceDotSize / 2,
    height: size.widePriceDotSize,
    marginEnd: size.widePriceDotGap - 5,
    width: size.widePriceDotSize,
  },
  words: { alignItems: 'center', flexBasis: '40%', flexDirection: 'row', flexGrow: 1, flexShrink: 1, gap: 5 },
  amounts: { alignItems: 'center', columnGap: size.widePriceDotGap, flexDirection: 'row', marginStart: 'auto', maxWidth: '100%' },
  name: { ...seatLayerPickerLineStart, flexShrink: 1, fontSize: size.widePriceFontSize, fontWeight: '600' },
  price: { flexShrink: 1, fontSize: size.widePriceFontSize, fontVariant: ['tabular-nums'], fontWeight: '800' },
  before: { flexShrink: 0, fontSize: 11, fontVariant: ['tabular-nums'], textDecorationLine: 'line-through' },
  struck: { textDecorationLine: 'line-through' },
}));
