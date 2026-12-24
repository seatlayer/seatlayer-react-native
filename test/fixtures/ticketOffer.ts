import { seatLayerPickerSnapshotSchema } from '../../src/picker/models';

/** The offer as a page writes it. */
export const earlyBird = {
  running: true, earlyBird: true, name: 'Early bird', kicker: 'Current ticket offer',
  line: '€60 · 12 available · 2d 5h left', detail: 'Seats at this price are limited.',
  detailLabel: 'How the Early bird offer works',
};

/** An offer on some ticket types only. */
export const typesOffer = {
  running: true, earlyBird: false, name: 'Members week', kicker: null, line: '2d 5h left', detail: null, detailLabel: null,
};

const tiers = (onOffer?: unknown) => [
  { id: 'adult', name: 'Adult', price: 60, ...(onOffer === undefined ? {} : { onOffer }) },
  { id: 'child', name: 'Child', price: 30 },
];

/** A page's snapshot of a venue with three prices, the first of them on offer. */
export function offerSnapshot(input: Readonly<{
  offer?: typeof earlyBird | typeof typesOffer | null;
  /** No ticket is left at the first price. */
  soldOut?: boolean;
  /** One ticket of the first price is chosen. */
  ticket?: boolean;
  revision?: number;
}> = {}): Record<string, unknown> {
  const { offer = null } = input;
  const onTypes = offer?.kicker === null;
  const on = (previousPrice: number | null) => offer === null
    ? undefined : { name: offer.name, earlyBird: offer.earlyBird, previousPrice };
  const category = (key: string, label: string, price: number, more: Record<string, unknown> = {}) =>
    ({ key, label, color: '#635BFF', price, priceMin: price, priceMax: price, available: 40, ...more });
  const seat = {
    id: 'a1', label: 'A-1', objectId: 'a1', objectType: 'seat', sectionLabel: 'Stalls', rowLabel: 'A', seatNumber: '1',
    categoryKey: 'standard', price: 60, currency: 'EUR', tierId: 'adult', tiers: tiers(),
  };
  return {
    schema: seatLayerPickerSnapshotSchema, sessionId: 'session', revision: input.revision ?? 1,
    event: { key: 'night', name: 'Night at the Grand', currency: 'EUR' }, branding: {}, map: {}, hold: {}, access: {},
    features: { tiers: true },
    catalog: {
      categories: [
        category('standard', 'Standard', 60, {
          tiers: tiers(on(75)), onOffer: on(onTypes ? null : 75), ...(input.soldOut ? { free: 0 } : {}),
        }),
        category('balcony', 'Balcony', 40),
        category('boxes', 'Boxes', 120),
      ],
    },
    selection: { seats: input.ticket ? [seat] : [], maxSelection: 4 },
    cart: {
      currency: 'EUR', quantity: input.ticket ? 1 : 0, total: input.ticket ? 60 : 0,
      items: input.ticket ? [{
        lineKey: 'a1:adult', label: 'A-1', seatId: 'a1', objectId: 'a1', objectType: 'seat', sectionLabel: 'Stalls', rowLabel: 'A',
        seatNumber: '1', categoryKey: 'standard', tierId: 'adult', unitPrice: 60, currency: 'EUR', quantity: 1,
      }] : [],
    },
    offer,
  };
}
