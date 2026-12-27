import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  seatLayerPickerConfirmAddInitial, seatLayerPickerConfirmAddReduce,
  seatLayerPickerConfirmMotionPlan, seatLayerPickerConfirmSwellMs,
  type SeatLayerPickerConfirmAddEvent, type SeatLayerPickerConfirmAddState,
} from './confirmCardMotion';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';

/** How long past its time a chip may land. */
const lateMs = 400;

export interface SeatLayerPickerConfirmAddChoreography {
  /** Where the choreography stands: what the lift and the foot both read. */
  readonly stage: SeatLayerPickerConfirmAddState;
  /** The press, the chip's landing, and a card dismissed without an answer. */
  readonly advance: (event: SeatLayerPickerConfirmAddEvent) => void;
  /** True while a chip is in the air, for `SeatLayerCartLandingProvider`. */
  readonly landing: boolean;
}

/**
 * §3.8.4/§3.9 — the add choreography, held in one place because three surfaces
 * read it: the map's lift, the chip, and the cart's foot.
 *
 * The order is press → landed → released, and the only beat this hook owns
 * itself is the last one: the swell runs for `motion.duration.bump` and its
 * ending is what releases the map. Under reduced motion there is no chip, so
 * the press has already released and the timer never runs.
 *
 * The card leaves while the chip is in the air, and the lift waits for the chip.
 * A chip that never lands, because nothing could be drawn or the layout has
 * none, does not hold the map for ever: a little after its time the lift goes.
 *
 * @deprecated Internal; goes away in 2.0.
 */
export function useSeatLayerPickerConfirmAddChoreography(
  cardActive: boolean,
  sessionId: unknown,
): SeatLayerPickerConfirmAddChoreography {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const plan = useMemo(() => seatLayerPickerConfirmMotionPlan(reducedMotion), [reducedMotion]);
  const planRef = useRef(plan);
  planRef.current = plan;
  const [stage, setStage] = useState(seatLayerPickerConfirmAddInitial);
  const advance = useCallback((event: SeatLayerPickerConfirmAddEvent) => {
    setStage((current) => seatLayerPickerConfirmAddReduce(current, event, planRef.current));
  }, []);
  useEffect(() => {
    if (!stage.swelling) return undefined;
    const ms = seatLayerPickerConfirmSwellMs(plan);
    if (ms <= 0) { advance({ kind: 'swelled' }); return undefined; }
    const timer = setTimeout(() => advance({ kind: 'swelled' }), ms);
    return () => clearTimeout(timer);
  }, [advance, plan, stage.swelling]);
  const flying = stage.stage === 'flying';
  useEffect(() => {
    if (!flying || cardActive) return undefined;
    const timer = setTimeout(() => advance({ kind: 'dismissed' }), plan.pressSweepMs + plan.flightMs + lateMs);
    return () => clearTimeout(timer);
  }, [advance, cardActive, flying, plan]);
  // A new session is a new runtime; the choreography never carries across one.
  useEffect(() => () => advance({ kind: 'dismissed' }), [advance, sessionId]);
  return { advance, landing: flying, stage };
}
