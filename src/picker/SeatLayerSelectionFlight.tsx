import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { seatLayerPickerBold } from './boldText';
import { seatLayerPickerBezier } from './cardPresence';
import { seatLayerPickerContrastRatio } from './confirmCardIdentity';
import { seatLayerPickerConfirmMotionPlan } from './confirmCardMotion';
import { seatLayerPickerDrawnShape } from './drawnShape';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { seatLayerPickerTokens } from './tokens.g';

export interface SeatLayerSelectionFlightMoment {
  readonly id: number;
  readonly color: string;
  /** What went to the cart: the seat's own label, or how many seats. */
  readonly label: string;
  readonly fontFamily?: string;
  readonly from: Readonly<{ x: number; y: number }>;
  readonly to: Readonly<{ x: number; y: number }>;
  /** Past the cart is the end of the screen: the chip stops there and does not swing. */
  readonly calm?: boolean;
}

/** The part of the way in which the chip comes up to its full size. */
const rise = 0.2;
/** Wide enough for any label: the chip is centred on its path whatever it says. */
const track = 240;
const height = 24;

/** §3.8.4 — the ticket itself, on its way from the card to the cart. */
export function SeatLayerSelectionFlight({ moment, onComplete }: Readonly<{
  moment: SeatLayerSelectionFlightMoment;
  onComplete: (id: number) => void;
}>): React.ReactElement | null {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const time = useRef(new Animated.Value(0)).current;
  const way = useRef(new Animated.Value(0)).current;
  const completeRef = useRef(onComplete);
  useLayoutEffect(() => { completeRef.current = onComplete; }, [onComplete]);
  useEffect(() => {
    const plan = seatLayerPickerConfirmMotionPlan(reducedMotion);
    time.setValue(0);
    way.setValue(0);
    if (!plan.flight) {
      completeRef.current(moment.id);
      return undefined;
    }
    const run = (value: Animated.Value, easing: (part: number) => number) => Animated.timing(value, {
      duration: plan.flightMs, easing, toValue: 1, useNativeDriver: true,
    });
    const { easeEnter, spring } = seatLayerPickerTokens.motion.curve;
    const travel = run(way, seatLayerPickerBezier((moment.calm === true ? easeEnter : spring).cubicBezier));
    const life = run(time, Easing.linear);
    travel.start();
    life.start(({ finished }) => { if (finished) completeRef.current(moment.id); });
    return () => { travel.stop(); life.stop(); };
  }, [moment.calm, moment.id, reducedMotion, time, way]);
  if (reducedMotion) return null;
  const dark = seatLayerPickerContrastRatio('#111111', moment.color);
  const light = seatLayerPickerContrastRatio('#FFFFFF', moment.color);
  return <View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    pointerEvents="none"
    style={styles.overlay}
    testID="seatlayer-selection-flight"
  >
    <Animated.View style={[styles.track, {
      opacity: time.interpolate({ inputRange: [0, rise, 1], outputRange: [0, 1, .15] }),
      transform: [
        { translateX: way.interpolate({ inputRange: [0, 1], outputRange: [moment.from.x, moment.to.x] }) },
        { translateY: way.interpolate({ inputRange: [0, 1], outputRange: [moment.from.y, moment.to.y] }) },
        { scale: time.interpolate({ inputRange: [0, rise, 1], outputRange: [.6, 1, .55] }) },
      ],
    }]}>
      <View style={[styles.chip, { backgroundColor: moment.color }]} testID="seatlayer-selection-flight-chip">
        <Text allowFontScaling={false} numberOfLines={1} style={{
          // Read off a colour nobody chose for legibility.
          color: dark >= light ? '#111111' : '#FFFFFF',
          fontFamily: moment.fontFamily,
          fontSize: 11,
          fontWeight: seatLayerPickerBold(700),
        }}>{moment.label}</Text>
      </View>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  overlay: { ...seatLayerPickerDrawnShape, bottom: 0, left: 0, position: 'absolute', right: 0, top: 0, zIndex: 80 },
  track: { alignItems: 'center', left: -track / 2, position: 'absolute', top: -height / 2, width: track },
  chip: {
    alignItems: 'center', borderRadius: seatLayerPickerTokens.radius.pill, height, justifyContent: 'center',
    maxWidth: track, minWidth: height, paddingHorizontal: 7,
  },
});
