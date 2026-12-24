import { seatLayerPickerSnapshotSchema } from '../../src/picker/models';

/** A category as a page writes it, at 0 and without counted prices. */
export const pricedCategory = (key: string, label: string, more: Readonly<Record<string, unknown>> = {}) =>
  ({ key, label, color: '#635BFF', price: 0, available: 40, notForSale: false, tiers: [], ...more });

/** What a page says of a category's whole suites. */
export const wholeSuites = (more: Readonly<Record<string, unknown>>) =>
  ({ label: 'Whole suite', beside: false, priceMin: null, priceMax: null, priceText: null, ...more });

/** A spread, a free category, single seats and whole suites, suites buyers ask for, and one without a price. */
export const pricesHall: readonly unknown[] = [
  pricedCategory('stalls', 'Stalls', { color: '#D45C87', price: 30, priceMin: 30, priceMax: 40 }),
  pricedCategory('balcony', 'Balcony', { color: '#9A6FD2', priceMin: 0, priceMax: 0 }),
  pricedCategory('suites', 'Suites', {
    color: '#B98600', price: 600, priceMin: 600, priceMax: 600, wholeSuites: wholeSuites({ beside: true, priceMin: 9000, priceMax: 12000 }),
  }),
  pricedCategory('loge', 'Loges', { color: '#D97017', price: 600, wholeSuites: wholeSuites({ priceText: 'On request' }) }),
  pricedCategory('press', 'Terrace', { color: '#2F9E6E' }),
];

/** A page's snapshot with these categories on sale. */
export const pricesSnapshot = (categories: readonly unknown[]): Record<string, unknown> => ({
  schema: seatLayerPickerSnapshotSchema, sessionId: 'session', revision: 1,
  event: { key: 'night', name: 'Night at the Grand', currency: 'EUR' }, branding: {}, map: {}, hold: {}, access: {}, features: {},
  catalog: { categories }, selection: { seats: [] }, cart: { currency: 'EUR', quantity: 0, total: 0, items: [] },
});
