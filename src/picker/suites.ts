import { asArray, asFiniteNumber, asInteger, asObject, asString } from '../json';
import type { SeatSuite } from '../types';
import type { SeatLayerPickerCartLine, SeatLayerPickerCheckoutHandoff, SeatLayerPickerSnapshot } from './models';

/**
 * One suite the buyer has chosen or holds (`whole-suites-v1`): a section the
 * event sells as one, all of its seats to one buyer. The words arrive in the
 * buyer's language, ready to print.
 */
export interface SeatLayerPickerSuite {
  /** What `seat.suite.id` and a cart line's `suiteId` name. */
  readonly id: string;
  /** "Suite 4". */
  readonly name: string;
  readonly guests: number;
  /** "12 guests"; empty where the page did not say. */
  readonly guestsText: string;
  /** What it is, in the place of a ticket type: "Whole suite". */
  readonly kindText: string;
  /** Where its seats are, "Rows A–B, seats 1–6"; null on a plan without rows. */
  readonly placeText: string | null;
  /** What comes with it, "Private bar and parking"; null for nothing. */
  readonly includedText: string | null;
  /** The answer that takes it: "Add suite". */
  readonly addText: string;
  /** The answer that gives it back: "Remove suite". */
  readonly removeText: string;
  /**
   * The price of the whole suite, in major units; null where the page did not
   * say. The unit prices of its lines are not a price to show.
   */
  readonly price: number | null;
  readonly currency: string;
  /** The inventory labels of its seats. */
  readonly labels: readonly string[];
  /** The map's ids of its seats. */
  readonly seatIds: readonly string[];
}

/**
 * What a price list says of a category's whole suites (`category-prices-v1`):
 * suites that are sold to one buyer, all seats together.
 */
export interface SeatLayerCategorySuites {
  /** What they are, for a line of their own: "Whole suite". */
  readonly label: string;
  /**
   * Single seats of the category sell too, so the suites have a line of their
   * own under the category's. Otherwise this stands in the place of the
   * category's price.
   */
  readonly beside: boolean;
  /** The lowest price of a suite; null while buyers ask for all of them. */
  readonly priceMin: number | null;
  /** The highest price of a suite; null while buyers ask for all of them. */
  readonly priceMax: number | null;
  /**
   * What stands in the place of a price while buyers ask for all of them: "On
   * request", in the page's language.
   */
  readonly priceText: string | null;
}

const words = (value: unknown): string => asString(value)?.trim() ?? '';

const texts = (value: unknown): readonly string[] => Object.freeze(asArray(value)
  .map(asString)
  .filter((item): item is string => item !== undefined && item !== ''));

/** One entry of `snapshot.suites`; undefined without an id and a name. */
export function decodeSeatLayerPickerSuite(value: unknown): SeatLayerPickerSuite | undefined {
  const item = asObject(value);
  const id = words(item?.id);
  const name = words(item?.name);
  if (id === '' || name === '') return undefined;
  const labels = texts(item?.labels);
  return Object.freeze({
    id,
    name,
    guests: asInteger(item?.guests) ?? labels.length,
    guestsText: words(item?.guestsText),
    kindText: words(item?.kindText),
    placeText: words(item?.placeText) || null,
    includedText: words(item?.includedText) || null,
    addText: words(item?.addText),
    removeText: words(item?.removeText),
    price: asFiniteNumber(item?.price) ?? null,
    currency: asString(item?.currency) ?? 'USD',
    labels,
    seatIds: texts(item?.seatIds),
  });
}

/** `wholeSuites` of a category; undefined without a label, and without both a price and a text. */
export function decodeSeatLayerCategorySuites(value: unknown): SeatLayerCategorySuites | undefined {
  const item = asObject(value);
  const label = words(item?.label);
  const priceMin = asFiniteNumber(item?.priceMin) ?? null;
  const priceText = words(item?.priceText) || null;
  if (label === '' || (priceMin === null && priceText === null)) return undefined;
  return Object.freeze({
    label,
    beside: item?.beside === true,
    priceMin,
    priceMax: asFiniteNumber(item?.priceMax) ?? priceMin,
    priceText,
  });
}

