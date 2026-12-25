import React from 'react';
import { Animated, Easing } from 'react-native';

import { resolveSeatLayerPickerMotion } from './motion';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';

/**
 * §3.8.4 — how a card that asks comes and goes.
 *
 * A card stands on the screen a little longer than its question: it says
 * "Added", and then it leaves. So the card keeps what it asked about, as it was,
 * until it is out of sight.
 */

/** How far a card rises as it comes in, and sinks as it goes, however tall it is. */
export const seatLayerPickerCardTravel = 14;

export interface SeatLayerPickerCardPresence {
  /** The question has gone, and the card is on its way out. */
  readonly leaving: boolean;
  /** Keeps a card that has been answered in its place for `ms` before it goes. */
  readonly hold: (ms: number) => void;
}

/** Set by a layout that moves its cards itself. A card outside of one moves itself. */
export const SeatLayerPickerCardPresenceContext =
  React.createContext<SeatLayerPickerCardPresence | undefined>(undefined);

export interface SeatLayerPickerHeldCard<Value> extends SeatLayerPickerCardPresence {
  /** What the card asks about, or asked about before it was answered. */
  readonly value: Value;
  /** The card's own way in and out; undefined in a layout that moves its cards. */
  readonly moves: object | undefined;
}

/**
 * Keeps the last `live` for as long as its card is seen.
 *
 * `id` names the question: another one comes in anew. `session` is the runtime
 * it belongs to, and nothing of another runtime is ever kept. With `cut` the
 * card is gone at once.
 */
export function useSeatLayerPickerHeldCard<Value>({ cut = false, id, live, session }: Readonly<{
  cut?: boolean;
  id: string | undefined;
  live: Value | undefined;
  session: string;
}>): SeatLayerPickerHeldCard<Value> | undefined {
  const outer = React.useContext(SeatLayerPickerCardPresenceContext);
  const last = React.useRef<Readonly<{ session: string; value: Value }> | undefined>(undefined);
  const leavingOuter = outer?.leaving === true;
  if (cut || (last.current !== undefined && last.current.session !== session)) last.current = undefined;
  if (live !== undefined && !cut && !leavingOuter) last.current = { session, value: live };

  const up = live !== undefined && !cut;
  const [gone, setGone] = React.useState(!up);
  const { hold, moves } = useSeatLayerPickerCardMotion({
    id, off: outer !== undefined, onIn: () => setGone(false), onOut: () => setGone(true), up,
  });

  const kept = last.current;
  if (kept === undefined) return undefined;
  if (outer !== undefined) {
    // The layout takes the card away in its own time; until then it is up only
    // while it has something to ask.
    return up || leavingOuter ? { hold: outer.hold, leaving: leavingOuter, moves: undefined, value: kept.value } : undefined;
  }
  if (!up && gone) return undefined;
  return { hold, leaving: !up, moves, value: kept.value };
}

/**
 * A card's own way in while `up` is true, and its way out once it is not: 14
 * points up and down, however tall the card is. `hold` keeps it in its place
 * for a moment before it goes. Another `id` comes in anew.
 */
export function useSeatLayerPickerCardMotion({ id, off = false, onIn, onOut, up }: Readonly<{
  id: string | number | undefined;
  /** Something else moves the card. */
  off?: boolean;
  onIn?: () => void;
  /** The card is out of sight. */
  onOut: () => void;
  up: boolean;
}>): Readonly<{ hold: (ms: number) => void; moves: object }> {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const progress = React.useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const heldUntil = React.useRef(0);
  const hold = React.useCallback((ms: number) => { heldUntil.current = Date.now() + ms; }, []);
  const calls = React.useRef({ onIn, onOut });
  calls.current = { onIn, onOut };
  const seen = React.useRef(false);
  React.useLayoutEffect(() => {
    // A card that never came has no way out.
    if (off || !(up || seen.current)) return undefined;
    if (up) {
      seen.current = true;
      calls.current.onIn?.();
      const enter = resolveSeatLayerPickerMotion('cardEnter', reducedMotion, 'easeEnter');
      if (enter.durationMs === 0) { progress.setValue(1); return undefined; }
      progress.setValue(0);
      return play(progress, 1, enter);
    }
    const wait = Math.max(0, heldUntil.current - Date.now());
    heldUntil.current = 0;
    const exit = resolveSeatLayerPickerMotion('exit', reducedMotion, 'easeExit');
    if (exit.durationMs === 0) { calls.current.onOut(); return undefined; }
    return play(progress, 0, exit, wait, () => calls.current.onOut());
  }, [id, off, progress, reducedMotion, up]);
  const moves = React.useMemo(() => ({
    opacity: progress,
    transform: [{
      translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [seatLayerPickerCardTravel, 0] }),
    }],
  }), [progress]);
  return { hold, moves };
}

/** A curve of the token file, for `Animated`. */
export function seatLayerPickerBezier(curve: readonly number[]): ReturnType<typeof Easing.bezier> {
  return Easing.bezier(curve[0] ?? 0.2, curve[1] ?? 0.8, curve[2] ?? 0.2, curve[3] ?? 1);
}

function play(
  value: Animated.Value,
  toValue: number,
  { curve, durationMs }: Pick<ReturnType<typeof resolveSeatLayerPickerMotion>, 'curve' | 'durationMs'>,
  delay = 0,
  done?: () => void,
): () => void {
  const animation = Animated.timing(value, {
    delay, duration: durationMs, easing: seatLayerPickerBezier(curve.cubicBezier), toValue, useNativeDriver: true,
  });
  animation.start(({ finished }) => { if (finished) done?.(); });
  return () => animation.stop();
}
