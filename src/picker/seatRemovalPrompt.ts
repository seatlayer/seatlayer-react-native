import { useCallback, useEffect, useRef } from 'react';

import { seatLayerPickerRemovalPolicy, seatLayerPickerRemovalSessionKey } from './seatConfirmationRemoval';
import { seatLayerPickerSeatRemovalStoreFor } from './seatRetap';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';

/**
 * §3.8.4a — the platform's Back is a way out of the remove question.
 *
 * The question is no pending seat, so the back ladder cannot see it by itself:
 * without a prompt of its own, Back walked the map out from under the card. It
 * holds the picker's one prompt while its card is on screen, and a Back that
 * takes the prompt away puts the question away and leaves the seat in the cart.
 */
export function useSeatLayerPickerSeatRemovalPrompt(
  scope: SeatLayerPickerScopeValue,
  /** The seat the remove card on screen asks about, or `undefined`. */
  askedAbout: string | undefined,
): () => void {
  const latest = useRef(scope);
  latest.current = scope;
  const dismiss = useCallback(() => {
    const now = latest.current;
    seatLayerPickerSeatRemovalStoreFor(
      now.controller, seatLayerPickerRemovalSessionKey(now), seatLayerPickerRemovalPolicy(now),
    ).store.dismiss();
  }, []);
  const held = useRef<{ readonly context: unknown; seen: boolean } | undefined>(undefined);
  const { claimPrompt } = scope;
  useEffect(() => {
    if (askedAbout === undefined) return undefined;
    const context = Object.freeze({ askedAbout });
    const claimed = claimPrompt('seatlayer-picker-seat-removal', 'seatRemoval', context);
    if (claimed === undefined || !claimed.open()) return undefined;
    held.current = { context, seen: false };
    return () => { held.current = undefined; claimed.dismiss(); };
  }, [askedAbout, claimPrompt]);
  const { prompt } = scope.presentation;
  useEffect(() => {
    const mine = held.current;
    if (mine === undefined) return;
    if (prompt?.context === mine.context) mine.seen = true;
    else if (mine.seen) { held.current = undefined; dismiss(); }
  }, [dismiss, prompt]);
  return dismiss;
}
