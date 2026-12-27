import { useLayoutEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

import { seatLayerPickerBezier } from './cardPresence';
import { resolveSeatLayerPickerMotion } from './motion';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { seatLayerPickerTokens } from './tokens.g';

/** How the light on the pressed seat takes in the other seats the card asks about. */
export interface SeatLayerPickerSpotlightSpan {
  /** From the pressed seat to the middle of the light, in the map's pixels. */
  readonly dx: number;
  readonly dy: number;
  /** How much wider than for one seat the light is, on every side. */
  readonly spread: number;
}

type Point = Readonly<{ x: number; y: number }>;

const oneSeat: SeatLayerPickerSpotlightSpan = Object.freeze({ dx: 0, dy: 0, spread: 0 });
/** A table that is sold as one stands round its point, with its chairs. */
const wholeTable: SeatLayerPickerSpotlightSpan = Object.freeze({ dx: 0, dy: 0, spread: seatLayerPickerTokens.size.confirmTableLight });

/**
 * One circle over all the seats: its middle is that of the box around their
 * points, and it reaches as much farther as the point farthest from there.
 *
 * The points are all of one snapshot. A camera that only pans moves them alike,
 * so the span stays right while the seat's own point is followed. A seat
 * without a point is left out, and with fewer than two the light is as for one.
 */
export function seatLayerPickerSpotlightSpan(
  pressed: Point | undefined, asked: readonly (Point | undefined)[], table = false,
): SeatLayerPickerSpotlightSpan {
  if (!placed(pressed)) return oneSeat;
  if (table) return wholeTable;
  const points = [pressed, ...asked.filter(placed)];
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const spread = Math.max(...points.map((point) => Math.hypot(point.x - x, point.y - y)));
  return spread === 0 ? oneSeat : Object.freeze({ dx: x - pressed.x, dy: y - pressed.y, spread });
}

function placed(point: Point | undefined): point is Point {
  return point !== undefined && Number.isFinite(point.x) && Number.isFinite(point.y);
}

/** The span as it is drawn now: it moves to a new one, and is there at once under reduced motion. */
export function useSeatLayerPickerSpotlightSpan(span = oneSeat): SeatLayerPickerSpotlightSpan {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const [drawn, setDrawn] = useState(span);
  const last = useRef(span);
  const { dx, dy, spread } = span;
  useLayoutEffect(() => {
    const from = last.current;
    if (from.dx === dx && from.dy === dy && from.spread === spread) return undefined;
    const draw = (part: number) => {
      last.current = Object.freeze({
        dx: from.dx + (dx - from.dx) * part,
        dy: from.dy + (dy - from.dy) * part,
        spread: from.spread + (spread - from.spread) * part,
      });
      setDrawn(last.current);
    };
    const { curve, durationMs } = resolveSeatLayerPickerMotion('bump', reducedMotion);
    if (durationMs === 0) { draw(1); return undefined; }
    // The radii of the light change, which the native driver cannot do.
    const way = new Animated.Value(0);
    const heard = way.addListener(({ value }) => draw(value));
    const animation = Animated.timing(way, {
      duration: durationMs, easing: seatLayerPickerBezier(curve.cubicBezier), toValue: 1, useNativeDriver: false,
    });
    animation.start();
    return () => {
      animation.stop();
      way.removeListener(heard);
    };
  }, [dx, dy, reducedMotion, spread]);
  return drawn;
}
