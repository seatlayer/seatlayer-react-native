import React from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

import {
  seatLayerPickerConfirmMotionInitial, seatLayerPickerConfirmMotionPlan, seatLayerPickerConfirmMotionReduce,
  type SeatLayerPickerConfirmMotionEvent, type SeatLayerPickerConfirmMotionPlan, type SeatLayerPickerConfirmMotionState,
} from './confirmCardMotion';
import { seatLayerPickerTokens } from './tokens.g';

export interface SeatLayerPickerCardArrival {
  readonly plan: SeatLayerPickerConfirmMotionPlan;
  readonly motion: SeatLayerPickerConfirmMotionState;
  /** The latest `motion`, for an answer given between two draws. */
  readonly motionRef: React.MutableRefObject<SeatLayerPickerConfirmMotionState>;
  readonly dispatch: (kind: SeatLayerPickerConfirmMotionEvent['kind']) => void;
  /** 0 to 1 while the card comes in. */
  readonly enter: Animated.Value;
  /** 0 to 1 while the one band of light crosses the primary answer. */
  readonly invite: Animated.Value;
  /** 0 to 1 and back with each breath of the halo. */
  readonly breathe: Animated.Value;
}

/** How a card over the map comes in, and how its primary answer invites a press until the card is touched. */
export function useSeatLayerPickerCardArrival(reducedMotion: boolean, removing = false): SeatLayerPickerCardArrival {
  const plan = React.useMemo(() => seatLayerPickerConfirmMotionPlan(reducedMotion, removing), [reducedMotion, removing]);
  const [motion, setMotion] = React.useState(() => seatLayerPickerConfirmMotionInitial(plan));
  const motionRef = React.useRef(motion);
  motionRef.current = motion;
  const dispatch = React.useCallback((kind: SeatLayerPickerConfirmMotionEvent['kind']) => {
    setMotion((current) => seatLayerPickerConfirmMotionReduce(current, { kind } as never, plan));
  }, [plan]);

  const enter = React.useRef(new Animated.Value(plan.enterMs > 0 ? 0 : 1)).current;
  React.useEffect(() => {
    if (plan.enterMs === 0) { enter.setValue(1); dispatch('entered'); return undefined; }
    const animation = Animated.timing(enter, {
      duration: plan.enterMs, easing: seatLayerPickerBezier(seatLayerPickerTokens.motion.curve.spring.cubicBezier),
      toValue: 1, useNativeDriver: true,
    });
    animation.start(() => dispatch('entered'));
    return () => animation.stop();
  }, [dispatch, enter, plan.enterMs]);

  const invite = React.useRef(new Animated.Value(0)).current;
  const breathe = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (!motion.inviting || plan.inviteDelayMs === undefined) return undefined;
    const sweep = Animated.sequence([
      Animated.delay(plan.inviteDelayMs),
      Animated.timing(invite, {
        duration: plan.inviteSweepMs ?? 0, easing: seatLayerPickerBezier(seatLayerPickerTokens.motion.curve.easeEnter.cubicBezier),
        toValue: 1, useNativeDriver: true,
      }),
    ]);
    const halo = Animated.sequence([
      Animated.delay(plan.inviteBreatheDelayMs ?? 0),
      Animated.loop(Animated.sequence([
        Animated.timing(breathe, { duration: (plan.inviteBreatheMs ?? 0) / 2, easing: Easing.inOut(Easing.ease), toValue: 1, useNativeDriver: true }),
        Animated.timing(breathe, { duration: (plan.inviteBreatheMs ?? 0) / 2, easing: Easing.inOut(Easing.ease), toValue: 0, useNativeDriver: true }),
      ])),
    ]);
    sweep.start();
    halo.start();
    return () => { sweep.stop(); halo.stop(); invite.setValue(0); breathe.setValue(0); };
  }, [breathe, invite, motion.inviting, plan]);

  return { plan, motion, motionRef, dispatch, enter, invite, breathe };
}

/** The card's own way in, on top of the finger that drags it. */
export function seatLayerPickerCardArrivalStyle(enter: Animated.Value, drag: Animated.Value): object {
  return {
    opacity: enter,
    transform: [
      { translateY: drag },
      { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
      { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
    ],
  };
}

/**
 * The breath around the primary answer. It stands outside the button's paint,
 * which clips: the halo is the button swelling past its own edge, and a ring
 * inside a box that hides its overflow is never seen.
 */
export function ConfirmPrimaryHalo({ breathe, color }: Readonly<{ breathe: Animated.Value; color: string }>): React.ReactElement {
  return <Animated.View pointerEvents="none" style={[styles.halo, {
    borderColor: color,
    opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0, inviteHaloInk] }),
  }]} />;
}

export function seatLayerPickerBezier(curve: readonly number[]): ReturnType<typeof Easing.bezier> {
  return Easing.bezier(curve[0] ?? 0.2, curve[1] ?? 0.8, curve[2] ?? 0.2, curve[3] ?? 1);
}

/** How far the invite's halo reaches past the button, at full breath. */
const inviteHalo = 6;

/** How deep its colour goes. */
const inviteHaloInk = 0.35;

const styles = StyleSheet.create({
  // The breath is the button SWELLING, not a ripple leaving it: the
  // reference strokes a ring `inviteHaloSpread` wide over a box inflated by
  // half of it, so the halo reaches a full six points past the button's own
  // edge and stops there. A two-point ring reads as a focus outline.
  halo: {
    borderRadius: seatLayerPickerTokens.radius.button + inviteHalo,
    borderWidth: inviteHalo,
    bottom: -inviteHalo,
    left: -inviteHalo,
    position: 'absolute',
    right: -inviteHalo,
    top: -inviteHalo,
  },
});
