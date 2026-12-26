import { describe, expect, it } from 'vitest';

import { compareSeatLayerSeats, seatLayerCartCards, seatLayerCartPriceSets } from '../src/picker/cartRows';

const ticket = (section: string, row: string, seat: string, more = {}) => ({ held: false, row, seat, section, ...more });
const said = (cards: ReturnType<typeof seatLayerCartCards>) => cards.map((card) => card.map(({ seat }) => seat));

describe('the cards of the cart', () => {
  it('puts the seats of one row on one card, in the order of their numbers', () => {
    const cards = seatLayerCartCards([
      ticket('215', 'Row 28', '10'), ticket('215', 'Row 30', '1'), ticket('215', 'Row 28', '5'), ticket('215', 'Row 28', '6'),
    ]);
    // The row stands where its first seat was chosen.
    expect(said(cards)).toEqual([['5', '6', '10'], ['1']]);
  });

  it('keeps another section, another state and what has no row on cards of their own', () => {
    expect(said(seatLayerCartCards([
      ticket('215', 'Row 28', '5'), ticket('216', 'Row 28', '6'), ticket('215', 'Row 28', '7', { held: true }),
      ticket('Table T2', '', ''), ticket('Table T2', '', ''),
    ]))).toEqual([['5'], ['6'], ['7'], [''], ['']]);
  });

  it('counts 6 before 10, and 10 before 10A', () => {
    expect(['10A', '10', '6', 'B11', 'B2', 'A3'].sort(compareSeatLayerSeats)).toEqual(['6', '10', '10A', 'A3', 'B2', 'B11']);
  });

  it('puts the seats that cost the same together, where the first of them stands', () => {
    const seats = [['5', '80'], ['6', '60'], ['10', '80']] as const;
    expect(seatLayerCartPriceSets(seats, ([, price]) => price).map((set) => set.map(([seat]) => seat)))
      .toEqual([['5', '10'], ['6']]);
  });
});
