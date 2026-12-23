import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';

import type { SeatLayerPickerController } from './controller';
import { seatLayerHoldPillDrawn } from './holdCountdownAnnounce';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import {
  seatLayerWaitingLineSpeaks,
  type SeatLayerWaitingLine,
  type SeatLayerWaitingLineNote,
} from './waitingLine';

/**
 * The line changes once a second during a countdown, so it is not on the
 * scope: each hook here reads one part of it, and a surface is drawn again
 * only when its own part changes.
 */
const noSubscription = (): (() => void) => () => {};
const noLine = (): SeatLayerWaitingLine | null => null;

// A stand-in controller without a line reads as an event without one.
function useLinePart<Part>(
  controller: SeatLayerPickerController,
  part: (line: SeatLayerWaitingLine | null) => Part,
): Part {
  const subscribe = typeof controller.subscribeLine === 'function' ? controller.subscribeLine : noSubscription;
  const line = typeof controller.getLine === 'function' ? controller.getLine : noLine;
  const read = () => part(line());
  return useSyncExternalStore(subscribe, read, read);
}

const whole = (line: SeatLayerWaitingLine | null) => line;
const noteOf = (line: SeatLayerWaitingLine | null) => line?.note ?? null;
const turnOf = (line: SeatLayerWaitingLine | null) => line?.turn ?? null;

/**
 * What the event's waiting line says now, or null on an event without one. A
 * component that reads it is drawn again once a second during a countdown.
 */
export function useSeatLayerWaitingLine(): SeatLayerWaitingLine | null {
  return useLinePart(useSeatLayerPickerScope().controller, whole);
}

/** The line's note, which stands above the cart. */
export function useSeatLayerWaitingLineNote(controller: SeatLayerPickerController): SeatLayerWaitingLineNote | null {
  return useLinePart(controller, noteOf);
}

/** Whether the line has words of its own, so that nothing else says that sales are closed. */
export function useSeatLayerWaitingLineSpeaks(controller: SeatLayerPickerController): boolean {
  return useLinePart(controller, seatLayerWaitingLineSpeaks);
}

const notJoining = () => false;

/** Whether a press on the line's button still waits for its answer. */
export function useSeatLayerWaitingLineJoining(controller: SeatLayerPickerController): boolean {
  const subscribe = typeof controller.subscribeLine === 'function' ? controller.subscribeLine : noSubscription;
  const read = typeof controller.getLineJoining === 'function' ? controller.getLineJoining : notJoining;
  return useSyncExternalStore(subscribe, read, read);
}

/** Sends one `picker.joinLine` for a press, and says why where it was refused. */
export function useSeatLayerWaitingLineJoin(scope: SeatLayerPickerScopeValue): () => void {
  const latest = useRef(scope);
  latest.current = scope;
  return useCallback(() => {
    const pressed = latest.current;
    if (pressed.controller.getLineJoining()) return;
    pressed.clearError();
    pressed.controller.joinLine().catch((error: unknown) => {
      if (pressed.isSessionActive()) latest.current.reportError(error);
    });
  }, []);
}

export interface SeatLayerPickerHeaderClock {
  /** Whether the clock is the buyer's turn in the line rather than a hold's. */
  readonly turn: boolean;
  readonly hold: Readonly<{ active: boolean; expiresAt?: number; owner?: string }> | undefined;
  readonly holdLapsed: boolean;
  readonly heldFor: (clock: string) => string;
  /** The page's words before the clock of a turn. */
  readonly words?: string;
  readonly announceHold: (key: 'holdMinutesLeft' | 'holdSecondsLeft', count: number) => string;
}

/**
 * The one clock of the header's pill: a live hold's, or else the buyer's turn
 * with its words before the clock.
 */
export function useSeatLayerPickerHeaderClock(scope: SeatLayerPickerScopeValue): SeatLayerPickerHeaderClock {
  const { holdLapsed, strings } = scope;
  const hold = scope.snapshot?.hold;
  const lineTurn = useLinePart(scope.controller, turnOf);
  const turn = seatLayerHoldPillDrawn(hold, holdLapsed) ? null : lineTurn;
  return useMemo((): SeatLayerPickerHeaderClock => {
    const left: SeatLayerPickerHeaderClock['announceHold'] = (key, count) =>
      strings.translate(key, { count, values: { count } });
    return turn === null
      ? {
        turn: false,
        hold,
        holdLapsed,
        heldFor: (clock) => strings.translate('heldFor', { values: { clock } }),
        announceHold: left,
      }
      : {
        turn: true,
        hold: { active: true, expiresAt: turn.endsAt },
        holdLapsed: false,
        heldFor: (clock) => strings.translate('heldFor', { values: { clock } }),
        words: turn.words,
        announceHold: (key, count) => `${turn.words}, ${left(key, count)}`,
      };
  }, [hold, holdLapsed, strings, turn]);
}
