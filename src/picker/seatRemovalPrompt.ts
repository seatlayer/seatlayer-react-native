import { useCallback, useEffect, useRef } from 'react';

import type { SeatLayerPickerPromptKind } from './presentationState';
import { seatLayerPickerRemovalPolicy, seatLayerPickerRemovalSessionKey } from './seatConfirmationRemoval';
import { seatLayerPickerSeatRemovalStoreFor } from './seatRetap';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';

/**
 * Holds the picker's one prompt while a card asks about something the back
 * ladder cannot see by itself. A Back that takes the prompt away calls
 * `dismiss`.
 */
export function useSeatLayerPickerHeldPrompt(
  scope: Pick<SeatLayerPickerScopeValue, 'claimPrompt' | 'presentation'>,
  owner: string,
  kind: SeatLayerPickerPromptKind,
  /** What the card on screen asks about, or `undefined` for no card. */
  askedAbout: string | undefined,
  dismiss: () => void,
): void {
  const latest = useRef(dismiss);
  latest.current = dismiss;
  const held = useRef<{ readonly context: unknown; seen: boolean } | undefined>(undefined);
  const { claimPrompt } = scope;
  useEffect(() => {
    if (askedAbout === undefined) return undefined;
    const context = Object.freeze({ askedAbout });
    const claimed = claimPrompt(owner, kind, context);
    if (claimed === undefined || !claimed.open()) return undefined;
    held.current = { context, seen: false };
    return () => { held.current = undefined; claimed.dismiss(); };
  }, [askedAbout, claimPrompt, kind, owner]);
  const { prompt } = scope.presentation;
  useEffect(() => {
    const mine = held.current;
    if (mine === undefined) return;
    if (prompt?.context === mine.context) mine.seen = true;
    else if (mine.seen) { held.current = undefined; latest.current(); }
  }, [prompt]);
}

/**
 * §3.8.4a — the platform's Back is a way out of the remove question.
 *
 * The question is no pending seat: without a prompt of its own, Back walked the
 * map out from under the card. A Back puts the question away and leaves the seat
 * in the cart.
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
  useSeatLayerPickerHeldPrompt(scope, 'seatlayer-picker-seat-removal', 'seatRemoval', askedAbout, dismiss);
  return dismiss;
}
