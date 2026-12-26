// An answer that a buyer has given to a card stands, whatever is pressed before
// the page has answered it: Back, the map beside the card, or another seat.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act, type ReactTestInstance } from 'react-test-renderer';

import type { SeatLayerPickerBuilders } from '../src/picker/builders';
import { wholePicker, wholePickerCatalog, wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { event, host, open, page, press, settle, shows, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

const all = (testID: string) => host((node) => node.props.testID === testID);
const words = (node: ReactTestInstance): string => node.children.map((child) => typeof child === 'string' ? child : words(child)).join('');
const says = (testID: string) => all(testID).map(words)[0];
const back = async () => {
  let handled = false;
  await act(async () => { handled = wholePicker.back.some((listener) => listener()); });
  await settle();
  return handled;
};
const outside = async () => {
  await settle(400);
  await act(async () => { all('seatlayer-prompt-outside')[0]?.props.onPress({ nativeEvent: { pageX: 20, pageY: 200 } }); });
  await settle();
};
const givenBack = () => page().told('picker.deselectObjects');

/** Holds the page's answer to `command` until the test lets it go. */
function waits(command: string) {
  let done!: (answer: object) => void;
  let fail!: (error: object) => void;
  page().answers[command] = () => new Promise((resolve, reject) => { done = resolve; fail = reject; });
  return {
    answers: async (answer: object = {}) => { await act(async () => { done(answer); }); await settle(2_000); },
    fails: async () => { await act(async () => { fail({ code: 'network', message: 'no answer' }); }); await settle(400); },
  };
}

let told: string[] = [];
async function start(layout: Layout = 'phone', builders?: SeatLayerPickerBuilders, more: object = {}): Promise<void> {
  told = [];
  await open(layout, { page: more as Record<string, unknown> }, builders, {
    callbacks: { onSeatSelected: ({ label }) => { told.push(label); } },
  });
}

const tiers = [{ id: 'adult', name: 'Adult', price: 70 }, { id: 'student', name: 'Student', price: 40 }];
const seat = (id: string, more: object = {}) => wholePickerSeat(id, { rowLabel: 'A', seatNumber: id.slice(1), ...more });
const party = wholePickerSeat('t6', {
  bookingMode: 'variable', capacity: 6, label: 'V6', maxOccupancy: 6, minOccupancy: 2, objectType: 'table', price: 25, quantity: 2, rowLabel: 'V6',
});
const table = {
  selection: { seats: [party] }, cart: { items: [{ ...wholePickerTicket('t6'), label: 'V6', objectType: 'table', quantity: 2, unitPrice: 25 }] },
};

describe('the answer to a seat card', () => {
  it.each(['phone', 'wide'] as const)('stands while its ticket type is set (%s)', async (layout) => {
    await start(layout);
    await shows({ selection: { seats: [seat('A1', { tiers })] } });
    await settle(400);
    const student = host((node) => node.props.accessibilityRole === 'radio' && words(node).includes('Student'))[0]!;
    await press(student.props.accessibilityLabel);
    const type = waits('picker.setSeatTier');
    await press('Add seat');
    expect(await back()).toBe(true);
    await outside();
    // Another seat waits for its turn.
    await shows({ selection: { seats: [seat('A1', { tiers }), seat('A2')] } });
    await settle(400);
    expect(says('seatLayerConfirmTitle')).toBe('Row A, seat 1');
    await type.answers();
    expect(givenBack()).toEqual([]);
    expect(told).toEqual(['A1']);
    expect(says('seatLayerConfirmTitle')).toBe('Row A, seat 2');
    expect(await back()).toBe(true);
    await settle(400);
    expect(givenBack()).toEqual([{ objects: ['A2'] }]);
  });

  it('stands from the press on, before the card has said where it is', async () => {
    let measured!: (...box: number[]) => void;
    wholePicker.node = { measureInWindow: (done: typeof measured) => { measured = done; } };
    try {
      await start();
      await shows({ selection: { seats: [seat('A1')] } });
      await settle(400);
      await press('Add seat');
      await outside();
      expect(await back()).toBe(true);
      expect(givenBack()).toEqual([]);
      await act(async () => { measured(10, 400, 370, 300); });
      await settle(2_000);
      expect(told).toEqual(['A1']);
    } finally {
      wholePicker.node = null;
    }
  });
});

describe('the answer to the card of a table', () => {
  it('stands until the page has its guests', async () => {
    await start();
    await shows(table);
    await settle(400);
    const guests = waits('picker.setTableQuantity');
    await press('Add table for 2');
    expect(await back()).toBe(true);
    await outside();
    await guests.answers();
    expect(givenBack()).toEqual([]);
    expect(told).toEqual(['V6']);
  });

  it('stands on the card of its own too, and Back goes on where it fails', async () => {
    await start('phone', { confirmCard: () => null });
    await shows(table);
    await settle(400);
    let guests = waits('picker.setTableQuantity');
    await press('Add table for 2');
    expect(await back()).toBe(true);
    expect(await back()).toBe(true);
    await guests.answers();
    expect(givenBack()).toEqual([]);
    expect(all('seatLayerTableCard')).toHaveLength(0);

    await shows({ selection: { seats: [] }, cart: { items: [] } });
    await shows(table);
    await settle(400);
    guests = waits('picker.setTableQuantity');
    await press('Add table for 2');
    await back();
    await guests.fails();
    expect(givenBack()).toEqual([{ objects: ['V6'] }]);
  });
});

describe('the card of a standing area', () => {
  const lawn = { id: 'lawn', label: 'lawn-1', displayLabel: 'Lawn', categoryKey: 'standard', price: 25, currency: 'EUR', available: 2 };
  const having = (available: number) => ({ catalog: { ...wholePickerCatalog, gaAreas: [{ ...lawn, available }] } });

  it('stays while its tickets are being held, also when they were the last ones', async () => {
    await start('phone', undefined, having(2));
    await event('ga.click', { area: { id: 'lawn' } });
    await settle(400);
    await act(async () => { all('seatLayerPlacesMore')[0]!.props.onPress(); });
    const hold = waits('picker.holdGA');
    await press('Add 2 tickets · €50');
    await shows({ ...having(0), hold: { active: true, ownership: 'picker' } });
    await settle(400);
    expect(all('seatLayerAreaCard')).toHaveLength(1);
    expect([says('seatLayerPlacesCount'), says('seatLayerConfirmTitle')]).toEqual(['2', 'Lawn']);
    await hold.answers();
    expect(all('seatLayerAreaCard')).toHaveLength(0);
  });

  it('stays while the picker takes a ticket out of the cart', async () => {
    await start('wide', undefined, { ...having(9), cart: { items: [wholePickerTicket('A-1')] } });
    await event('ga.click', { area: { id: 'lawn' } });
    await settle(400);
    const removal = waits('picker.removeCartLine');
    const cross = host((node) => String(node.props.accessibilityLabel).startsWith('Remove ') && Boolean(node.props.onPress))[0]!;
    await act(async () => { cross.props.onPress(); });
    await settle(400);
    expect(all('seatLayerAreaCard')).toHaveLength(1);
    await removal.answers({});
    expect(all('seatLayerAreaCard')).toHaveLength(1);
  });
});
