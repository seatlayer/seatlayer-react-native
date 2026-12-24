import type { SelectedSeat } from '../types';
import { seatLayerPickerConfirmMissingValue, type SeatLayerPickerConfirmPlace } from './confirmCardIdentity';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import type { SeatLayerPickerSeatNote } from './seatNotes';
import { seatLayerPickerSuiteOf } from './suites';

/** What a seat card says instead of its seat's own words where the seat stands for a suite. */
export interface SeatLayerConfirmSuiteWords {
  /** The suite's name and its guests. */
  readonly place: SeatLayerPickerConfirmPlace;
  /** What kind of suite it is, in the place of the category; undefined for the category's own name. */
  readonly bandName: string | undefined;
  /** The price of the whole suite; undefined until the page has said it. */
  readonly price: string | undefined;
  /** Where its seats are, then what comes with it: rows without an icon. */
  readonly notes: readonly SeatLayerPickerSeatNote[];
  readonly addLabel: string;
  readonly removeLabel: string;
  /** The card in one sentence, which is the dialog's name. */
  readonly sentence: string;
}

/** Where a suite's seats are, then what comes with it: rows without an icon. */
export function seatLayerSuiteNotes(
  suite: Readonly<{ placeText: string | null; includedText: string | null }>,
): readonly SeatLayerPickerSeatNote[] {
  const note = (key: string, title: string | null): readonly SeatLayerPickerSeatNote[] =>
    title === null ? [] : [Object.freeze({ key, iconKey: '', title, tone: 'access' as const })];
  return Object.freeze([...note('suite-place', suite.placeText), ...note('suite-included', suite.includedText)]);
}

/** The words of the suite `seat` is one of (§3.13.17), or undefined for a seat of its own. */
export function seatLayerConfirmSuiteWords(
  scope: Pick<SeatLayerPickerScopeValue, 'snapshot' | 'strings' | 'formatMoney'>,
  seat: SelectedSeat,
  categoryName: string,
): SeatLayerConfirmSuiteWords | undefined {
  const suite = seatLayerPickerSuiteOf(scope.snapshot, seat);
  if (suite === undefined) return undefined;
  const { strings } = scope;
  const guests = suite.guests > 0 ? String(suite.guests) : seatLayerPickerConfirmMissingValue;
  const price = suite.price === null ? undefined : scope.formatMoney(suite.price, suite.currency);
  const parts = [suite.name, `${strings.translate('guestsWord')} ${guests}`, suite.kindText || categoryName, price];
  return Object.freeze({
    place: Object.freeze({
      section: suite.name,
      place: suite.guestsText || `${strings.translate('guestsWord')} ${guests}`,
    }),
    bandName: suite.kindText || undefined,
    price,
    notes: seatLayerSuiteNotes(suite),
    addLabel: suite.addText || strings.translate('select'),
    removeLabel: suite.removeText || strings.translate('removeSeat'),
    sentence: strings.translate('seatIdentity', { values: { parts: parts.filter(Boolean).join(' · ') } }),
  });
}
