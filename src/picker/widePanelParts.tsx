import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type DimensionValue } from 'react-native';

import { seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerLineStart } from './drawnShape';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { seatLayerPickerTokens } from './tokens.g';

const { motion, radius, size } = seatLayerPickerTokens;

/**
 * Whether the best-seats card stands in the same panel as the checkout button.
 * With an empty cart the button then names the way to seats and is off: the
 * card over it is that way.
 */
const BestSeatsBesideContext = createContext(false);
export const SeatLayerBestSeatsBesideProvider = BestSeatsBesideContext.Provider;
export function useSeatLayerBestSeatsBeside(): boolean {
  return useContext(BestSeatsBesideContext);
}

/**
 * A heading in the side panel, drawn in the letters it is given: capitals made
 * in code are wrong in Turkish.
 */
export function SeatLayerPickerWidePanelHeading({ children, seats = false }: Readonly<{
  children: string;
  /** The heading over the buyer's seats stands a little further from what is above it. */
  seats?: boolean;
}>): React.ReactElement {
  const { colors, fontFamily } = useSeatLayerPickerScope().resolvedTheme;
  return <Text
    accessibilityRole="header"
    maxFontSizeMultiplier={seatLayerPickerTypeScaleClamp('sheet')}
    numberOfLines={2}
    style={[styles.heading, seats ? styles.seatsHeading : null, { color: colors.mutedText, fontFamily }]}
    testID={seats ? 'seatlayer-wide-heading-seats' : 'seatlayer-wide-heading-prices'}
  >{children}</Text>;
}

/** The three prices that are not there yet, as shares of the panel's own width. */
const priceBars = ['70%', '55%', '62%'] as const;
const summaryBar = '40%';
/** How far the bars fade at the end of a breath. */
const breathLow = 0.55;

/**
 * The panel until the first snapshot is there. It has the shape it is about to
 * take, in grey bars, so that nothing jumps when the prices land.
 *
 * The bars say nothing to a screen reader: the map beside them announces that
 * the page loads.
 */
export function SeatLayerPickerWidePanelLoading(): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const breath = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    breath.setValue(1);
    if (reducedMotion) return undefined;
    const to = (toValue: number) => Animated.timing(breath, {
      duration: motion.durationOutsideBudget.loadingBreath, easing: Easing.inOut(Easing.ease), toValue, useNativeDriver: true,
    });
    const loop = Animated.loop(Animated.sequence([to(breathLow), to(1)]));
    loop.start();
    return () => loop.stop();
  }, [breath, reducedMotion]);
  const { divider } = scope.resolvedTheme.colors;
  const bar = (width: DimensionValue) => <View key={String(width)} style={[styles.bar, { backgroundColor: divider, width }]} />;
  const silent = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
  return <View style={styles.loading} testID="seatlayer-wide-loading">
    <SeatLayerPickerWidePanelHeading>{scope.strings.translate('ticketPrices')}</SeatLayerPickerWidePanelHeading>
    <Animated.View {...silent} style={[styles.priceBars, { opacity: breath }]}>{priceBars.map(bar)}</Animated.View>
    <Animated.View {...silent} style={[styles.footBars, { opacity: breath }]}>
      {bar(summaryBar)}
      <View style={[styles.button, { backgroundColor: divider }]} />
    </Animated.View>
  </View>;
}

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  heading: {
    ...seatLayerPickerLineStart,
    fontSize: size.widePanelHeadingFontSize,
    fontWeight: '700',
    paddingBottom: size.widePanelHeadingPadBottom,
    paddingHorizontal: size.widePanelPadX,
    paddingTop: size.widePanelHeadingPadTop,
  },
  seatsHeading: { paddingTop: size.widePanelSeatsHeadingPadTop },
  loading: { flex: 1 },
  priceBars: { gap: size.widePanelPlaceholderBarGap, paddingHorizontal: size.widePanelPadX, paddingVertical: 4 },
  footBars: {
    gap: size.widePanelPlaceholderBarGap,
    marginTop: 'auto',
    paddingBottom: 12,
    paddingHorizontal: size.widePanelPadX,
    paddingTop: 8,
  },
  bar: { borderRadius: size.widePanelPlaceholderBarHeight / 2, height: size.widePanelPlaceholderBarHeight },
  button: { borderRadius: radius.peekButton, height: size.widePanelPlaceholderButtonHeight },
}));
