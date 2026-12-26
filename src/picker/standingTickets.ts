/**
 * Standing tickets of one area that are the same ticket: one kind, one price.
 * Nothing tells one from another, so the buyer sees them as one line with their
 * number, and they leave the cart together (spec §3.10.2).
 */

/** What tells the tickets of an area apart; cart lines and booked lines have it. */
export interface SeatLayerStandingTicket {
  readonly label: string;
  readonly objectType: string;
  readonly quantity: number;
  readonly objectId?: string | null;
  readonly displayLabel?: string | null;
  readonly categoryKey?: string | null;
  readonly tierId?: string | null;
  readonly unitPrice?: number | null;
  readonly currency?: string | null;
  readonly held?: boolean | null;
}

/** What `item` has in common with the tickets that are the same as it; undefined for every ticket with a place of its own. */
export function seatLayerStandingKey(item: SeatLayerStandingTicket | null | undefined): string | undefined {
  if (item?.objectType !== 'ga') return undefined;
  // The page numbers the places of an area behind the area's own id.
  const area = /^__sl_ga__(.+)__[^_]*$/u.exec(item.label)?.[1] ?? item.objectId ?? item.displayLabel ?? item.label;
  return JSON.stringify([area, item.categoryKey, item.tierId ?? null, item.unitPrice, item.currency, item.held ?? null]);
}

/** `items` with the first of the same standing tickets standing for all of them, and for their number. */
export function seatLayerStandingTogether<Item extends SeatLayerStandingTicket>(items: readonly Item[]): readonly Item[] {
  const at = new Map<string, number>();
  const together: Item[] = [];
  for (const item of items) {
    const key = seatLayerStandingKey(item);
    const first = key === undefined ? undefined : at.get(key);
    if (first === undefined) {
      if (key !== undefined) at.set(key, together.length);
      together.push(item);
    } else {
      together[first] = { ...together[first]!, quantity: together[first]!.quantity + item.quantity };
    }
  }
  return together;
}

/** Every one of `items` that is the same standing ticket as `item`, the ones `item` stands for among them. */
export function seatLayerStandingLike<Item extends SeatLayerStandingTicket>(item: Item, items: readonly Item[]): readonly Item[] {
  const key = seatLayerStandingKey(item);
  return key === undefined ? [item] : items.filter((other) => seatLayerStandingKey(other) === key);
}
