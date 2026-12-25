import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { View } from 'react-native';

import type { SelectedSeat } from '../types';
import { chartSeatLayerPickerColor } from './chartColor';
import { seatLayerPickerConfirmMotionPlan, type SeatLayerPickerConfirmAddEvent } from './confirmCardMotion';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { planSeatLayerSelectionFlight } from './selectionFlightState';
import { SeatLayerSelectionFlight, type SeatLayerSelectionFlightMoment } from './SeatLayerSelectionFlight';

/** The chip that leaves the card for the cart, once for all the seats of one press. */
export function useSeatLayerPickerSelectionFlight({ advance, bottomInset, enabled, rootRef, scope }: Readonly<{
  advance: (event: SeatLayerPickerConfirmAddEvent) => void;
  bottomInset: number;
  /** There is a cart at the foot of the screen to fly to. */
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
      root.measureInWindow((x, y, width, height) => {
        const now = live.current;
        const path = now.scope.sessionId !== scope.sessionId ? undefined
          : planSeatLayerSelectionFlight({ x, y, width, height }, from, now.bottomInset);
        if (path === undefined) { advance({ kind: 'dismissed' }); return; }
        const { resolvedTheme, snapshot, strings } = now.scope;
        const category = snapshot?.categories.find((item) => item.key === seat.categoryKey);
        setMoment(Object.freeze({
          color: chartSeatLayerPickerColor(category?.color, resolvedTheme.colors.accent),
          fontFamily: resolvedTheme.fontFamily,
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
