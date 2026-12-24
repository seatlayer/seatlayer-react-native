import { asFiniteNumber, asObject, asString } from '../json';
import type { SeatLayerPriceOffer } from '../types';
import type { SeatLayerPickerSnapshot } from './models';

/**
 * The ticket offer that runs, or the next one (`ticket-offer-v1`).
 *
 * The page reads the offer, counts it down and says it in the buyer's language,
 * ready to print. While it counts down a new snapshot comes with each minute.
 */
export interface SeatLayerTicketOffer {
  /** False for an offer that starts later. */
  readonly running: boolean;
  /** Whether the organizer calls it an early bird: its own mark and colour. */
  readonly earlyBird: boolean;
  /** "Early bird". */
  readonly name: string;
  /**
   * What stands over the name, "Current ticket offer". Null for an offer on some
   * ticket types only, which says its name and its end.
   */
  readonly kicker: string | null;
  /** Its facts, "€60 · 12 available · 2d 5h left"; empty without any. */
  readonly line: string;
  /** How the offer works, for a press on the "i"; null where `kicker` is. */
  readonly detail: string | null;
  /** The name of that "i" for a screen reader; null where `detail` is. */
  readonly detailLabel: string | null;
}

const words = (value: unknown): string => asString(value)?.trim() ?? '';

/** `snapshot.offer`, or null for no offer and for one without a name. */
export function decodeSeatLayerTicketOffer(value: unknown): SeatLayerTicketOffer | null {
  const item = asObject(value);
  const name = words(item?.name);
  if (name === '') return null;
  return Object.freeze({
    running: item?.running !== false,
    earlyBird: item?.earlyBird === true,
    name,
    kicker: words(item?.kicker) || null,
    line: words(item?.line),
    detail: words(item?.detail) || null,
    detailLabel: words(item?.detailLabel) || null,
  });
}

/** `onOffer` of a category or a ticket type; undefined where no offer sets the price. */
export function decodeSeatLayerPriceOffer(value: unknown): SeatLayerPriceOffer | undefined {
  const item = asObject(value);
  if (item === undefined) return undefined;
  return Object.freeze({
    name: words(item.name) || null,
    earlyBird: item.earlyBird === true,
    previousPrice: asFiniteNumber(item.previousPrice) ?? null,
  });
}

/**
 * The offer that sets the price of a category, or of its ticket type `tierId`;
 * null where the price is not on offer.
 */
export function seatLayerPriceOfferOf(
  snapshot: Pick<SeatLayerPickerSnapshot, 'categories'> | null | undefined,
  categoryKey: string | null | undefined,
  tierId?: string | null,
): SeatLayerPriceOffer | null {
  const category = snapshot?.categories.find((item) => item.key === categoryKey);
  const tier = category?.tiers?.find((item) => item.id === tierId);
  return (tier ?? category)?.onOffer ?? null;
}
