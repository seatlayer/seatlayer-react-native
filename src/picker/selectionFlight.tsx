import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { View } from 'react-native';

import type { SelectedSeat } from '../types';
import { chartSeatLayerPickerColor } from './chartColor';
import { seatLayerPickerConfirmMotionPlan, type SeatLayerPickerConfirmAddEvent } from './confirmCardMotion';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { planSeatLayerSelectionFlight, seatLayerSelectionFlightSpot } from './selectionFlightState';
import { SeatLayerSelectionFlight, type SeatLayerSelectionFlightMoment } from './SeatLayerSelectionFlight';

type Box = Readonly<{ x: number; y: number; width: number; height: number }>;

/** Both places as they are drawn now; the second only where words are drawn there. */
function measure(root: View, words: View | null, done: (root: Box, words: Box | undefined) => void): void {
  root.measureInWindow((x, y, width, height) => {
    const box = { x, y, width, height };
    if (words === null) { done(box, undefined); return; }
    words.measureInWindow((left, top, wide, high) => {
      const spot = { x: left, y: top, width: wide, height: high };
      done(box, seatLayerSelectionFlightSpot(spot) ? spot : undefined);
    });
  });
}

/** The chip that leaves the card for the cart, once for all the seats of one press. */
export function useSeatLayerPickerSelectionFlight({ advance, bottomInset, cartSpot, enabled, rootRef, scope }: Readonly<{
  advance: (event: SeatLayerPickerConfirmAddEvent) => void;
  /** What the screen takes of its foot, over which a phone's cart stands. Undefined where the cart is beside the map. */
  bottomInset: number | undefined;
  /** The words of the cart that count its tickets. */
  cartSpot?: React.RefObject<View | null>;
  /** There is a cart to fly to. */
  enabled: boolean;
  rootRef: React.RefObject<View | null>;
  scope: SeatLayerPickerScopeValue;
}>): Readonly<{
  /** The middle of the card, in the window. */
  from: (origin: Readonly<{ x: number; y: number }>) => void;
  /** Called for each seat that was added, on the press. */
  add: (seat: SelectedSeat) => void;
  layer: React.ReactElement | null;
}> {
  const [moment, setMoment] = useState<SeatLayerSelectionFlightMoment>();
  const origin = useRef<Readonly<{ x: number; y: number }> | undefined>(undefined);
  const count = useRef(0);
  const leaving = useRef<{ seats: SelectedSeat[]; timer: ReturnType<typeof setTimeout> } | undefined>(undefined);
  const live = useRef({ bottomInset, enabled, scope });
  live.current = { bottomInset, enabled, scope };
  const forget = useCallback(() => {
    if (leaving.current !== undefined) clearTimeout(leaving.current.timer);
    leaving.current = undefined;
    origin.current = undefined;
  }, []);
  useEffect(() => () => { forget(); setMoment(undefined); }, [forget, scope.sessionId]);

  const add = (seat: SelectedSeat) => {
    advance({ kind: 'press' });
    if (leaving.current !== undefined) { leaving.current.seats.push(seat); return; }
    const from = origin.current;
    origin.current = undefined;
    const root = rootRef.current;
    if (!enabled || from === undefined || root === null) { advance({ kind: 'dismissed' }); return; }
    const seats = [seat];
    // The card says "Added" first, and the chip leaves as the card does.
    const timer = setTimeout(() => {
      leaving.current = undefined;
      measure(root, cartSpot?.current ?? null, (box, spot) => {
        const now = live.current;
        const lost = now.scope.sessionId !== scope.sessionId || (spot === undefined && now.bottomInset === undefined);
        const path = lost ? undefined : planSeatLayerSelectionFlight(box, from, now.bottomInset ?? 0, spot);
        if (path === undefined) { advance({ kind: 'dismissed' }); return; }
        const { resolvedTheme, snapshot, strings } = now.scope;
        const category = snapshot?.categories.find((item) => item.key === seat.categoryKey);
        setMoment(Object.freeze({
          color: chartSeatLayerPickerColor(category?.color, resolvedTheme.colors.accent),
          fontFamily: resolvedTheme.fontFamily,
          calm: now.bottomInset === undefined,
          id: ++count.current,
          label: seats.length > 1 ? strings.translate('ticketCount', { count: seats.length, values: { count: seats.length } })
            : seat.suite?.name ?? seat.displayLabel ?? seat.label,
          ...path,
        }));
      });
    }, seatLayerPickerConfirmMotionPlan(false).pressSweepMs);
    leaving.current = { seats, timer };
  };
  return {
    add,
    from: (point) => { origin.current = point; },
    layer: moment === undefined ? null : <SeatLayerSelectionFlight
      key={moment.id}
      moment={moment}
      onComplete={(id) => {
        setMoment((current) => current?.id === id ? undefined : current);
        advance({ kind: 'landed' });
      }}
    />,
  };
}
