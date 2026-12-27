import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { seatLayerPickerTokens } from './tokens.g';

/** How far a placeholder fades at the end of a breath. */
const low = 0.55;

/** The slow breath of what stands in for the venue and its prices; still under reduced motion. */
export function useSeatLayerPickerLoadingBreath(): Animated.Value {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const breath = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    breath.setValue(1);
    if (reducedMotion) return undefined;
    const to = (toValue: number) => Animated.timing(breath, {
      duration: seatLayerPickerTokens.motion.durationOutsideBudget.loadingBreath,
      easing: Easing.inOut(Easing.ease), toValue, useNativeDriver: true,
    });
    const loop = Animated.loop(Animated.sequence([to(low), to(1)]));
    loop.start();
    return () => loop.stop();
  }, [breath, reducedMotion]);
  return breath;
}
