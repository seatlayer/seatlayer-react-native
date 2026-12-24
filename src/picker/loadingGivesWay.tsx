import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { seatLayerPickerAdaptiveStyles } from './adaptiveStyles';
import type { SeatLayerPickerController } from './controller';
import { resolveSeatLayerPickerMotion } from './motion';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { useSeatLayerVenueShownOf } from './venueSketchHooks';

/** Takes a part of the loading picture off the venue that stands on the page now. */
export function SeatLayerLoadingGivesWay({ children, style }: Readonly<{
  children?: React.ReactNode;
  style: StyleProp<ViewStyle>;
}>): React.ReactElement {
  const reduced = useSeatLayerPickerReducedMotion();
  const strength = useRef(new Animated.Value(reduced ? 0 : 1)).current;
  useEffect(() => {
    const { curve, durationMs } = resolveSeatLayerPickerMotion('exit', reduced, 'easeExit');
    if (durationMs === 0) {
      strength.setValue(0);
      return undefined;
    }
    const [x1, y1, x2, y2] = curve.cubicBezier;
    const fade = Animated.timing(strength, {
      duration: durationMs, easing: Easing.bezier(x1, y1, x2, y2), toValue: 0, useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [reduced, strength]);
  return <Animated.View pointerEvents="none" style={[style, StyleSheet.absoluteFill, { opacity: strength }]}>{children}</Animated.View>;
}

/**
 * The ground under a statement that covers the map: the loading picture, an
 * error or an empty venue.
 *
 * Under the loading picture it clears once the venue stands on the page. It
 * still takes the taps: there is no map to press yet.
 */
export function SeatLayerPickerStatusCover({ children, color, controller, loading, nativeID }: Readonly<{
  children: React.ReactNode;
  color: string;
  controller: SeatLayerPickerController;
  loading: boolean;
  nativeID: string;
}>): React.ReactElement {
  const clears = useSeatLayerVenueShownOf(controller) && loading;
  return <View
    collapsable={false}
    nativeID={nativeID}
    style={[seatLayerPickerAdaptiveStyles.owner, clears ? null : { backgroundColor: color }]}
    testID="seatlayer-status-cover"
  >
    {clears ? <SeatLayerLoadingGivesWay style={{ backgroundColor: color }} /> : null}
    {children}
  </View>;
}
