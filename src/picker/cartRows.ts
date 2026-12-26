/**
 * Which tickets of the cart share a card, and in which order (spec §3.10.2).
 *
 * The numbered seats of one row stand on one card, where the first of them was
 * chosen, in the order of their numbers. Every other ticket keeps a card of its
 * own: a place alone in its row, a table booked as one, a standing area, a whole
 * suite.
 *
 * Plain data in and out, like `cartLines`.
 */

/** What the cards need to know about a ticket. */
export interface SeatLayerCartPlace {
  /** The section, or what stands in its place. */
  readonly section: string;
  /** The row with its word, "Row 28"; empty where the ticket is no numbered seat of a row. */
  readonly row: string;
  /** The seat's number. */
  readonly seat: string;
  /** Whether the server has set the ticket aside already. */
  readonly held: boolean;
}

/** The tickets as cards: the seats of one row together, each other ticket alone. */
export function seatLayerCartCards<T extends SeatLayerCartPlace>(tickets: readonly T[]): readonly (readonly T[])[] {
  const rows = new Map<string, T[]>();
  const cards: T[][] = [];
  for (const ticket of tickets) {
    const key = ticket.row && ticket.seat ? JSON.stringify([ticket.section, ticket.row, ticket.held]) : undefined;
    const row = key === undefined ? undefined : rows.get(key);
    if (row !== undefined) {
      row.push(ticket);
      continue;
    }
    const card = [ticket];
    if (key !== undefined) rows.set(key, card);
    cards.push(card);
  }
  for (const row of rows.values()) row.sort((a, b) => compareSeatLayerSeats(a.seat, b.seat));
  return cards;
}

/** The seats that cost the same, together: one price, one ticket type, one offer. */
export function seatLayerCartPriceSets<T>(seats: readonly T[], priceOf: (seat: T) => string): readonly (readonly T[])[] {
  const sets = new Map<string, T[]>();
  for (const seat of seats) {
    const key = priceOf(seat);
    const set = sets.get(key);
    if (set === undefined) sets.set(key, [seat]);
    else set.push(seat);
  }
  return [...sets.values()];
}

/** Seat 6 before seat 10, and 10 before 10A. Not every engine a phone runs sorts numbers in words by itself. */
export function compareSeatLayerSeats(a: string, b: string): number {
  const left = a.match(/\d+|\D+/gu) ?? [];
  const right = b.match(/\d+|\D+/gu) ?? [];
  for (let index = 0; index < Math.min(left.length, right.length); index += 1) {
    const one = left[index]!;
    const other = right[index]!;
    const numbers = /^\d/u.test(one) && /^\d/u.test(other);
    const order = numbers ? Number(one) - Number(other) : one < other ? -1 : one > other ? 1 : 0;
    if (order !== 0) return order;
  }
  return left.length - right.length;
}
