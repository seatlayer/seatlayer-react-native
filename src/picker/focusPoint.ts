import { useRef, useSyncExternalStore } from 'react';

import { seatLayerFocusPointEvent, seatLayerSeatFocusPointCapability } from '../bridge/protocol';

/**
 * `evt picker.focusPoint { seatId, x, y }` (`seat-focus-point-v1`).
 *
 * While `picker.setSelectionFocus` names a seat in the cart, the page reports
 * where that seat is on screen, in the map's own pixels from its top-left (the
 * space of a snapshot's `screenPoint`): once when the focus is set, then on
 * every camera frame, whoever moved the camera. A table's point is the middle
 * of its chairs; `seatId` is the id the focus was set with.
 *
 * A snapshot's `screenPoint` is only computed when a snapshot is built, and no
 * snapshot is built on a camera move. So a hole drawn from it, plus the pans
 * the shell made itself, misses every move the page makes on its own: a resize
 * under the card, new viewport insets, a glide still under way.
 */
export interface SeatLayerPickerFocusPoint {
  readonly seatId: string;
  readonly x: number;
  readonly y: number;
}

/** A point needs a seat id and two finite coordinates, or there is none. */
export function decodeSeatLayerPickerFocusPoint(value: unknown): SeatLayerPickerFocusPoint | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const { seatId, x, y } = value as Record<string, unknown>;
  if (typeof seatId !== 'string' || seatId.length === 0) return undefined;
  if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) return undefined;
  return Object.freeze({ seatId, x, y });
}

/** The newest point heard, and its place in the order points were heard. */
export interface SeatLayerPickerFocusPointHeard {
  readonly point: SeatLayerPickerFocusPoint;
  readonly order: number;
}

/** What the store reads to know whether the page sends focus points at all. */
export interface SeatLayerPickerFocusPointSource {
  supportsPickerCapability(capability: string): boolean;
}

/**
 * The newest `picker.focusPoint` the page sent.
 *
 * One small store per picker, read only by the glass: a point arrives on every
 * camera frame while a card is up, so nothing larger re-renders for it.
 */
export class SeatLayerPickerFocusPoints {
  private heardLast: SeatLayerPickerFocusPointHeard | undefined;
  private heardCount = 0;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly source: SeatLayerPickerFocusPointSource) {}

  /** Whether the page reports the focused seat's point. */
  get supported(): boolean {
    return this.source.supportsPickerCapability(seatLayerSeatFocusPointCapability);
  }

  /** How many points have been heard; a card reads only the ones after it opened. */
  get order(): number {
    return this.heardCount;
  }

  /** The newest point heard, or undefined before the first. */
  readonly current = (): SeatLayerPickerFocusPointHeard | undefined => this.heardLast;

  /** Takes a bridge event; anything but a usable focus point is ignored. */
  heard(name: string, payload: unknown): void {
    if (name !== seatLayerFocusPointEvent || !this.supported) return;
    const point = decodeSeatLayerPickerFocusPoint(payload);
    if (point === undefined) return;
    this.heardCount += 1;
    this.heardLast = Object.freeze({ point, order: this.heardCount });
    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch {
        // One broken reader never stops the others.
      }
    }
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  dispose(): void {
    this.listeners.clear();
    this.heardLast = undefined;
  }
}

const noPoints = (): undefined => undefined;
const noSubscription = (): (() => void) => () => undefined;

/**
 * Where the card's seat is now, from the newest focus point the page sent for
 * it SINCE this card opened; undefined until one arrives, on a page without
 * `seat-focus-point-v1`, and while no card is up. A point from an earlier card
 * is never used: no point is sent once the focus is cleared, so the camera may
 * have moved since.
 */
export function useSeatLayerPickerFocusPoint(
  points: SeatLayerPickerFocusPoints | undefined,
  seatId: string | undefined,
): SeatLayerPickerFocusPoint | undefined {
  const opened = useRef<{ seatId: string | undefined; order: number }>({ seatId: undefined, order: 0 });
  if (opened.current.seatId !== seatId) opened.current = { seatId, order: points?.order ?? 0 };
  const heard = useSyncExternalStore(points?.subscribe ?? noSubscription, points?.current ?? noPoints, points?.current ?? noPoints);
  if (seatId === undefined || heard === undefined) return undefined;
  return heard.point.seatId === seatId && heard.order > opened.current.order ? heard.point : undefined;
}
