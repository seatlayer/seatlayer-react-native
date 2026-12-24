import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';

import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { chartSeatLayerPickerColor } from './chartColor';
import { seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerReadableAccent } from './confirmCardIdentity';
import { seatLayerPickerLineStart } from './drawnShape';
import { formatSeatLayerPickerMoney } from './format';
import { SeatLayerOfferMark } from './offerMark';
import { blendSeatLayerPickerColor } from './pickerNavigation';
import { useSeatLayerPickerPriceFilter } from './priceFilter';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { seatLayerPickerLegendChipText, seatLayerPickerLegendSoldOut } from './SeatLayerPriceLegend';
import { resolveSeatLayerPickerStyles } from './styles';
import { supportsSeatLayerPickerSurface } from './surfaces';
import { seatLayerPickerTokens } from './tokens.g';

const { opacity, radius, size } = seatLayerPickerTokens;
/** How much of the accent lies behind the price the map is narrowed to. */
const chosenWash = 0.09;

/**
 * The side panel's prices: one row for each ticket type, with its colour, its
 * name and its price. A row is the toggle a chip is on the phone.
 *
 * A long list scrolls in a bound of its own, so the buyer's seats stay in view.
 */
export function SeatLayerPickerWidePriceList(): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const { disabled, toggle } = useSeatLayerPickerPriceFilter(scope);
  const { snapshot, strings, resolvedTheme: { colors, fontFamily } } = scope;
  const categories = snapshot?.categories.filter((category) => !category.notForSale) ?? [];
  if (snapshot === undefined || categories.length === 0 ||
    !supportsSeatLayerPickerSurface(scope.controller, ['native-chrome-contract-v1'], [])) return null;
  const slots = resolveSeatLayerPickerStyles(scope.styles, undefined);
  const clamp = seatLayerPickerTypeScaleClamp('sheet');
  const chosenGround = blendSeatLayerPickerColor(colors.accent, colors.surface, chosenWash, colors.surface);
  const accentInk = seatLayerPickerReadableAccent(colors.accent, colors.surface, chosenGround, colors.text);
  return <View style={[styles.list, slots.legendContainer]} testID="seatlayer-wide-prices">
    <ScrollView nestedScrollEnabled style={styles.scroller}>
      {categories.map((category) => {
        const chosen = snapshot.map.categoryFilter.includes(category.key);
        const soldOut = seatLayerPickerLegendSoldOut(category);
        const money = (amount: number) => formatSeatLayerPickerMoney(
          amount, snapshot.currency, scope.pricing?.formatter, scope.reportError, strings.locale,
        );
        const text = seatLayerPickerLegendChipText(category, money);
        // Where there is no price the chip says the name, which stands here already.
        const price = text === category.label ? undefined : text;
        const { onOffer } = category;
        const before = price === undefined || soldOut ? null : onOffer?.previousPrice ?? null;
        const ink: TextStyle = { color: soldOut ? colors.mutedText : chosen ? accentInk : colors.text, fontFamily };
        return <Pressable
          accessibilityLabel={[
            category.label, price, onOffer?.name, soldOut ? strings.translate('soldOutTitle') : undefined,
          ].filter(Boolean).join(', ')}
          accessibilityRole="button"
          accessibilityState={{ disabled, selected: chosen }}
          disabled={disabled}
          hitSlop={rowReach}
          key={category.key}
          onPress={() => toggle(category.key)}
          style={({ pressed }) => pressed ? styles.pressed : null}
          testID={`seatlayer-wide-price-${category.key}`}
        >
          <View style={[
            styles.row,
            chosen ? { backgroundColor: seatLayerPickerColorAlpha(colors.accent, chosenWash) } : null,
            slots.legendChipContainer,
          ]}>
            <View style={[styles.dot, {
              backgroundColor: soldOut ? colors.mutedText : chartSeatLayerPickerColor(category.color, colors.accent),
              opacity: soldOut ? opacity.legendSoldOut : 1,
            }]} />
            <View style={styles.words}>
              <Text maxFontSizeMultiplier={clamp} numberOfLines={1} style={[styles.name, ink, slots.legendChipText]}>{category.label}</Text>
              {onOffer?.name && !soldOut
                ? <SeatLayerOfferMark color={accentInk} earlyBird={onOffer.earlyBird} theme={scope.resolvedTheme} />
                : null}
            </View>
            {before === null ? null : <Text
              maxFontSizeMultiplier={clamp}
              numberOfLines={1}
              style={[styles.before, { color: colors.mutedText, fontFamily }]}
            >{money(before)}</Text>}
            {price === undefined ? null : <Text
              maxFontSizeMultiplier={clamp}
              numberOfLines={1}
              style={[styles.price, ink, soldOut ? styles.struck : null, slots.legendChipText]}
            >{price}</Text>}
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
    alignItems: 'center',
    borderRadius: radius.control,
    flexDirection: 'row',
    gap: size.widePriceDotGap,
    minHeight: size.widePriceRowHeight,
    paddingHorizontal: size.widePriceRowPadX,
  },
  pressed: { opacity: 0.72 },
  dot: { borderRadius: size.widePriceDotSize / 2, height: size.widePriceDotSize, width: size.widePriceDotSize },
  words: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 5 },
  name: { ...seatLayerPickerLineStart, flexShrink: 1, fontSize: size.widePriceFontSize, fontWeight: '600' },
  price: { flexShrink: 0, fontSize: size.widePriceFontSize, fontVariant: ['tabular-nums'], fontWeight: '800' },
  before: { flexShrink: 0, fontSize: 11, fontVariant: ['tabular-nums'], textDecorationLine: 'line-through' },
  struck: { textDecorationLine: 'line-through' },
}));
