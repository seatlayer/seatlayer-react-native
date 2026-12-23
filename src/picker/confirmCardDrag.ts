import React from 'react';
import { Animated } from 'react-native';

import { seatLayerPickerTokens } from './tokens.g';

/** How far the card is dragged down before letting go of it closes it. */
export const seatLayerPickerCardDragDistance = 72;
/** A finger this fast, in points for each millisecond, closes it however short its way was. */
const flick = seatLayerPickerTokens.motion.physics.swipeFlingVelocity / 1_000;
/** Below this a move is still a press on whatever is under the finger. */
const slop = 8;
/** Between the last move and the release: a finger that rested first did not flick. */
const restMs = 80;

/** How far the card moves for a finger that far down: a third of the way once it would close. */
export function seatLayerPickerCardDragOffset(down: number): number {
  if (down <= 0) return 0;
  return Math.min(down, seatLayerPickerCardDragDistance) + Math.max(0, down - seatLayerPickerCardDragDistance) / 3;
}

interface Touch { readonly pageX: number; readonly pageY: number; readonly timestamp: number }
interface TouchEvent {
  readonly nativeEvent: Readonly<{ pageX: number; pageY: number; timestamp: number; touches?: readonly unknown[] }>;
}

export interface SeatLayerPickerCardDrag {
  /** How far the card stands under its place. */
  readonly offset: Animated.Value;
  /** Call for every touch that begins on the card, before anything in it answers. */
  readonly begin: (event: TouchEvent | undefined) => void;
  readonly responder: Readonly<{
    onMoveShouldSetResponder: (event: TouchEvent) => boolean;
    onResponderMove: (event: TouchEvent) => void;
    onResponderRelease: (event: TouchEvent) => void;
    onResponderTerminate: () => void;
  }>;
}

/**
 * The seat card follows a finger that pulls it down. Let go past a comfortable
 * distance, or with a flick, and it closes as its Cancel does; otherwise it
 * goes back to its place. A drag that begins on a button takes the touch from
 * the button, so nothing is pressed by it.
 */
export function useSeatLayerPickerCardDrag({ busy, onClose, reducedMotion }: Readonly<{
  busy: boolean;
  onClose: () => void;
  /** The card still follows the finger, and is back in its place at once. */
  reducedMotion: boolean;
}>): SeatLayerPickerCardDrag {
  const offset = React.useRef(new Animated.Value(0)).current;
  const live = React.useRef({ busy, onClose, reducedMotion });
  live.current = { busy, onClose, reducedMotion };
  const start = React.useRef<Touch | undefined>(undefined);
  const last = React.useRef<Touch & { velocity: number } | undefined>(undefined);
  const settle = React.useCallback(() => {
    if (live.current.reducedMotion) { offset.setValue(0); return; }
    Animated.timing(offset, {
      duration: seatLayerPickerTokens.motion.duration.cardEnter, toValue: 0, useNativeDriver: true,
    }).start();
  }, [offset]);

  // A Cancel that is refused leaves the card up: it goes back to its place.
  const [asked, setAsked] = React.useState(false);
  React.useEffect(() => {
    if (busy || !asked) return;
    setAsked(false);
    settle();
  }, [asked, busy, settle]);

  return React.useMemo(() => {
    const end = () => { start.current = undefined; last.current = undefined; };
    return Object.freeze({
      offset,
      begin: (event: TouchEvent | undefined) => {
        const touch = event?.nativeEvent;
        start.current = touch === undefined || (touch.touches?.length ?? 1) > 1 ? undefined : {
          pageX: touch.pageX, pageY: touch.pageY, timestamp: touch.timestamp,
        };
        last.current = undefined;
      },
      responder: Object.freeze({
        onMoveShouldSetResponder: ({ nativeEvent }: TouchEvent) => {
          const from = start.current;
          if (from === undefined || live.current.busy || (nativeEvent.touches?.length ?? 1) > 1) return false;
          const down = nativeEvent.pageY - from.pageY;
          return down > slop && down > Math.abs(nativeEvent.pageX - from.pageX);
        },
        onResponderMove: ({ nativeEvent }: TouchEvent) => {
          const from = start.current;
          if (from === undefined) return;
          const before = last.current ?? from;
          const time = nativeEvent.timestamp - before.timestamp;
          last.current = {
            pageX: nativeEvent.pageX, pageY: nativeEvent.pageY, timestamp: nativeEvent.timestamp,
            velocity: time > 0 ? (nativeEvent.pageY - before.pageY) / time : last.current?.velocity ?? 0,
          };
          offset.setValue(seatLayerPickerCardDragOffset(nativeEvent.pageY - from.pageY));
        },
        onResponderRelease: ({ nativeEvent }: TouchEvent) => {
          const from = start.current;
          const moved = last.current;
          end();
          const down = from === undefined ? 0 : nativeEvent.pageY - from.pageY;
          const flicked = moved !== undefined && moved.velocity >= flick && nativeEvent.timestamp - moved.timestamp < restMs;
          if (!live.current.busy && down > 0 && (down >= seatLayerPickerCardDragDistance || flicked)) {
            setAsked(true);
            live.current.onClose();
            return;
          }
          settle();
        },
        onResponderTerminate: () => { end(); settle(); },
      }),
    });
  }, [offset, settle]);
}
