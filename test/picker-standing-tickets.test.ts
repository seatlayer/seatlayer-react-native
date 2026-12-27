// Standing tickets of one area in the cart: the same ones are one line with
// their number, and leave together.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import type { ReactTestInstance } from 'react-test-renderer';

import { seatLayerStandingLike, seatLayerStandingTogether, type SeatLayerStandingTicket } from '../src/picker/standingTickets';
import { wholePicker, wholePickerCatalog, wholePickerTicket } from './fixtures/wholePicker';
import { host, open, page, press, settle, stage, useWholePickerStage } from './fixtures/wholePickerStage';

useWholePickerStage();

const removal = 'picker.removeCartLine';
/** Place `number` of the lawn, as the page writes it. */
const place = (number: number, more: object = {}) => ({
  ...wholePickerTicket(`__sl_ga__lawn__${number}`), displayLabel: 'Lawn', objectId: 'lawn', objectType: 'ga', seatId: undefined, unitPrice: 25, ...more,
});
const words = (node: ReactTestInstance): string => node.children.map((child) => typeof child === 'string' ? child : words(child)).join('');
/** What the list says is taken off with each of its remove keys. */
const removals = () => host((node) => String(node.props.accessibilityLabel).startsWith('Remove ') && Boolean(node.props.onPress))
  .map((node) => node.props.accessibilityLabel as string);

async function cart(items: object[], capabilities: string[] = [], props?: Parameters<typeof open>[3]): Promise<void> {
  wholePicker.speaks = { capabilities, commands: [] };
  await open('phone', { page: { cart: { items }, catalog: wholePickerCatalog } }, undefined, props);
  page().answers[removal] = ({ label, labels }) => {
    const gone = new Set<unknown>(labels ?? [label]);
    page().has({ cart: { items: (stage.controller.getSnapshot()?.cartLines ?? []).filter((line) => !gone.has(line.label)) } });
    return {};
  };
  await press('Open ticket panel');
  await settle(400);
}

describe('standing tickets in the cart', () => {
  it('are one line with their number for each kind and price', async () => {
    await cart([place(1), place(2), place(3, { tierId: 'student', tierName: 'Student', unitPrice: 18 }), place(4), wholePickerTicket('A-1')]);
    expect(removals()).toEqual(['Remove 3 tickets Lawn', 'Remove 1 ticket Lawn', expect.stringContaining('A-1')]);
  });

  it('leave with one command where the page takes several lines at once', async () => {
    await cart([place(1), place(2), wholePickerTicket('A-1')], ['cart-lines-remove-v1']);
    await press('Remove 2 tickets Lawn');
    await settle(600);
    expect(page().told(removal)).toEqual([{ labels: ['__sl_ga__lawn__1', '__sl_ga__lawn__2'] }]);
    expect(stage.controller.getSnapshot()?.cartLines.map((line) => line.label)).toEqual(['A-1']);
  });

  it('leave one after the other where it does not', async () => {
    await cart([place(1), place(2), wholePickerTicket('A-1')]);
    await press('Remove 2 tickets Lawn');
    await settle(600);
    expect(page().told(removal)).toEqual([{ label: '__sl_ga__lawn__1' }, { label: '__sl_ga__lawn__2' }]);
    expect(stage.controller.getSnapshot()?.cartLines).toHaveLength(1);
  });
});

describe('standing tickets of which one stays', () => {
  it('tells the app of the ones that have left the cart', async () => {
    const told: string[] = [];
    await cart([place(1), place(2), place(3)], [], { callbacks: { onSeatRemoved: (label) => { told.push(label); } } });
    const answer = page().answers[removal]!;
    page().answers[removal] = (asked) => {
      if (asked.label === '__sl_ga__lawn__2') throw { code: 'network', message: 'no answer' };
      return answer(asked);
    };
    await press('Remove 3 tickets Lawn');
    await settle(600);
    expect(stage.controller.getSnapshot()?.cartLines).toHaveLength(2);
    expect(told).toEqual(['__sl_ga__lawn__1']);
  });
});

describe('what makes standing tickets the same', () => {
  const ticket = (number: number, more: object = {}): SeatLayerStandingTicket => ({
    label: `__sl_ga__lawn__${number}`, objectType: 'ga', quantity: 1, categoryKey: 'standard', currency: 'EUR', unitPrice: 25, ...more,
  });

  it('is the area, the category, the ticket type and the price', () => {
    const [first, second] = [ticket(1), ticket(2)];
    const others = [
      ticket(3, { label: '__sl_ga__terrace__1' }), ticket(4, { categoryKey: 'front' }), ticket(5, { tierId: 'student' }), ticket(6, { unitPrice: 20 }),
    ];
    expect(seatLayerStandingTogether([first, ...others, second]).map((item) => item.quantity)).toEqual([2, 1, 1, 1, 1]);
    expect(seatLayerStandingLike(first, [first, ...others, second])).toEqual([first, second]);
  });

  it('leaves seats and tables alone', () => {
    const seats = [ticket(1, { label: 'A-1', objectType: 'seat' }), ticket(1, { label: 'A-1', objectType: 'seat' })];
    expect(seatLayerStandingTogether(seats)).toEqual(seats);
    expect(seatLayerStandingLike(seats[0]!, seats)).toEqual([seats[0]]);
  });

  it('knows the area of a ticket that is named without its number', () => {
    const booked = [ticket(1, { label: 'Lawn', objectId: 'lawn' }), ticket(2, { label: 'Lawn', objectId: 'lawn', quantity: 2 })];
    expect(seatLayerStandingTogether(booked)).toEqual([{ ...booked[0], quantity: 3 }]);
  });
});
