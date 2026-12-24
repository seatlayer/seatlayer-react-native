import { describe, expect, it } from 'vitest';

import { resolveSeatLayerTicketLine } from '../src/picker/cartLines';
import { projectSeatLayerCartLines } from '../src/picker/cartSheetUi';
import { decodeSeatLayerPickerSnapshot } from '../src/picker/decode';
import {
  decodeSeatLayerPriceOffer, decodeSeatLayerTicketOffer, seatLayerPriceOfferOf,
} from '../src/picker/offer';
import { earlyBird, offerSnapshot, typesOffer } from './fixtures/ticketOffer';

const read = (input: Parameters<typeof offerSnapshot>[0]) => decodeSeatLayerPickerSnapshot(offerSnapshot(input))!;

describe('a ticket offer, as the page says it', () => {
  it('is read with its words, its mark and its prices', () => {
    const snapshot = read({ offer: earlyBird });
    expect(snapshot.offer).toEqual(earlyBird);
    expect(Object.isFrozen(snapshot.offer)).toBe(true);
    const set = { name: 'Early bird', earlyBird: true, previousPrice: 75 };
    const [standard, balcony] = snapshot.categories;
    expect(standard!.onOffer).toEqual(set);
    expect(standard!.tiers.map((tier) => tier.onOffer)).toEqual([set, undefined]);
    expect(balcony).not.toHaveProperty('onOffer');
    expect(standard!.tiers[1]).not.toHaveProperty('onOffer');
  });

  it('is nothing on an event without one, and where it makes no sense', () => {
    expect(read({})).not.toHaveProperty('offer');
    for (const value of [undefined, null, 'soon', 4, [], {}, { line: 'x' }, { name: '  ' }, { name: 5 }]) {
      expect(decodeSeatLayerTicketOffer(value)).toBeNull();
    }
    for (const value of [undefined, null, 'Early bird', 4, true]) expect(decodeSeatLayerPriceOffer(value)).toBeUndefined();
    expect(decodeSeatLayerTicketOffer({ name: ' Spring ', running: 'yes', earlyBird: 'yes', line: 4, detail: ' ' })).toEqual({
      name: 'Spring', running: true, earlyBird: false, kicker: null, line: '', detail: null, detailLabel: null,
    });
    expect(decodeSeatLayerTicketOffer({ name: 'Spring', running: false })!.running).toBe(false);
    expect(decodeSeatLayerPriceOffer({ previousPrice: 'much' })).toEqual({ name: null, earlyBird: false, previousPrice: null });
  });

  it('is found for a price by its category and its ticket type', () => {
    const snapshot = read({ offer: typesOffer });
    expect(seatLayerPriceOfferOf(snapshot, 'standard')).toEqual({ name: 'Members week', earlyBird: false, previousPrice: null });
    expect(seatLayerPriceOfferOf(snapshot, 'standard', 'adult')?.previousPrice).toBe(75);
    // The type is known and has no offer, whatever its category says.
    expect(seatLayerPriceOfferOf(snapshot, 'standard', 'child')).toBeNull();
    expect(seatLayerPriceOfferOf(snapshot, 'standard', 'gone')?.name).toBe('Members week');
    expect(seatLayerPriceOfferOf(snapshot, 'balcony')).toBeNull();
    expect(seatLayerPriceOfferOf(snapshot, 'nowhere', 'adult')).toBeNull();
    expect(seatLayerPriceOfferOf(snapshot, undefined)).toBeNull();
    expect(seatLayerPriceOfferOf(undefined, 'standard')).toBeNull();
  });

  it('is on the ticket line it sets the price of', () => {
    const snapshot = read({ offer: earlyBird, ticket: true });
    expect(projectSeatLayerCartLines(snapshot, snapshot.cartLines).map((line) => line.offer?.name)).toEqual(['Early bird']);
    const plain = read({ ticket: true });
    expect(projectSeatLayerCartLines(plain, plain.cartLines).map((line) => line.offer)).toEqual([null]);
    expect(resolveSeatLayerTicketLine({ label: 'A-1' }).offer).toBeNull();
  });
});