/** What names a suite: a seat with its `suite`, or a cart line with its `suiteId`. */
interface SuiteMember {
  readonly suite?: SeatSuite | null;
  readonly suiteId?: string | null;
}

/** The id of the suite a seat or a cart line is one seat of; undefined for a ticket of its own. */
export function seatLayerSuiteIdOf(member: SuiteMember | null | undefined): string | undefined {
  return member?.suiteId || member?.suite?.id || undefined;
}

/**
 * The suite a seat or a cart line stands for, or undefined for a ticket of its
 * own. A suite the snapshot does not describe has only the name and the number
 * of seats the seat itself carries, and no price.
 */
export function seatLayerPickerSuiteOf(
  snapshot: SeatLayerPickerSnapshot | undefined,
  member: SuiteMember | null | undefined,
): SeatLayerPickerSuite | undefined {
  const id = seatLayerSuiteIdOf(member);
  if (id === undefined) return undefined;
  const described = snapshot?.suites?.find((suite) => suite.id === id);
  if (described !== undefined) return described;
  const lines = snapshot?.cartLines.filter((line) => line.suiteId === id) ?? [];
  const named = member?.suite ?? lines.find((line) => line.suite !== undefined)?.suite;
  return Object.freeze({
    id,
    name: named?.name ?? lines[0]?.sectionLabel ?? id,
    guests: named?.seats ?? lines.length,
    guestsText: '',
    kindText: '',
    placeText: null,
    includedText: null,
    addText: '',
    removeText: '',
    price: null,
    currency: snapshot?.currency ?? 'USD',
    labels: Object.freeze(lines.map((line) => line.label)),
    seatIds: Object.freeze([]),
  });
}

/** `items` with the first seat of each suite standing for all of them, where it stood. */
export function seatLayerSuitesOnce<Item extends SuiteMember>(items: readonly Item[]): readonly Item[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = seatLayerSuiteIdOf(item);
    if (id === undefined) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * How many tickets of the order's limit the cart takes: a suite is one,
 * whatever number of seats it has.
 */
export function seatLayerPickerTicketsOfLimit(snapshot: SeatLayerPickerSnapshot): number {
  const seats = snapshot.cartLines.filter((line) => seatLayerSuiteIdOf(line) !== undefined);
  if (seats.length === 0) return snapshot.ticketCount;
  return snapshot.ticketCount - seats.reduce((sum, line) => sum + line.quantity, 0) +
    seatLayerSuitesOnce(seats).length;
}

/**
 * What the tickets in `lines` cost, with each suite at the page's own price;
 * null where the page has not priced one of them.
 */
export function seatLayerPickerSuiteTotal(
  snapshot: SeatLayerPickerSnapshot,
  lines: readonly SeatLayerPickerCartLine[],
): number | null {
  let total = 0;
  for (const line of seatLayerSuitesOnce(lines)) {
    const suite = seatLayerPickerSuiteOf(snapshot, line);
    if (suite === undefined) total += line.unitPrice * line.quantity;
    else if (suite.price === null) return null;
    else total += suite.price;
  }
  return total;
}

const checkoutCounts = new WeakMap<SeatLayerPickerCheckoutHandoff, string>();

/** Keeps the page's count words of the cart that `handoff` took to checkout. */
export function rememberSeatLayerPickerCheckoutCount(
  handoff: SeatLayerPickerCheckoutHandoff,
  countText: string | undefined,
): void {
  if (countText !== undefined) checkoutCounts.set(handoff, countText);
}

/** The page's count words for a cart that went to checkout; undefined for the picker's own. */
export function seatLayerPickerCheckoutCount(handoff: SeatLayerPickerCheckoutHandoff): string | undefined {
  return checkoutCounts.get(handoff);
}
