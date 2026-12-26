import type { SelectedSeat } from '../types';
import {
  seatLayerPickerFactSeparator, seatLayerPickerSeatSectionId, seatLayerPickerTableCells,
  seatLayerPickerWordInSentence, seatLayerTableName,
} from './confirmCardIdentity';
import { normalizeSeatLayerPickerRowLabel } from './format';
import type { SeatLayerPickerSuite } from './suites';

/** What the seat card says: the seat's name and where it is, and the numbers of several seats. */

type Translate = (key: string, options?: { values?: Record<string, string | number> }) => string;

/** Where a seat's number stands in a count: 7 for "7", 3 for "C"; undefined for one that counts nothing. */
function rank(number: string): number | undefined {
  if (/^\d+$/.test(number)) return Number(number);
  return /^[A-Za-z]$/.test(number) ? number.toUpperCase().charCodeAt(0) : undefined;
}

/** "3", "3 and 4", "3 to 5", and "1, 3, and 5" where the row counts in twos. */
export function seatLayerPickerSeatNumbers(numbers: readonly string[], translate: Translate): string {
  const ranks = numbers.map(rank);
  const counts = ranks.every((value) => value !== undefined);
  const sorted = counts ? [...numbers].sort((a, b) => rank(a)! - rank(b)!) : [...numbers];
  const last = sorted[sorted.length - 1];
  if (sorted.length < 2) return last ?? '';
  const pair = (key: 'listPair' | 'listMiddle' | 'listLast', first: string, second: string) =>
    translate(key, { values: { first, second } });
  if (sorted.length === 2) return pair('listPair', sorted[0]!, last!);
  const unbroken = counts && sorted.every((number, index) => index === 0 || rank(number)! - rank(sorted[index - 1]!)! === 1);
  if (unbroken) return translate('seatRange', { values: { from: sorted[0]!, to: last! } });
  const list = sorted.slice(1, -1).reduce((said, number) => pair('listMiddle', said, number), sorted[0]!);
  return pair('listLast', list, last!);
}

/** What a seat card is about, in two lines and in one sentence. */
export interface SeatLayerPickerSeatCardNames {
  /** Where it is: "Stalls D · Standard". May be empty. */
  readonly place: string;
  /** What it is: "Row D, seats 3 to 5". */
  readonly title: string;
}

type CardScope = Parameters<typeof seatLayerPickerSeatSectionId>[0] & {
  readonly strings: { translate: Translate };
};

/**
 * The names on the card about `seats`, the first of which was pressed.
 *
 * `category` is the category's name, or undefined where the card leaves it out.
 */
export function seatLayerPickerSeatCardNames(
  scope: CardScope,
  seats: readonly [SelectedSeat, ...SelectedSeat[]],
  { category, inCart = false, suite }: Readonly<{ category?: string; inCart?: boolean; suite?: SeatLayerPickerSuite }> = {},
): SeatLayerPickerSeatCardNames {
  const { translate } = scope.strings;
  const seat = seats[0];
  const kind = clean(category);
  if (suite !== undefined) {
    return Object.freeze({
      place: joined([kind, suite.guestsText || (suite.guests > 0 ? `${translate('guestsWord')} ${suite.guests}` : '')]),
      title: clean(suite.name) || buyerLabel(seat),
    });
  }
  const section = clean(seat.sectionLabel);
  // A ticket in the cart has its type already, where there was one to choose.
  const bought = inCart && (seat.tiers?.length ?? 0) > 1
    ? seat.tiers?.find((tier) => tier.id === seat.tierId)?.name : undefined;
  const facts = [section, sameName(kind, section) ? '' : kind, clean(bought)];
  // The card has a line of its own for a table's guests.
  const table = seatLayerPickerTableCells(seat, translate);
  if (table !== undefined) {
    return Object.freeze({ place: joined(facts), title: seatLayerTableName(table[table.length - 1]!.value, translate) });
  }
  return Object.freeze({ place: joined(facts), title: seatTitle(scope, seats) });
}

function seatTitle(scope: CardScope, seats: readonly [SelectedSeat, ...SelectedSeat[]]): string {
  const { translate } = scope.strings;
  const seat = seats[0];
  const number = clean(seat.seatNumber);
  if (seat.objectType === 'booth' || number === '') {
    return clean(seat.displayLabel) || clean(seat.rowLabel) || clean(seat.label);
  }
  const row = normalizeSeatLayerPickerRowLabel(
    clean(seat.rowLabel), clean(seat.sectionLabel), seatLayerPickerSeatSectionId(scope, seat),
  );
  const several = seats.length > 1;
  const said: Record<string, string> = several
    ? { seats: seatLayerPickerSeatNumbers(seats.map((one) => clean(one.seatNumber) || buyerLabel(one)), translate) }
    : { seat: number };
  const say = (one: string, many: string, values: Record<string, string> = {}): string =>
    translate(several ? many : one, { values: { ...values, ...said } });
  if (row === '') return say('seatAlone', 'seatsAlone');
  // The sentence has the word for a row in it. A box, a bench or a chart's own
  // word stands in its place.
  const word = seatLayerPickerWordInSentence(clean(seat.displayType) || clean(seat.rowType) || translate('rowWord'));
  const sentence = say('rowSeat', 'rowSeats', { row });
  if (sameName(word, translate('rowWord')) || sentence.toLocaleLowerCase().includes(word.toLocaleLowerCase())) return sentence;
  return say('placeSeat', 'placeSeats', { place: `${word} ${row}` });
}

/** What the buyer knows the seat by. */
function buyerLabel(seat: SelectedSeat): string {
  return clean(seat.displayLabel) || clean(seat.label);
}

function joined(facts: readonly string[]): string {
  return facts.filter(Boolean).join(seatLayerPickerFactSeparator);
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
