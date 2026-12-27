// The card for places without a seat number, in the whole ready-made picker:
// tickets of a standing area, and an area that is sold to one party.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import type { ReactNode } from 'react';
import { act, type ReactTestInstance } from 'react-test-renderer';

import { wholePickerCatalog, wholePickerTicket } from './fixtures/wholePicker';
import { again, event, host, open, page, press, settle, shows, stage, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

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

  it('names the most tickets of one order, not what is left of them', async () => {
    const seats = ['A-1', 'A-2'].map((label) => wholePickerTicket(label));
    await area();
    await shows({ selection: { maxSelection: 4, seats: [] }, cart: { items: seats, quantity: 2 } });
    await step('seatLayerPlacesMore');
    expect(card()).toMatchObject({ number: '2', detail: 'You can select up to 4 tickets for this order.' });
    await shows({ selection: { maxSelection: 3, seats: [] }, cart: { items: seats, quantity: 2 } });
    expect(card()).toMatchObject({ number: '1', detail: 'You can select up to 3 tickets for this order.' });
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

  it.each([
    ['is sold out', { available: 0 }, {}, 'Sold out'],
    ['has no place for a wheelchair, with that filter on', { wheelchairAvailable: 0 },
      { map: { buyerView: 'map', accessibilityFilter: ['wheelchair'] } }, 'Sold out'],
    ['finds the order full', {}, { selection: { maxSelection: 2, seats: [] }, cart: { items: [], quantity: 2 } },
      'You can select up to 2 tickets for this order.'],
    ['is sold to more than the order takes', { available: 8, bookingMode: 'whole', maxOccupancy: 8 },
      { selection: { maxSelection: 4, seats: [] } }, 'You can select up to 4 tickets for this order.'],
    ['is pressed while the app has the hold', {},
      { hold: { active: true, expiresAt: Date.UTC(2030, 0, 1), ownership: 'host' } }, 'Your seats are already held'],
  ])('says so where the area %s, and gives the press back', async (_why, more, page, message) => {
    for (const builders of [undefined, { generalAdmissionPrompt: ({ defaultChild }: { defaultChild: ReactNode }) => defaultChild }]) {
      await open('phone', { page: { ...page, catalog: { ...wholePickerCatalog, gaAreas: [{ ...lawn, ...more }] } } }, builders);
      await event('ga.click', { area: { id: 'lawn' } });
      expect(says('seatlayer-picker-toast')).toBe(message);
      await settle(400);
      expect(all('seatLayerAreaCard')).toHaveLength(0);
      expect(all('seatlayer-prompt-outside')).toHaveLength(0);
      expect(stage.controller.getGACandidate()).toBeUndefined();
      await again();
    }
  });

  it('goes with a word when its area sells out before the answer', async () => {
    await area();
    await shows({ catalog: { ...wholePickerCatalog, gaAreas: [{ ...lawn, available: 0 }] } });
    await settle(600);
    expect(all('seatLayerAreaCard')).toHaveLength(0);
    expect(says('seatlayer-picker-toast')).toBe('Sold out');
  });

  it('leaves the press to a part of the app that takes the place of the card', async () => {
    await open('phone', { page: { catalog: { ...wholePickerCatalog, gaAreas: [{ ...lawn, available: 0 }] } } },
      { generalAdmissionPrompt: () => null });
    await event('ga.click', { area: { id: 'lawn' } });
    await settle(400);
    expect(all('seatlayer-picker-toast')).toHaveLength(0);
    expect(stage.controller.getGACandidate()).toMatchObject({ areaId: 'lawn' });
  });

  it('is put away with its close button, and orders nothing', async () => {
    await area();
    await press('Cancel');
    await settle(600);
    expect(all('seatLayerAreaCard')).toHaveLength(0);
    expect(page().asked('picker.holdGA')).toBe(0);
  });
});
