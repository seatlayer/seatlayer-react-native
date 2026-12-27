import React, { createContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, Easing, I18nManager, PanResponder, View, type ViewStyle } from 'react-native';

import { seatLayerCartSwipeCommits, seatLayerCartSwipeTravel } from './cartSwipe';
import { resolveSeatLayerPickerMotion } from './motion';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

const { physics } = seatLayerPickerTokens.motion;

/**
 * The cart list's three motions (spec §3.10.2 and §3.13).
 *
 * A row arrives with a small rise and scale-up; only the CELL whose words
 * changed cross-fades, never the list around it; and a swipe settles from the
 * finger rather than being handed to a dismissible that owns the removal.
 * Under reduced motion there is no cross-fade at all: the new words are there.
 */

/** One newly mounted run settles in; a set arrives in a bounded sequence. */
export function SeatLayerCartRowArrival(
  { index, children }: Readonly<{ index: number; children: ReactNode }>,
): React.ReactElement {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const progress = useRef(new Animated.Value(reducedMotion || index < 0 ? 1 : 0)).current;
  const [there, setThere] = useState(reducedMotion || index < 0);
  useEffect(() => {
    const enter = resolveSeatLayerPickerMotion('enter', reducedMotion, 'easeEnter');
    const stagger = resolveSeatLayerPickerMotion('stagger', reducedMotion, 'easeEnter');
    progress.stopAnimation();
    // A card that was already in the cart has not arrived: only the set that
    // landed this frame is staged, so a removal does not replay the whole list.
    if (index < 0 || enter.durationMs === 0 || stagger.skipped) {
      progress.setValue(1);
      setThere(true);
      return undefined;
    }
    progress.setValue(0);
    setThere(false);
    const maximumDelay = Math.max(0, resolveSeatLayerPickerMotion('fly', false).durationMs - enter.durationMs);
    const delay = Math.min(maximumDelay, Math.max(0, index) * stagger.durationMs);
    const [x1, y1, x2, y2] = enter.curve.cubicBezier;
    const animation = Animated.sequence([
      Animated.delay(delay),
      Animated.timing(progress, {
        duration: enter.durationMs,
        easing: Easing.bezier(x1, y1, x2, y2),
        toValue: 1,
        useNativeDriver: true,
      }),
    ]);
    animation.start(({ finished }) => { if (finished) setThere(true); });
    return () => animation.stop();
  }, [index, progress, reducedMotion]);
  // At rest it has no animated value. One whose arrival was cut short tells
  // React the strength it had then, and iOS draws the card with that when the
  // phone changes to dark: not at all.
  return <Animated.View style={there ? undefined : {
    opacity: progress,
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [.96, 1] }) },
    ],
  }}>{children}</Animated.View>;
}

/**
 * One cell that swaps its own words in place, keyed on the words themselves.
 *
 * `103 · A · 9–10` becomes `103 · A · 10` when one seat of a run goes. The
 * address is the same ticket either way, so the cell swaps rather than the list
 * redrawing around it. The old words fade out over the new ones: without them
 * the cell was empty for a moment.
 */
export function SeatLayerCartCellCrossFade({ atEnd = false, children, spot, style, token }: Readonly<{
  /** Whether the words stand at the end of their line. */
  atEnd?: boolean;
  children: ReactNode;
  /** Hears of the place of these words on the screen. */
  spot?: Ref<View> | undefined;
  style?: ViewStyle | undefined;
  token: string;
}>): React.ReactElement {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const previous = useRef(token);
  const width = useRef(0);
  const drawn = useRef(children);
  const [cell, setCell] = useState<Readonly<{ token: string; leaving: ReactNode; width: number }>>(
    { leaving: null, token, width: 0 },
  );
  if (cell.token !== token) {
    setCell({ leaving: reducedMotion ? null : drawn.current, token, width: width.current });
  }
  useEffect(() => { drawn.current = children; });
  // KEYED ON THE WORDS, AND ON NOTHING ELSE. With the drawn children in its
  // list every render of the cell re-ran the effect: a render that arrived
  // mid-fade stopped the fade that was still running, and the cell stayed at
  // zero. The total line, which re-renders on its own swell, printed nothing.
  useLayoutEffect(() => {
    if (previous.current === token) return undefined;
    previous.current = token;
    const motion = resolveSeatLayerPickerMotion('crossfade', reducedMotion, 'easeEnter');
    // Under reduced motion the new words are simply there.
    if (motion.durationMs === 0) {
      opacity.setValue(1);
      return undefined;
    }
    const [x1, y1, x2, y2] = motion.curve.cubicBezier;
    opacity.stopAnimation();
    opacity.setValue(0);
    const animation = Animated.timing(opacity, {
      duration: motion.durationMs,
      easing: Easing.bezier(x1, y1, x2, y2),
      toValue: 1,
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) setCell((last) => (last.token === token ? { ...last, leaving: null } : last));
    });
    // A fade that is torn down owes the words their ink back: the value outlives
    // the effect, and a cell left at zero is a cell that says nothing.
    return () => { animation.stop(); opacity.setValue(1); };
  }, [opacity, reducedMotion, token]);
  return (
    <View collapsable={false} onLayout={(event) => { width.current = event.nativeEvent.layout.width; }} ref={spot} style={style}>
      {/* At rest without the animated value, as a card that has arrived. */}
      <Animated.View style={cell.leaving === null ? undefined : { opacity }}>{children}</Animated.View>
      {cell.leaving === null ? null : (
        <Animated.View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={{
            opacity: opacity.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            position: 'absolute',
            top: 0,
            // As wide as it was, and not a rounded part of a point less: no word
            // is cut or goes to another line.
            width: Math.ceil(cell.width) + 1,
            ...(atEnd ? { end: 0 } : { start: 0 }),
          }}
          testID="seatlayer-cart-cell-leaving"
        >
          {cell.leaving}
        </Animated.View>
      )}
    </View>
  );
}

