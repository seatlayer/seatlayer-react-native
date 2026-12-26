import { useCallback, useEffect, useRef, useState } from 'react';

import type { SeatLayerPickerController } from './controller';

/** The seats a card asks the page for: the pressed one, and how many beside each other. */
export interface SeatLayerPickerSeatsAsked {
  /** The number the buyer has pressed, until the page has answered it. */
  readonly count: number | undefined;
  readonly ask: (count: number) => void;
  /** That number at this moment, also before the card has been drawn with it. */
  readonly newest: () => number | undefined;
  /** Resolves once the page has answered the last number. */
  readonly settled: () => Promise<void> | undefined;
}

type FocusController = Pick<SeatLayerPickerController, 'supportsSelectionFocus' | 'setSelectionFocus'>
  & Partial<Pick<SeatLayerPickerController, 'getSeatView'>>;

/**
 * While a card is up, the page marks the seat it asks about, reports where it
 * is, and with `count` also selects the free seats beside it.
 *
 * `count` is the number the card opens with, or undefined for a card about one
 * seat only. `guests` is how many come to the table a card asks about: the map
 * lights as many of its chairs, and follows each new number.
 */
export function useSeatLayerPickerSeatsAsked(
  controller: FocusController, seatId: string, count: number | undefined, up = true, guests?: number,
): SeatLayerPickerSeatsAsked {
  const [asked, setAsked] = useState<number>();
  const last = useRef<Readonly<{ answer: Promise<void>; count: number }> | undefined>(undefined);
  const first = useRef(count);
  first.current = guests ?? count;
  const counts = first.current !== undefined;
  // The guests the page has been told of, while a card is up.
  const lit = useRef<number | undefined>(undefined);
  const guestsRef = useRef(guests);
  guestsRef.current = guests;
  useEffect(() => {
    if (!up || !controller.supportsSelectionFocus) return undefined;
    let live = true;
    // Off the render: a command publishes state.
    void Promise.resolve().then(() => {
      if (!live) return;
      lit.current = guestsRef.current;
      void send(controller, seatId, first.current);
    });
    return () => {
      live = false;
      last.current = undefined;
      lit.current = undefined;
      setAsked(undefined);
      // The view from the seat covers the map and its card, which comes back
      // with the same seats: they stay marked behind it.
      if (counts && controller.getSeatView?.() !== undefined) return;
      void send(controller, null);
    };
  }, [controller, counts, seatId, up]);
  useEffect(() => {
    if (lit.current === undefined || guests === undefined || lit.current === guests) return;
    lit.current = guests;
    void send(controller, seatId, guests);
  }, [controller, guests, seatId]);
  const ask = useCallback((next: number) => {
    setAsked(next);
    const sent = { answer: send(controller, seatId, next), count: next };
    last.current = sent;
    void sent.answer.then(() => {
      // A later number is still on its way, and stands.
      if (last.current !== sent) return;
      last.current = undefined;
      setAsked(undefined);
    });
  }, [controller, seatId]);
  return { ask, count: asked, newest: () => last.current?.count, settled: () => last.current?.answer };
}

/** The controller says what went wrong; for the card a refusal is an answer like any other. */
function send(controller: FocusController, seatId: string | null, count?: number): Promise<void> {
  return (count === undefined ? controller.setSelectionFocus(seatId) : controller.setSelectionFocus(seatId, { count }))
    .catch(() => undefined);
}
