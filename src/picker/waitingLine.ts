import { asFiniteNumber, asObject, asString } from '../json';

/**
 * The waiting line of an event, as the page words it (`waiting-line-v1`).
 *
 * The page runs the line and writes every word in its own language, ready to
 * print. A part without its words is left out rather than drawn empty.
 */
export interface SeatLayerWaitingLine {
  /** Takes the place of the checkout button's own words while no seats are held. */
  readonly button: SeatLayerWaitingLineButton | null;
  /** The box above the cart. */
  readonly note: SeatLayerWaitingLineNote | null;
  /** The buyer's turn, and when it ends. */
  readonly turn: SeatLayerWaitingLineTurn | null;
}

export interface SeatLayerWaitingLineButton {
  /** "320 ahead of you", "Opens in 12:05". */
  readonly words: string;
  /** How far the buyer has come, from 0 to 100; null for no measure. */
  readonly fill: number | null;
  /** Whether a press joins the line. Otherwise the button cannot be pressed. */
  readonly joins: boolean;
}

export interface SeatLayerWaitingLineNote {
  readonly heading: string;
  readonly sentence: string;
}

export interface SeatLayerWaitingLineTurn {
  /** "Your turn". */
  readonly words: string;
  /** When it ends, in milliseconds since the epoch on this device's clock. */
  readonly endsAt: number;
}

export type SeatLayerPickerNoticeTone = 'neutral' | 'success' | 'warning';

/** A message the page asks the picker to show for a moment. */
export interface SeatLayerPickerNotice {
  readonly message: string;
  readonly tone: SeatLayerPickerNoticeTone;
}

function words(value: unknown): string {
  return asString(value)?.trim() ?? '';
}

function decodeButton(value: unknown): SeatLayerWaitingLineButton | null {
  const item = asObject(value);
  const text = words(item?.words);
  if (text === '') return null;
  const fill = asFiniteNumber(item?.fill);
  return Object.freeze({
    words: text,
    fill: fill === undefined ? null : Math.min(100, Math.max(0, fill)),
    joins: item?.joins === true,
  });
}

function decodeNote(value: unknown): SeatLayerWaitingLineNote | null {
  const item = asObject(value);
  const heading = words(item?.heading);
  const sentence = words(item?.sentence);
  return heading === '' && sentence === '' ? null : Object.freeze({ heading, sentence });
}

function decodeTurn(value: unknown): SeatLayerWaitingLineTurn | null {
  const item = asObject(value);
  const text = words(item?.words);
  const endsAt = asFiniteNumber(item?.endsAt);
  return text === '' || endsAt === undefined ? null : Object.freeze({ words: text, endsAt });
}

/** `snapshot.line`, or null for no line and for anything that is not one. */
export function decodeSeatLayerWaitingLine(value: unknown): SeatLayerWaitingLine | null {
  const item = asObject(value);
  if (item === undefined) return null;
  return Object.freeze({
    button: decodeButton(item.button),
    note: decodeNote(item.note),
    turn: decodeTurn(item.turn),
  });
}

/** `evt picker.notice`; a tone this build does not know is a neutral one. */
export function decodeSeatLayerPickerNotice(value: unknown): SeatLayerPickerNotice | undefined {
  const item = asObject(value);
  const message = words(item?.message);
  if (message === '') return undefined;
  const tone = item?.tone;
  return Object.freeze({
    message,
    tone: tone === 'success' || tone === 'warning' ? tone : 'neutral',
  });
}

/**
 * Whether the line has words on the button or in the note. The sale has then
 * not opened yet for this buyer, which is not the same as closed.
 *
 * @deprecated Internal; goes away in 2.0.
 */
export function seatLayerWaitingLineSpeaks(line: SeatLayerWaitingLine | null | undefined): boolean {
  return line != null && (line.button !== null || line.note !== null);
}

/** `next`, or `previous` itself where the two say the same. */
function kept<Part extends object>(previous: Part | null | undefined, next: Part | null): Part | null {
  if (previous == null || next === null) return next;
  const before = previous as Record<string, unknown>;
  return Object.entries(next).every(([key, value]) => before[key] === value) ? previous : next;
}

/**
 * What the line says now: the last of a snapshot and a `picker.line` event.
 *
 * During a countdown the event comes once a second and changes the button
 * alone. The parts that stay the same keep their identity, so a surface that
 * reads one of them is not drawn again for the others.
 */
export class SeatLayerWaitingLineStore {
  private current: SeatLayerWaitingLine | null = null;
  private joiningValue = false;
  private readonly listeners = new Set<() => void>();

  get line(): SeatLayerWaitingLine | null {
    return this.current;
  }

  /** Whether a press on the button is still waiting for its answer. */
  get joining(): boolean {
    return this.joiningValue;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  accept(next: SeatLayerWaitingLine | null): void {
    const previous = this.current;
    if (next === null) {
      if (previous === null) return;
      this.current = null;
    } else {
      const line = {
        button: kept(previous?.button, next.button),
        note: kept(previous?.note, next.note),
        turn: kept(previous?.turn, next.turn),
      };
      if (kept(previous, line) === previous && previous !== null) return;
      this.current = Object.freeze(line);
    }
    this.notify();
  }

  setJoining(joining: boolean): void {
    if (this.joiningValue === joining) return;
    this.joiningValue = joining;
    this.notify();
  }

  dispose(): void {
    this.listeners.clear();
  }

  private notify(): void {
    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch {
        // A listener of the app cannot break the bridge's event pump.
      }
    }
  }
}
