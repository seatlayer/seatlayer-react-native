import React, { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { Pressable, StyleSheet, type GestureResponderEvent } from 'react-native';

import type { SeatLayerPickerPressPoint } from './pressedThroughCard';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * §3.8.5 — a tap beside the seat card gives the seat back, and one beside the
 * remove card leaves the seat where it is.
 *
 * The card on screen answers it itself where it can, so the tap takes the same
 * guarded path as the card's own Cancel: never twice, and never while an answer
 * is already on its way.
 */

type OutsideAnswer = () => void;

export const SeatLayerPickerOutsideAnswerContext =
  createContext<React.MutableRefObject<OutsideAnswer | undefined> | undefined>(undefined);

/** Lets the card that is asking take the tap beside it. The newest card wins. */
export function useSeatLayerPickerOutsideAnswer(answer: OutsideAnswer): void {
  const holder = useContext(SeatLayerPickerOutsideAnswerContext);
  const latest = useRef(answer);
  useLayoutEffect(() => { latest.current = answer; });
  useLayoutEffect(() => {
    if (holder === undefined) return undefined;
    const entry = () => latest.current();
    holder.current = entry;
    return () => { if (holder.current === entry) holder.current = undefined; };
  }, [holder]);
}

/** A finger that travelled further than this was moving the map, not tapping. */
const tapSlop = 10;

/** The ground behind a card: everything beside it, as one place to tap. */
export function SeatLayerPickerPromptOutside({ onPress, promptKey }: Readonly<{
  /** Told where the finger was, when that is known. */
  onPress: (at: SeatLayerPickerPressPoint | undefined) => void;
  /** Which question is up; a new one starts its own arrival. */
  promptKey: string | number | null;
}>): React.ReactElement {
  const start = useRef<SeatLayerPickerPressPoint | undefined>(undefined);
  // The second tap of a double tap lands while the card is still arriving. It
  // was meant for the map, so it does not answer a card nobody has read.
  const arrived = useRef({ at: Date.now(), promptKey });
  if (arrived.current.promptKey !== promptKey) arrived.current = { at: Date.now(), promptKey };
  return <Pressable
    accessible={false}
    focusable={false}
    importantForAccessibility="no"
    onPress={(event) => {
      const from = start.current;
      const to = point(event);
      start.current = undefined;
      if (Date.now() - arrived.current.at < seatLayerPickerTokens.motion.duration.cardEnter) return;
      if (from !== undefined && to !== undefined && Math.hypot(to.x - from.x, to.y - from.y) > tapSlop) return;
      onPress(to);
    }}
    onPressIn={(event) => { start.current = point(event); }}
    style={StyleSheet.absoluteFill}
    testID="seatlayer-prompt-outside"
  />;
}

function point(event: GestureResponderEvent | undefined): SeatLayerPickerPressPoint | undefined {
  const x = event?.nativeEvent?.pageX;
  const y = event?.nativeEvent?.pageY;
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined;
}
