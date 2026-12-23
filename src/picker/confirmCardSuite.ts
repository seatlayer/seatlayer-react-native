import type { SelectedSeat } from '../types';
import {
  seatLayerPickerConfirmMissingValue, type SeatLayerPickerConfirmIdentityCell,
} from './confirmCardIdentity';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import type { SeatLayerPickerSeatNote } from './seatNotes';
import { seatLayerPickerSuiteOf } from './suites';
import { seatLayerPickerTokens } from './tokens.g';

/** What a seat card says instead of its seat's own words where the seat stands for a suite. */
export interface SeatLayerConfirmSuiteWords {
  /** Two equal cells: the suite's name and its guests. */
  readonly cells: readonly SeatLayerPickerConfirmIdentityCell[];
  /** What it is, in the place of the ticket type; undefined for the category's own name. */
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
  const note = (key: string, title: string | null): readonly SeatLayerPickerSeatNote[] =>
    title === null ? [] : [Object.freeze({ key, iconKey: '', title, tone: 'access' as const })];
  const parts = [suite.name, `${strings.translate('guestsWord')} ${guests}`, suite.kindText || categoryName, price];
  return Object.freeze({
    cells: Object.freeze([
      Object.freeze({
        key: strings.translate('sectionWord'),
        value: suite.name,
        long: suite.name.length > seatLayerPickerTokens.size.confirmSectionShortMax,
      }),
      Object.freeze({ key: strings.translate('guestsWord'), value: guests, long: false }),
    ]),
    bandName: suite.kindText || undefined,
    price,
    notes: Object.freeze([...note('suite-place', suite.placeText), ...note('suite-included', suite.includedText)]),
    addLabel: suite.addText || strings.translate('select'),
    removeLabel: suite.removeText || strings.translate('removeSeat'),
    sentence: strings.translate('seatIdentity', { values: { parts: parts.filter(Boolean).join(' · ') } }),
  });
}
