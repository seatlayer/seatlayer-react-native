// The seat card about a table that is sold as one, in the whole ready-made
// picker: how many guests come, what they cost together, and what the cart does
// with them afterwards.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act, type ReactTestInstance } from 'react-test-renderer';

import { wholePicker, wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { event, host, open, page, press, settle, shows, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

const all = (testID: string) => host((node) => node.props.testID === testID);
const words = (node: ReactTestInstance): string => node.children.map((child) => typeof child === 'string' ? child : words(child)).join('');
const says = (testID: string) => all(testID).map(words)[0];
const tap = async (testID: string) => { await act(async () => { all(testID)[0]!.props.onPress(); }); await settle(400); };
const card = () => ({
  title: says('seatLayerConfirmTitle'), price: says('seatLayerConfirmPrice'),
  guests: says('seatLayerPlacesCount'), detail: says('seatLayerPlacesDetail'), answer: says('seatLayerConfirmPrimary'),
});

/** Whether the buttons for one guest fewer and one more do nothing. */
const rests = () => ['seatLayerPlacesFewer', 'seatLayerPlacesMore'].map((testID) => all(testID)[0]?.props.disabled);

/** A table of six chairs for two to six guests. */
const party = (more: object = {}) => wholePickerSeat('t6', {
  bookingMode: 'variable', capacity: 6, label: 'V6', maxOccupancy: 6, minOccupancy: 2, objectType: 'table',
  price: 25, quantity: 2, rowLabel: 'V6', sectionLabel: 'Garden', ...more,
});
const inCart = (quantity: number, more: object = {}) => ({
  selection: { seats: [party({ quantity, ...more })] },
  cart: { items: [{ ...wholePickerTicket('t6'), label: 'V6', objectType: 'table', quantity, unitPrice: 25 }] },
});

let told: string[] = [];
async function start(layout: Layout = 'phone'): Promise<void> {
  told = [];
  await open(layout, {}, undefined, {
    callbacks: { onSeatRemoved: (label) => { told.push(`removed ${label}`); }, onSeatSelected: (seat) => { told.push(`selected ${seat.label} for ${seat.quantity}`); } },
  });
}

/** The picker with the table in the cart for `quantity`. */
async function bought(quantity: number, layout: Layout = 'phone'): Promise<void> {
  await start(layout);
  await shows(inCart(2));
  await settle(400);
  page().answers['picker.setTableQuantity'] = () => { page().has(inCart(quantity)); return {}; };
  for (let guests = 2; guests < quantity; guests += 1) await tap('seatLayerPlacesMore');
  await press(`Add table for ${quantity}`);
  await settle(2_000);
  told.length = 0;
}

describe('a table that asks how many come', () => {
  it.each(['phone', 'wide'] as const)('counts them on the seat card and says what they cost together (%s)', async (layout) => {
    await start(layout);
    await shows(inCart(2));
    await settle(400);
    expect(card()).toEqual({ title: 'Table V6', price: '€50', guests: '2', detail: '2 to 6 at this table', answer: 'Add table for 2' });
    expect(all('seatLayerTableCard')).toHaveLength(0);
    page().answers['picker.setTableQuantity'] = () => { page().has(inCart(3)); return {}; };
    await tap('seatLayerPlacesMore');
    expect(card()).toMatchObject({ price: '€75', guests: '3', answer: 'Add table for 3' });
    expect(page().asked('picker.setTableQuantity')).toBe(0);
    await press('Add table for 3');
    await settle(2_000);
    expect(page().told('picker.setTableQuantity')).toEqual([expect.objectContaining({ quantity: 3 })]);
    expect(told).toEqual(['selected V6 for 3']);
    expect(all('seatLayerConfirmPrimary')).toHaveLength(0);
  });

  it('says why it stops at the most tickets of one order', async () => {
    await start();
    await shows({ ...inCart(2), selection: { maxSelection: 3, seats: [party()] } });
    await settle(400);
    await tap('seatLayerPlacesMore');
    expect(card()).toMatchObject({ guests: '3', detail: 'You can select up to 3 tickets for this order.' });
  });

  it('keeps its guests on the card where the order has room for no more', async () => {
    await start();
    await shows({ ...inCart(2), selection: { maxSelection: 2, seats: [party()] } });
    await settle(400);
    expect(card()).toMatchObject({ guests: '2', detail: 'You can select up to 2 tickets for this order.', answer: 'Add table for 2' });
    expect(rests()).toEqual([true, true]);
    expect(all('seatLayerConfirmWholeTable')).toHaveLength(0);
  });

  it('goes back when the card is closed', async () => {
    await start();
    await shows(inCart(2));
    await settle(400);
    await press('Cancel');
    await settle(600);
    expect(all('seatLayerConfirmPrimary')).toHaveLength(0);
    expect([page().asked('picker.setTableQuantity'), page().asked('picker.deselectObjects')]).toEqual([0, 1]);
  });
});

describe('a table in the cart', () => {
  it('has other guests after a second press on it', async () => {
    await bought(3);
    await event('seat.retap', { seat: party({ quantity: 3 }) });
    await settle(400);
    expect(card()).toMatchObject({ price: '€75', guests: '3', answer: 'Keep 3 guests' });
    page().answers['picker.setTableQuantity'] = () => { page().has(inCart(4)); return {}; };
    await tap('seatLayerPlacesMore');
    await press('Change to 4 guests');
    await settle(2_000);
    expect(page().told('picker.setTableQuantity').map(({ quantity }) => quantity)).toEqual([3, 4]);
    expect(all('seatLayerConfirmPrimary')).toHaveLength(0);
    // It neither came nor went.
    expect(told).toEqual([]);
  });

  it('can be kept or given back where the order has room for no more', async () => {
    await bought(2);
    await shows({ ...inCart(2), selection: { maxSelection: 2, seats: [party()] } });
    await tap('seatlayer-cart-handle');
    await tap('seatlayer-cart-card-change');
    expect(card()).toMatchObject({ guests: '2', detail: 'You can select up to 2 tickets for this order.', answer: 'Keep 2 guests' });
    expect(rests()).toEqual([true, true]);
    expect(says('seatLayerConfirmRemoveTable')).toBe('Remove table');
    await press('Keep 2 guests');
    await settle(2_000);
    expect(all('seatLayerConfirmPrimary')).toHaveLength(0);
    expect(page().asked('picker.removeCartLine')).toBe(0);
  });

  it('goes with the second answer', async () => {
    await bought(3);
    await event('seat.retap', { seat: party({ quantity: 3 }) });
    await settle(400);
    page().answers['picker.removeCartLine'] = () => { page().has({ selection: { seats: [] }, cart: { items: [] } }); return {}; };
    await tap('seatLayerConfirmRemoveTable');
    await settle(2_000);
    expect(page().told('picker.removeCartLine')).toEqual([expect.objectContaining({ label: 'V6' })]);
    expect(told).toEqual(['removed V6']);
  });

  it.each(['phone', 'wide'] as const)('is changed from its line in the cart (%s)', async (layout) => {
    await bought(3, layout);
    if (layout === 'phone') {
      // Under the count and the total it is a table too, not "V6" alone.
      expect(says('seatlayer-cart-seats-line')).toBe('Table V6');
      await tap('seatlayer-cart-handle');
    }
    expect(says('seatlayer-cart-card-change')).toBe('Change');
    await tap('seatlayer-cart-card-change');
    expect(card()).toMatchObject({ guests: '3', answer: 'Keep 3 guests' });
    await press('Keep 3 guests');
    await settle(2_000);
    expect(all('seatLayerConfirmPrimary')).toHaveLength(0);
  });
});

describe('the map behind the card of a table', () => {
  const focus = 'picker.setSelectionFocus';
  const lit = () => page().told(focus).map(({ count, seatId }) => [seatId, count]);
  const speaks = () => {
    wholePicker.speaks = { capabilities: ['seats-together-v1', 'table-card-v1'], commands: [focus, 'picker.frameSeat', 'picker.setBlockedRegions'] };
  };

  it('is told how many guests come, from the first number to the last', async () => {
    speaks();
    await bought(4);
    expect(lit()).toEqual([['t6', 2], ['t6', 3], ['t6', 4], [null, undefined]]);
    await event('seat.retap', { seat: party({ quantity: 4 }) });
    await settle(400);
    await tap('seatLayerPlacesFewer');
    expect(lit().slice(4)).toEqual([['t6', 4], ['t6', 3]]);
    await press('Cancel');
    await settle(600);
    expect(lit().slice(6)).toEqual([[null, undefined]]);
  });

  it('keeps its table free on a wide screen, after a second press as well', async () => {
    speaks();
    const drawn = { screenPoint: { x: 300, y: 380 }, screenSize: { w: 214, h: 214 } };
    await start('wide');
    await shows(inCart(2, drawn));
    await settle(400);
    const beside = () => all('seatLayerBesideSeat')[0]!;
    const place = () => Object.assign({}, ...[(beside().children[0] as ReactTestInstance).props.style].flat(3)) as { left: number };
    const lay = async () => {
      await act(async () => { beside().props.onLayout({ nativeEvent: { layout: { width: 820, height: 760 } } }); });
      await act(async () => { (beside().children[0] as ReactTestInstance).props.onLayout({ nativeEvent: { layout: { width: 372, height: 420 } } }); });
    };
    await lay();
    expect(place().left).toBeGreaterThan(300 + 214 / 2);
    page().answers['picker.setTableQuantity'] = () => ({});
    await press('Add table for 2');
    await settle(2_000);
    expect(all('seatLayerBesideSeat')).toHaveLength(0);
    // The press itself says nothing of the place.
    await event('seat.retap', { seat: party() });
    await settle(400);
    await lay();
    expect(place().left).toBeGreaterThan(300 + 214 / 2);
  });
});

describe('a table that is sold whole', () => {
  it('says that nobody else sits there, and counts nothing', async () => {
    await start();
    const whole = { bookingMode: 'whole', maxOccupancy: undefined, minOccupancy: undefined, quantity: undefined };
    await shows({ selection: { seats: [party(whole)] } });
    await settle(400);
    expect(card()).toEqual({ title: 'Table V6', price: '€150', guests: undefined, detail: undefined, answer: 'Add table' });
    expect(says('seatLayerConfirmWholeTable')).toBe('The whole table6 guests. Nobody else sits here.');
    await press('Add table');
    await settle(2_000);
    await event('seat.retap', { seat: party(whole) });
    await settle(400);
    expect(card()).toMatchObject({ answer: 'Remove table' });
    expect(all('seatLayerConfirmRemoveTable')).toHaveLength(0);
  });
});

describe('a seat card of the app’s own', () => {
  it('is not asked about a table: that keeps a card with the guests', async () => {
    await open('phone', {}, { confirmCard: () => null });
    await shows(inCart(2));
    await settle(400);
    expect(all('seatLayerTableCard')).toHaveLength(1);
    expect([says('seatLayerPlacesDetail'), says('seatLayerPlacesPrimary')]).toEqual(['2 to 6 at this table', 'Add table for 2']);
    page().answers['picker.setTableQuantity'] = () => { page().has(inCart(3)); return {}; };
    await tap('seatLayerPlacesMore');
    await press('Add table for 3');
    await settle(2_000);
    expect(page().told('picker.setTableQuantity')).toEqual([expect.objectContaining({ quantity: 3 })]);
    await tap('seatlayer-cart-handle');
    expect(all('seatlayer-cart-card-change')).toHaveLength(0);
  });

  it('says there as well what the order has room for', async () => {
    await open('phone', {}, { confirmCard: () => null });
    await shows({ ...inCart(2), selection: { maxSelection: 2, seats: [party()] } });
    await settle(400);
    expect([says('seatLayerPlacesCount'), says('seatLayerPlacesDetail')]).toEqual(['2', 'You can select up to 2 tickets for this order.']);
    expect(rests()).toEqual([true, true]);
  });
});
