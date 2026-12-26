import { compareSeatLayerSeats, type SeatLayerCartPlace } from './cartRows';

/**
 * What the cart draws: its cards, and the tickets that have just left them until
 * their place has closed (spec §3.10.2).
 *
 * Without it the cards under a removed one jump up in one frame, which on a
 * phone is under the finger that pressed the ×.
 */

/** One card: its tickets, and which of them have gone. */
export interface SeatLayerCartPlacedCard<T> {
  /** Stays while the tickets change, so that a row of two seats is the same card when one is left. */
  readonly key: string;
  /** What the card draws, the tickets that have gone among them. */
  readonly tickets: readonly T[];
  readonly gone: ReadonlySet<string>;
}

const none: ReadonlySet<string> = new Set();

export class SeatLayerCartPlaces<T extends SeatLayerCartPlace> {
  private drawn: readonly SeatLayerCartPlacedCard<T>[] = [];

  /** `idOf` tells one ticket from another, whatever the page has changed about it. */
  constructor(private readonly idOf: (ticket: T) => string) {}

  /** The cards to draw for a cart of `cards`. With `still` nothing is left behind by a ticket that has gone. */
  of(cards: readonly (readonly T[])[], still: boolean): readonly SeatLayerCartPlacedCard<T>[] {
    const before = still || cards.length === 0 ? [] : this.drawn;
    const taken = new Set<string>();
    const drawn = cards.map((tickets) => {
      const key = this.keyOf(tickets[0]!, taken);
      return this.card(key, tickets, before.find((card) => card.key === key));
    });
    let at = 0;
    for (const card of before) {
      const now = drawn.findIndex((one) => one.key === card.key);
      if (now >= 0) {
        at = now + 1;
        continue;
      }
      drawn.splice(at, 0, { ...card, gone: new Set(card.tickets.map(this.idOf)) });
      at += 1;
    }
    this.drawn = drawn;
    return drawn;
  }

  /** The place of a ticket has closed, or without one that of the whole card. */
  closed(key: string, ticket?: T): void {
    const id = ticket === undefined ? undefined : this.idOf(ticket);
    this.drawn = this.drawn.flatMap((card) => {
      if (card.key !== key) return [card];
      if (id === undefined) return [];
      return [{
        gone: new Set([...card.gone].filter((one) => one !== id)),
        key,
        tickets: card.tickets.filter((one) => this.idOf(one) !== id || !card.gone.has(id)),
      }];
    });
  }

  private keyOf(first: T, taken: Set<string>): string {
    const place = first.row && first.seat ? ['row', first.section, first.row] : ['ticket', this.idOf(first)];
    // Two cards of one row, one of them held.
    let key = JSON.stringify(place);
    for (let again = 2; taken.has(key); again += 1) key = JSON.stringify([...place, again]);
    taken.add(key);
    return key;
  }

  private card(
    key: string, tickets: readonly T[], before: SeatLayerCartPlacedCard<T> | undefined,
  ): SeatLayerCartPlacedCard<T> {
    const here = new Set(tickets.map(this.idOf));
    // One seat is a card of another shape, with no place for a second.
    const left = tickets.length < 2 ? [] : (before?.tickets ?? []).filter((ticket) => !here.has(this.idOf(ticket)));
    if (left.length === 0) return { gone: none, key, tickets };
    return {
      gone: new Set(left.map(this.idOf)),
      key,
      tickets: [...tickets, ...left].sort((a, b) => compareSeatLayerSeats(a.seat, b.seat)),
    };
  }
}
