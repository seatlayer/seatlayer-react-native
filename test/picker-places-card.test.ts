// The card for places without a seat number, in the whole ready-made picker:
// tickets of a standing area, an area that is sold to one party, and a table.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act, type ReactTestInstance } from 'react-test-renderer';

import { wholePickerCatalog, wholePickerSeat } from './fixtures/wholePicker';
import { event, host, open, page, press, settle, shows, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

const all = (testID: string) => host((node) => node.props.testID === testID);
const words = (node: ReactTestInstance): string => node.children.map((child) => typeof child === 'string' ? child : words(child)).join('');
const says = (testID: string) => all(testID).map(words)[0];
/** Kind, name, price, the question's own line, the number and the answer of the card. */
const card = () => ({
  title: says('seatLayerConfirmTitle'), price: says('seatLayerConfirmPrice'),
  number: says('seatLayerPlacesCount'), detail: says('seatLayerPlacesDetail'), answer: says('seatLayerPlacesPrimary'),
});
/** One more, or one fewer; the search for the best seats has keys of the same name. */
const step = async (testID: 'seatLayerPlacesMore' | 'seatLayerPlacesFewer') => {
  await act(async () => { all(testID)[0]!.props.onPress(); });
  await settle();
};
const lawn = { id: 'lawn', label: 'lawn-1', displayLabel: 'Lawn', displayType: 'Standing', categoryKey: 'standard', price: 25, currency: 'EUR', available: 40 };

/** The picker after a press on the area `more` describes. */
async function area(more: object = {}, layout: Layout = 'phone'): Promise<void> {
  await open(layout, { page: { catalog: { ...wholePickerCatalog, gaAreas: [{ ...lawn, ...more }] } } });
  await event('ga.click', { area: { id: 'lawn' } });
  await settle(400);
}

/** The picker after a press on a table of two to six guests. */
async function table(more: object = {}, state: object = {}): Promise<void> {
  await open('phone');
  await shows({
    selection: { seats: [wholePickerSeat('t6', {
      bookingMode: 'variable', label: 'V6', maxOccupancy: 6, minOccupancy: 2, objectType: 'table', price: 25, quantity: 2, ...more,
    })] },
    ...state,
  });
  await settle(400);
}

describe('the card of a standing area', () => {
  it.each(['phone', 'wide'] as const)('counts the tickets and says what they cost together (%s)', async (layout) => {
    await area({}, layout);
    expect(all('seatLayerAreaCard')).toHaveLength(1);
    expect(card()).toEqual({ title: 'Lawn', price: '€25', number: '1', detail: '40 left', answer: 'Add 1 ticket · €25' });
    await step('seatLayerPlacesMore');
    await step('seatLayerPlacesMore');
    expect(card()).toMatchObject({ number: '3', answer: 'Add 3 tickets · €75' });
    await step('seatLayerPlacesFewer');
    await press('Add 2 tickets · €50');
    expect(page().told('picker.holdGA')).toEqual([{ areaId: 'lawn', qty: 2 }]);
    await settle(600);
    expect(all('seatLayerAreaCard')).toHaveLength(0);
  });

  it('says why it stops at the most tickets of one order', async () => {
    await area();
    await shows({ selection: { maxSelection: 2, seats: [] } });
    await step('seatLayerPlacesMore');
    expect(card()).toMatchObject({ number: '2', detail: 'You can select up to 2 tickets for this order.' });
  });

  it('takes the price of the ticket type that is chosen', async () => {
    await area({ tiers: [{ id: 'adult', name: 'Adult', price: 25 }, { id: 'student', name: 'Student', price: 18 }] });
    await step('seatLayerPlacesMore');
    expect(card().answer).toBe('Add 2 tickets · €50');
    const student = host((node) => node.props.accessibilityRole === 'radio' && words(node).includes('Student'))[0]!;
    await press(student.props.accessibilityLabel);
    expect(card()).toMatchObject({ number: '2', price: '€18', answer: 'Add 2 tickets · €36' });
    await press('Add 2 tickets · €36');
    expect(page().told('picker.holdGA')).toEqual([{ areaId: 'lawn', qty: 2, tierId: 'student' }]);
  });

  it('speaks of guests where one party books the whole area', async () => {
    await area({ available: 8, bookingMode: 'whole', maxOccupancy: 8, minOccupancy: 8 });
    expect(card()).toMatchObject({ price: '€25 per guest', number: '8', answer: 'Book the whole area · €200' });
  });

  it('lets a party say how many come', async () => {
    await area({ available: 8, bookingMode: 'variable', maxOccupancy: 8, minOccupancy: 2 });
    await step('seatLayerPlacesMore');
    expect(card()).toMatchObject({ price: '€25 per guest', number: '3', detail: 'Choose between 2 and 8 guests.', answer: 'Book · €75' });
  });

  it('is put away with its close button, and orders nothing', async () => {
    await area();
    await press('Cancel');
    await settle(600);
    expect(all('seatLayerAreaCard')).toHaveLength(0);
    expect(page().asked('picker.holdGA')).toBe(0);
  });
});

describe('the card of a table', () => {
  it('asks how many guests come and says what they cost together', async () => {
    await table();
    expect(all('seatLayerTableCard')).toHaveLength(1);
    expect(card()).toEqual({
      title: 'Table V6', price: '€25 per guest', number: '2', detail: 'Choose between 2 and 6 guests.', answer: 'Select table · €50',
    });
    expect(all('seatLayerPlacesRemove')).toHaveLength(0);
    await step('seatLayerPlacesMore');
    await press('Select table · €75');
    expect(page().told('picker.setTableQuantity')).toEqual([expect.objectContaining({ quantity: 3 })]);
  });

  it('gives the table back when it is closed', async () => {
    await table();
    await press('Cancel');
    await settle(600);
    expect(all('seatLayerTableCard')).toHaveLength(0);
    expect(page().asked('picker.setTableQuantity')).toBe(0);
    expect(page().asked('picker.deselectObjects')).toBe(1);
  });
});
