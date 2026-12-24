import type { SeatLayerPriceOffer } from '../types';
import { formatSeatLayerPickerMoney, type SeatLayerPickerMoneyFormatter } from './format';
import type { SeatLayerPickerCategory, SeatLayerPickerSnapshot } from './models';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';

/**
 * What the prices say, line by line: a category, or the whole suites of one.
 * The chips over the phone's map and the list beside the wide one are drawn
 * from the same lines, so they cannot disagree.
 */
export interface SeatLayerPickerPriceLine {
  /** The category it filters the map to. */
  readonly category: SeatLayerPickerCategory;
  /** The whole suites' own line, under the category's. */
  readonly ofSuites: boolean;
  readonly label: string;
  /** The lowest price, written out; undefined where there is none to print. */
  readonly lowest?: string;
  /** The highest price, where it is another one. */
  readonly highest?: string;
  /** What stands in the place of a price: "On request". */
  readonly words?: string;
  /** The ticket offer that sets the price. */
  readonly offer?: Readonly<SeatLayerPriceOffer>;
  /** The price before that offer, while there is a ticket left to buy at the new one. */
  readonly before?: string;
  readonly soldOut: boolean;
}

/** The whole price, for a line with room: "€30–€40". */
export function seatLayerPickerPriceRange({ highest, lowest, words }: SeatLayerPickerPriceLine): string | undefined {
  return words ?? (highest === undefined ? lowest : `${lowest}–${highest}`);
}

/** The price on a chip. A spread does not fit one, so it is its floor: "€30+". */
export function seatLayerPickerPriceFloor({ highest, lowest, words }: SeatLayerPickerPriceLine): string | undefined {
  return words ?? (highest === undefined ? lowest : `${lowest}+`);
}

/** What a screen reader says, with the price as it is drawn. */
export function seatLayerPickerSpokenPrice(
  line: SeatLayerPickerPriceLine,
  amount: string | undefined,
  soldOutWord: string,
): string {
  return [
    amount === undefined ? line.label : `${line.label} — ${amount}`,
    line.offer?.name,
    line.soldOut ? soldOutWord : undefined,
  ].filter(Boolean).join(', ');
}

/**
 * §3.2 / §4.9. Only `category-availability-v1`'s `free` is trustworthy: an
 * ABSENT figure means unknown, never zero, and is never struck. `available`
 * reports 0 for a count that has not landed yet, so it can never say sold out.
 */
export function seatLayerPickerLegendSoldOut(
  category: Readonly<{ free?: number }>,
): boolean {
  return typeof category.free === 'number' && Number.isFinite(category.free) &&
    category.free <= 0;
}

/** The two ends of a category's own price, or undefined for one without a price. */
function ownPrice({ hasPrice, priceMax, priceMin }: SeatLayerPickerCategory): readonly [number, number] | undefined {
  const lowest = Number.isFinite(priceMin) ? priceMin : 0;
  const highest = Number.isFinite(priceMax) ? Math.max(lowest, priceMax) : lowest;
  return (hasPrice ?? highest > 0) ? [lowest, highest] : undefined;
}

function onSale(snapshot: SeatLayerPickerSnapshot | undefined): readonly SeatLayerPickerCategory[] {
  return snapshot?.categories.filter((category) => !category.notForSale) ?? [];
}

const allFree = (categories: readonly SeatLayerPickerCategory[]): boolean =>
  categories.every((category) => category.wholeSuites === undefined && !((ownPrice(category)?.[1] ?? 0) > 0));

/**
 * Whether there are prices to show and nothing on sale costs anything. They
 * then name the categories only, never "Free" five times over.
 */
export function seatLayerPickerAllFree(snapshot: SeatLayerPickerSnapshot | undefined): boolean {
  const categories = onSale(snapshot);
  return categories.length > 0 && allFree(categories);
}

/**
 * The lines for every category on sale. One that sells single seats and whole
 * suites has a line for each.
 */
export function seatLayerPickerPriceLines(
  scope: Pick<SeatLayerPickerScopeValue, 'pricing' | 'reportError' | 'snapshot' | 'strings'>,
  formatter: SeatLayerPickerMoneyFormatter | undefined = scope.pricing?.formatter,
): readonly SeatLayerPickerPriceLine[] {
  const { snapshot, strings } = scope;
  const money = (amount: number): string => formatSeatLayerPickerMoney(
    amount, snapshot?.currency ?? '', formatter, scope.reportError, strings.locale, strings.translate('free'),
  );
  const written = (lowest: number, highest: number) => ({
    lowest: money(lowest),
    ...(highest === lowest ? {} : { highest: money(highest) }),
  });
  const categories = onSale(snapshot);
  const free = allFree(categories);
  return categories.flatMap((category) => {
    const { label, wholeSuites: suites } = category;
    const soldOut = seatLayerPickerLegendSoldOut(category);
    const lines: SeatLayerPickerPriceLine[] = [];
    if (suites === undefined || suites.beside) {
      const price = free ? undefined : ownPrice(category);
      const offer = free ? undefined : category.onOffer;
      const before = soldOut || price === undefined ? null : offer?.previousPrice ?? null;
      lines.push({
        category, label, offer, ofSuites: false, soldOut,
        ...(price === undefined ? {} : written(...price)),
        ...(before === null ? {} : { before: money(before) }),
      });
    }
    if (suites !== undefined) {
      const { beside, priceMin, priceMax, priceText } = suites;
      lines.push({
        category, label: beside ? suites.label : label, ofSuites: beside, soldOut,
        ...(priceMin === null ? { words: priceText ?? undefined } : written(priceMin, priceMax ?? priceMin)),
      });
    }
    return lines;
  });
}
