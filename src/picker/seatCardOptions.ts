import type { SelectedSeat } from '../types';
import type { SeatLayerPickerDeepReadonly } from './seatConfirmationState';
import type { SeatLayerPickerConfirmCardMode } from './seatRetap';

/**
 * Your own words for the seat card about `seat`: one line or two, or nothing.
 * The first is the one read at a glance. `mode` is `add` for a seat that is not
 * taken yet, and `remove` for one that is in the cart already.
 */
export type SeatLayerSeatCardText = (
  seat: SeatLayerPickerDeepReadonly<SelectedSeat>,
  mode: SeatLayerPickerConfirmCardMode,
) => readonly string[] | null | undefined;

/** What the seat card shows, and your own words on it. It shows everything it knows by default. */
export interface SeatLayerSeatCardOptions {
  /** Whether the card says what the seat costs. */
  readonly showPrice?: boolean;
  /** Whether the card names the seat's category, with its colour. */
  readonly showCategory?: boolean;
  /** Whether the card opens with the view from the seat. */
  readonly showView?: boolean;
  /** Whether the buyer can take the free seats beside this one with it. */
  readonly showSeatsTogether?: boolean;
  /** Whether the card names the way in to the seat. */
  readonly showEntrance?: boolean;
  /**
   * Your own words, in a box of their own. Two lines are drawn, each of at most
   * 160 letters. The card goes without them where this throws.
   */
  readonly text?: SeatLayerSeatCardText;
}

export interface SeatLayerResolvedSeatCardOptions {
  readonly showPrice: boolean;
  readonly showCategory: boolean;
  readonly showView: boolean;
  readonly showSeatsTogether: boolean;
  readonly showEntrance: boolean;
  readonly text?: SeatLayerSeatCardText;
}

function own(source: unknown, key: string): unknown {
  try {
    if (typeof source !== 'object' || source === null) return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    return descriptor !== undefined && 'value' in descriptor ? descriptor.value : undefined;
  } catch { return undefined; }
}

/** Fills in what `input` leaves out. Anything that is not a boolean counts as left out. */
export function resolveSeatLayerSeatCardOptions(input?: SeatLayerSeatCardOptions | unknown): SeatLayerResolvedSeatCardOptions {
  const shown = (key: keyof SeatLayerSeatCardOptions): boolean => own(input, key) !== false;
  const text = own(input, 'text');
  return Object.freeze({
    showPrice: shown('showPrice'),
    showCategory: shown('showCategory'),
    showView: shown('showView'),
    showSeatsTogether: shown('showSeatsTogether'),
    showEntrance: shown('showEntrance'),
    ...(typeof text === 'function' ? { text: text as SeatLayerSeatCardText } : {}),
  });
}

/** How many lines of the app's own words the card draws, and how many letters of each. */
const ownLines = 2;
const ownLetters = 160;

/** The app's own words for one seat, cut to what the card has room for. */
export function seatLayerSeatCardWords(
  options: SeatLayerResolvedSeatCardOptions,
  seat: SeatLayerPickerDeepReadonly<SelectedSeat>,
  mode: SeatLayerPickerConfirmCardMode,
): readonly string[] {
  if (options.text === undefined) return [];
  let said: unknown;
  try { said = options.text(seat, mode); } catch { return []; }
  if (!Array.isArray(said)) return [];
  return said
    .filter((line): line is string => typeof line === 'string' && line.trim().length > 0)
    .slice(0, ownLines)
    .map((line) => cut(line.trim()));
}

function cut(line: string): string {
  const letters = Array.from(line);
  return letters.length <= ownLetters ? line : `${letters.slice(0, ownLetters - 1).join('').trimEnd()}\u2026`;
}
