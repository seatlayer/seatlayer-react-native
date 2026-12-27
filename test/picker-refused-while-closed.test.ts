// While sales are closed, a press on the map is given back in the whole
// ready-made picker, and a message says why. The cart and a hold stay.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { type ReactTestInstance } from 'react-test-renderer';

import type { SeatLayerPickerBuilders } from '../src/picker/builders';
import type { SeatLayerPickerOptions } from '../src/picker/options';
import { wholePicker, wholePickerCatalog, wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { event, host, open, page, press, settle, shows, stage, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

const all = (testID: string) => host((node) => node.props.testID === testID);
const words = (node: ReactTestInstance): string => node.children.map((child) => typeof child === 'string' ? child : words(child)).join('');
const message = () => all('seatlayer-picker-toast').map(words)[0];
const closedWords = 'Sales are closed for this event.';
const cards = () => ['seatLayerConfirmTitle', 'seatLayerAreaCard', 'seatlayer-prompt-outside'].flatMap(all).length;
const givenBack = () => page().told('picker.deselectObjects');

type Seat = Readonly<{ id: string; label: string }>;
const eventWhile = (salesClosed: boolean) => ({ key: 'ev', name: 'Event', currency: 'EUR', salesClosed });
const seat = (id: string, more: object = {}) => wholePickerSeat(id, { rowLabel: 'A', seatNumber: id.slice(1), ...more }) as Seat;
const table = seat('t6', {
  bookingMode: 'variable', capacity: 6, label: 'V6', maxOccupancy: 6, minOccupancy: 2, objectType: 'table', price: 25, quantity: 2,
});
const lawn = { id: 'lawn', label: 'lawn-1', displayLabel: 'Lawn', categoryKey: 'standard', price: 25, currency: 'EUR', available: 40 };
/** The page with `seats` chosen, those of `held` on the hold. */
const cart = (seats: readonly Seat[], held: readonly string[] = []) => ({
  selection: { seats: seats.map((one) => held.includes(one.id) ? { ...one, status: 'held' } : one) },
  cart: { items: seats.map((one) => ({ ...wholePickerTicket(one.id), label: one.label, held: held.includes(one.id) })), quantity: seats.length },
  hold: held.length === 0 ? {} : { active: true, expiresAt: Date.UTC(2030, 0, 1), ownership: 'picker' },
});

let chosen: readonly Seat[] = [];
let held: readonly string[] = [];
/** The buyer presses `one` on the map: the page selects it, and says so. */
async function pressOnMap(one: Seat): Promise<void> {
  chosen = [...chosen, one];
  await shows(cart(chosen, held));
}
async function start(
  { closed = true, layout = 'phone', options, builders, seats = [], on = [], more = {} }: Readonly<{
    closed?: boolean; layout?: Layout; options?: SeatLayerPickerOptions; builders?: SeatLayerPickerBuilders;
    seats?: readonly Seat[]; on?: readonly string[]; more?: object;
  }> = {},
): Promise<void> {
  chosen = seats;
  held = on;
  await open(layout, {
    options,
    page: { ...cart(seats, on), catalog: { ...wholePickerCatalog, gaAreas: [lawn] }, event: eventWhile(closed), ...more },
  }, builders);
  page().answers['picker.deselectObjects'] = ({ objects }) => {
    chosen = chosen.filter(({ label }) => !objects.includes(label));
    page().has(cart(chosen, held));
    return {};
  };
}

describe('a press while sales are closed', () => {
  it.each([
    ['on a phone', {}],
    ['on a wide screen', { layout: 'wide' }],
    ['in 3D', { more: { map: { buyerView: '3d' } } }],
    ['without the question', { options: { confirmSelection: false } }],
    ['without the seat card', { options: { chrome: { confirmCard: false } } }],
    ['with parts of the app', { builders: { confirmCard: () => null, generalAdmissionPrompt: () => null, tablePrompt: () => null } }],
  ] as const)('is given back with a word %s', async (_where, scene) => {
    await start(scene);
    for (const one of [seat('A1'), table]) {
      await pressOnMap(one);
      expect(message()).toBe(closedWords);
      expect(givenBack().pop()).toEqual({ objects: [one.label] });
      await settle(400);
      expect(cards()).toBe(0);
      await settle(10_000);
      expect(message()).toBeUndefined();
    }
    expect(page().asked('picker.deselectObjects')).toBe(2);
    await event('ga.click', { area: { id: 'lawn' } });
    expect(message()).toBe(closedWords);
    expect(cards()).toBe(0);
    expect(stage.controller.getGACandidate()).toBeUndefined();
  });

  it('says it for each press, also on the seat that was just given back', async () => {
    await start();
    for (let time = 1; time <= 2; time += 1) {
      await pressOnMap(seat('A1'));
      expect(message()).toBe(closedWords);
      expect(page().asked('picker.deselectObjects')).toBe(time);
      await settle(10_000);
    }
  });

  it('leaves a hold alone, which can still be paid', async () => {
    await start({ seats: [seat('A1'), seat('A2')], on: ['A1', 'A2'] });
    await pressOnMap(seat('B1'));
    await settle(400);
    expect(givenBack()).toEqual([{ objects: ['B1'] }]);
    expect(cards()).toBe(0);
    page().answers['picker.continue'] = () => ({ handoff: { holdId: 'h1', items: [], seats: ['A1', 'A2'] } });
    await press(host((node) => /checkout/i.test(String(node.props.accessibilityLabel)) && node.props.onPress)[0]!.props.accessibilityLabel);
    expect(page().asked('picker.continue')).toBe(1);
  });

  it('takes nothing out of the cart that was there before, and asks before one of it goes', async () => {
    await start({ closed: false });
    await pressOnMap(seat('A1'));
    await settle(400);
    await press('Add seat');
    await settle(1_000);
    await shows({ event: eventWhile(true) });
    await settle(400);
    expect(givenBack()).toEqual([]);
    await event('seat.retap', { seat: seat('A1') });
    await settle(400);
    await press('Remove seat');
    expect(page().asked('picker.removeCartLine') + page().asked('picker.deselectObjects')).toBe(1);
  });

  it('gives a seat back whose card still asks when sales close', async () => {
    await start({ closed: false, seats: [] });
    await pressOnMap(seat('A1'));
    await settle(400);
    expect(all('seatLayerConfirmTitle')).toHaveLength(1);
    await shows({ event: eventWhile(true) });
    await settle(1_000);
    expect(givenBack()).toEqual([{ objects: ['A1'] }]);
    expect(cards()).toBe(0);
  });

  it('keeps what the event opens with', async () => {
    await start({ seats: [seat('A1'), seat('A2')] });
    await settle(1_000);
    expect(givenBack()).toEqual([]);
    expect(cards()).toBe(0);
    expect(message()).toBeUndefined();
  });

  it('asks the page once, and lets the seat be where the page keeps it', async () => {
    await start();
    page().answers['picker.deselectObjects'] = () => Promise.reject({ code: 'network', message: 'no answer' });
    await pressOnMap(seat('A1'));
    await settle(1_000);
    await shows({ map: { buyerView: 'map' } });
    await settle(1_000);
    expect(page().asked('picker.deselectObjects')).toBe(1);
    expect(cards()).toBe(0);
  });

  it.each([
    ['ended', 'This event has ended.'],
    // Not "just closed": it may have closed long before this press.
    ['paused', 'Seats can’t be picked: online sales have closed'],
  ])('says why with the press: %s', async (salesState, words) => {
    await start({ more: { event: { ...eventWhile(true), salesState } } });
    await pressOnMap(seat('A1'));
    expect(givenBack()).toEqual([{ objects: ['A1'] }]);
    expect(message()).toBe(words);
  });

  it('takes a press while a waiting line speaks, whose sale has not opened yet', async () => {
    wholePicker.speaks = { capabilities: ['waiting-line-v1'], commands: ['picker.joinLine'] };
    await start({ more: { line: { button: { words: 'Opens at 10:00', enabled: false }, note: { heading: 'Not open yet', sentence: 'The sale opens at 10:00.' } } } });
    await pressOnMap(seat('A1'));
    expect(givenBack()).toEqual([]);
    expect(message()).toBeUndefined();
    expect(all('seatLayerConfirmTitle')).toHaveLength(1);
  });
});