/** Tells the card in a swipe that it has been thrown out. */
export const SeatLayerCartSwipedAway = createContext(false);

/**
 * A ticket the buyer can push out of the list.
 *
 * Deliberately not a dismissible: the cart is the source of truth. The card
 * stays out of sight until the snapshot no longer has it, and comes back when
 * its ticket stays in the cart. A held row is never swipeable — those seats
 * belong to a hold, and the row says so with a lock.
 */
export function SeatLayerCartSwipeToRemove({ enabled, onRemove, children, radius, plateColor, removing = false }: Readonly<{
  enabled: boolean;
  /** Whether the buyer has asked for the ticket to go, by a swipe or by its ×. */
  removing?: boolean;
  onRemove: () => void;
  children: ReactNode;
  /** The card's own corner: the plate under it is clipped to the same one. */
  radius?: number;
  /**
   * The one place in the picker that is never the accent: a brand colour that
   * happens to be red would make every other swipe look like a warning.
   */
  plateColor?: string;
}>): React.ReactElement {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  // The pan responder is built once; the live preference is read through a ref.
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const offset = useRef(new Animated.Value(0)).current;
  const travel = useRef(0);
  const width = useRef(0);
  const ink = useRef(new Animated.Value(1)).current;
  const [out, setOut] = useState(false);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled && !removing && !out;
  const remove = useRef(onRemove);
  remove.current = onRemove;
  // Which way the remove edge is on screen is the writing direction's business.
  const direction = I18nManager.isRTL ? 1 : -1;
  const responder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) =>
      enabledRef.current && Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderMove: (_event, gesture) => {
      if (!enabledRef.current) return;
      travel.current = seatLayerCartSwipeTravel(gesture.dx * direction, width.current);
      offset.setValue(travel.current * direction);
    },
    onPanResponderRelease: (_event, gesture) => {
      const committed = enabledRef.current && seatLayerCartSwipeCommits({
        travel: travel.current,
        width: width.current,
        velocity: gesture.vx * direction * 1_000,
      });
      travel.current = 0;
      if (!committed || reducedMotionRef.current) {
        // §4.4 — the settle spring has no reduced form; under reduced motion the
        // row is simply back where it started.
        settle(offset, reducedMotionRef.current);
        if (committed) remove.current();
        return;
      }
      // On out at the finger's speed, and the red under it fades with it.
      Animated.parallel([
        Animated.spring(offset, {
          damping: physics.sheetSpringDamping,
          mass: physics.sheetSpringMass,
          overshootClamping: true,
          stiffness: physics.sheetSpringStiffness,
          toValue: width.current * direction,
          useNativeDriver: true,
          velocity: gesture.vx * 1_000,
        }),
        fade(ink, 0),
      ]).start();
      remove.current();
      setOut(true);
    },
    onPanResponderTerminate: () => {
      travel.current = 0;
      settle(offset, reducedMotionRef.current);
    },
  })).current;
  // The ticket stays in the cart, so its card comes back.
  useEffect(() => {
    if (!out || removing) return;
    setOut(false);
    if (reducedMotionRef.current) ink.setValue(1);
    else fade(ink, 1).start();
    settle(offset, reducedMotionRef.current);
  }, [ink, offset, out, removing]);
  return (
    <Animated.View
      onLayout={(event) => { width.current = event.nativeEvent.layout.width; }}
      style={{ opacity: ink }}
      testID="seatlayer-cart-swipe"
      {...(enabled ? responder.panHandlers : {})}
    >
      {enabled && plateColor
        ? (
          <Animated.View
            accessible={false}
            pointerEvents="none"
            testID="seatlayer-cart-swipe-plate"
            style={{
              alignItems: 'flex-end',
              backgroundColor: plateColor,
              borderRadius: radius ?? 0,
              bottom: 0,
              justifyContent: 'center',
              left: 0,
              // Only drawn while there is something to see, so a list at rest
              // is the same list it has always been.
              opacity: offset.interpolate({
                inputRange: [-1, 0, 1], outputRange: [1, 0, 1], extrapolate: 'clamp',
              }),
              paddingHorizontal: 14,
              position: 'absolute',
              right: 0,
              top: 0,
            }}
          >
            {/* White on the authored red in both themes, as on the notice of a hold. */}
            <SeatLayerPickerUiGlyph color="#FFFFFF" name="bin" size={16} />
          </Animated.View>
        )
        : null}
      <Animated.View style={{ transform: [{ translateX: offset }] }}>
        <SeatLayerCartSwipedAway.Provider value={out}>{children}</SeatLayerCartSwipedAway.Provider>
      </Animated.View>
    </Animated.View>
  );
}

/** The card and the red under it, out of sight or back in it. */
function fade(ink: Animated.Value, toValue: number): Animated.CompositeAnimation {
  return Animated.timing(ink, {
    duration: resolveSeatLayerPickerMotion('exit', false).durationMs, toValue, useNativeDriver: true,
  });
}

/** The row's return to rest: a spring, or no motion at all. */
function settle(offset: Animated.Value, reducedMotion: boolean): void {
  if (reducedMotion) {
    offset.setValue(0);
    return;
  }
  Animated.spring(offset, {
    damping: physics.sheetSpringDamping,
    mass: physics.sheetSpringMass,
    // Past its place the red would show on the other side.
    overshootClamping: true,
    stiffness: physics.sheetSpringStiffness,
    toValue: 0,
    useNativeDriver: true,
  }).start();
}
