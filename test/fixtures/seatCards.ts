import type { SeatLayerSeatCardOptions } from '../../src/picker/seatCardOptions';
import type { SeatLayerPickerCategory } from '../../src/picker/models';
import type { SeatLayerSeatsTogether } from '../../src/picker/seatsTogether';
import type { SelectedSeat } from '../../src/types';

/** The seat cards of the pictures: one hall, and what the page says about a few of its seats. */
export interface SeatCardFixture {
  readonly seats: readonly Readonly<SelectedSeat>[];
  readonly together?: SeatLayerSeatsTogether;
  /** The page can draw the view from the seat. */
  readonly still?: boolean;
  readonly immersive?: boolean;
  /** The card asks whether to give the seat back. */
  readonly remove?: boolean;
  readonly seatCard?: SeatLayerSeatCardOptions;
}

export const seatCardCategory = Object.freeze({
  key: 'standard', label: 'Standard', color: '#5B4FF5', priceMin: 25, priceMax: 60, available: 40, notForSale: false, tiers: Object.freeze([]),
}) as unknown as SeatLayerPickerCategory;

const hallSeat = (number: number, more: Partial<SelectedSeat> = {}): Readonly<SelectedSeat> => Object.freeze({
  id: `d-${number}`, objectId: `d-${number}`, objectType: 'seat', label: `Stalls-D-${number}`, displayLabel: `Stalls · Row D · Seat ${number}`,
  categoryKey: 'standard', price: 60, currency: 'EUR', quantity: 1, sectionLabel: 'Stalls', rowLabel: 'Stalls D', seatNumber: String(number),
  // Where the seat stands on a phone's map, above its card, with its neighbours beside it.
  screenPoint: Object.freeze({ x: 200 + (number - 3) * 30, y: 150 }),
  ...more,
} as SelectedSeat);

const together = (count: number): SeatLayerSeatsTogether => Object.freeze({
  most: 6, seatId: 'd-3', seatIds: Object.freeze(Array.from({ length: count }, (_, index) => `d-${index + 3}`)),
});

export const seatCardFixtures = Object.freeze({
  /** The view, the names, the count and the answer. */
  'seat-card': { seats: [hallSeat(3)], still: true, together: together(1) },
  'seats-together': { seats: [hallSeat(3), hallSeat(4), hallSeat(5)], still: true, together: together(3) },
  /** Everything a card can say, on a page that draws no view. */
  'seat-card-full': {
    seatCard: { text: () => ['Free drink with this seat', 'Show your ticket at the bar.'] },
    seats: [hallSeat(3, {
      aisle: true, entrance: 'Gate B, stairs 2', tierId: 'adult',
      commercial: { restrictedView: true, note: 'A pillar stands on the left.' },
      tiers: [
        { id: 'adult', name: 'Adult', price: 60, currency: 'EUR' },
        { id: 'child', name: 'Child', price: 30, currency: 'EUR', restriction: 'child', buyerMessage: 'Up to 14 years' },
      ],
    } as Partial<SelectedSeat>)],
    together: together(1),
  },
  /** Inside the 3D venue, before the buyer has flown to the seat. */
  'seat-card-3d': {
    immersive: true, seats: [hallSeat(3, { commercial: { restrictedView: true } } as Partial<SelectedSeat>)], still: true, together: together(1),
  },
  'remove-card': { remove: true, seats: [hallSeat(3, { aisle: true })], still: true },
} satisfies Record<string, SeatCardFixture>);

export type SeatCardScenario = keyof typeof seatCardFixtures;

export function seatCardFixture(scenario: string): SeatCardFixture | undefined {
  return (seatCardFixtures as Record<string, SeatCardFixture>)[scenario];
}
