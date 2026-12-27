import { seatLayerCartCardSpokenLabel } from './cartCardParts';
import { seatLayerCartCardName, seatLayerCartFacts, seatLayerCartFactText, type SeatLayerCartCardFact } from './cartFacts';
import type { SeatLayerTicketLine } from './cartLines';
import type { SeatLayerCartPlace } from './cartRows';
import { chartSeatLayerPickerColor } from './chartColor';
import { seatLayerPickerFactSeparator, seatLayerPickerSeatSectionId } from './confirmCardIdentity';
import type { SeatLayerPickerCartLine, SeatLayerPickerSelectedSeat } from './models';
import { seatLayerPickerCartNotes, type SeatLayerPickerSeatNote } from './seatNotes';
import type { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { seatLayerPickerSuiteOf } from './suites';
import { seatLayerPickerAsksForParty, seatLayerPickerPartyRange, seatLayerPickerPartyVaries } from './tableParty';

/** One ticket of the cart with everything its card says about it. */
export interface SeatLayerCartTicket extends SeatLayerCartPlace {
  readonly line: SeatLayerTicketLine<SeatLayerPickerCartLine>;
  /** The place; the same as `section`. */
  readonly name: string;
  /** Where in the place, then the ticket type. */
  readonly facts: readonly SeatLayerCartCardFact[];
  /** The ticket type, where the buyer had one to choose. */
  readonly type: string;
  /** Where a whole suite's seats are. */
  readonly place: string | undefined;
  readonly amountText: string;
  readonly categoryColor: string;
  readonly notes: readonly SeatLayerPickerSeatNote[];
  /** The whole ticket, as a screen reader says it. */
  readonly spoken: string;
  /** What a screen reader calls the way to the card of its table; undefined where the guests stay as they are. */
  readonly changeLabel: string | undefined;
  /** The words of its ×. */
  readonly removeLabel: string;
  readonly seatId: string | undefined;
  /** Whether the seat has a view of its own to open. */
  readonly hasView: boolean;
  /** Whether the buyer chose it after the hold that is running. */
  readonly unheld: boolean;
}

const noNotes: readonly SeatLayerPickerSeatNote[] = Object.freeze([]);

export function describeSeatLayerCartTicket(
  scope: ReturnType<typeof useSeatLayerPickerScope>,
  line: SeatLayerTicketLine<SeatLayerPickerCartLine>,
): SeatLayerCartTicket {
  const seat = line.selection as Readonly<SeatLayerPickerSelectedSeat> | null;
  // A whole suite is its own name, the page's words and the page's price; what
  // the organizer said about one of its seats is not about the suite.
  const suite = seatLayerPickerSuiteOf(scope.snapshot, line.item);
  const total = suite === undefined ? line.total : suite.price;
  const currency = suite === undefined ? line.currency : suite.currency;
  const amountText = total === null || !currency ? '' : scope.formatMoney(total, currency);
  const translate: typeof scope.strings.translate = (key, options) => scope.strings.translate(key, options);
  const name = seatLayerCartCardName(line, suite, translate);
  const category = scope.snapshot?.categories.find((item) => item.key === line.categoryKey);
  const facts = seatLayerCartFacts(
    line, suite, seatLayerPickerSeatSectionId(scope, { sectionLabel: line.section }), translate, category?.tiers,
  );
  const number = facts.find((fact) => fact.value !== '' && fact.value === line.seatLabel)?.value;
  // A numbered seat of a row says its row first and its number second.
  const [first, second] = facts;
  const inRow = suite === undefined && first?.value !== undefined && first.value !== '' &&
    second !== undefined && second.word !== '' && second.value !== '' && second.value === number;
  // The type is read out only where it is not already the name of the card.
  const typeIsName = suite !== undefined || line.categoryLabel.toLowerCase() === name.toLowerCase();
  // A line without its selected seat (a hold's line for a seat the buyer has
  // since dropped) simply says no notes; the row model itself takes a seat.
  const notes = seat === null || suite !== undefined ? noNotes : seatLayerPickerCartNotes(seat, scope.strings);
  const together = seatLayerCartSoldWith(line).length;
  const party = suite === undefined && seat !== null && !scope.readOnly && seatLayerPickerAsksForParty(scope, seat)
    ? seatLayerPickerPartyRange(scope.snapshot, seat) : undefined;
  return {
    amountText,
    changeLabel: party === undefined || !seatLayerPickerPartyVaries(party) ? undefined
      : `${translate('changeWord')}: ${[name, ...facts.map(seatLayerCartFactText)].join(', ')}`,
    categoryColor: chartSeatLayerPickerColor(category?.color, scope.resolvedTheme.colors.accent),
    facts,
    hasView: suite === undefined && Boolean(seat?.seatViewThumb),
    held: line.held,
    unheld: line.unheld,
    line,
    name,
    notes,
    place: suite?.placeText ?? undefined,
    removeLabel: together > 1 ? translate('removeSeats', { count: together }) : line.item.objectType === 'ga'
      ? `${translate('removeTickets', { count: line.quantity, values: { count: line.quantity } })} ${name}` : suite === undefined
      ? [translate('removeSeat'), name, number].filter(Boolean).join(' ')
      : `${suite.removeText || translate('removeSeat')} ${suite.name}`,
    row: inRow ? seatLayerCartFactText(first) : '',
    seat: inRow ? second.value : '',
    seatId: seat?.id,
    section: name,
    spoken: seatLayerCartCardSpokenLabel({
      amountText,
      ...(typeIsName ? {} : { categoryLabel: line.categoryLabel }),
      identity: [name, ...facts.map(seatLayerCartFactText), suite?.placeText].filter(Boolean).join(seatLayerPickerFactSeparator),
      notes,
      ...(line.offer?.name ? { offerName: line.offer.name } : {}),
    }),
    type: inRow ? facts.slice(2).map(seatLayerCartFactText).join(' ') : '',
  };
}

/** The ids of the seats that are sold only together, this line's own among them; none for any other line. */
export function seatLayerCartSoldWith(line: SeatLayerTicketLine<SeatLayerPickerCartLine>): readonly string[] {
  return line.selection?.resale?.seatIds ?? [];
}
