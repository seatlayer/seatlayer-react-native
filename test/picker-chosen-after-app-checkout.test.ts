// The app has the hold, and the buyer chooses more on the map: what was chosen
// since then is still the buyer's to change.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act, type ReactTestInstance } from 'react-test-renderer';

import type { SeatLayerPickerBuilders } from '../src/picker/builders';
import { wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { event, host, open, page, press, settle, shows, useWholePickerStage } from './fixtures/wholePickerStage';

useWholePickerStage();

const all = (testID: string) => host((node) => node.props.testID === testID);
const words = (node: ReactTestInstance): string => node.children.map((child) => typeof child === 'string' ? child : words(child)).join('');
const tap = async (testID: string) => { await act(async () => { all(testID)[0]!.props.onPress(); }); await settle(400); };

const first = { seat: wholePickerSeat('A-1', { status: 'held' }), line: { ...wholePickerTicket('A-1'), held: true } };
const party = (quantity: number) => wholePickerSeat('t6', {
  bookingMode: 'variable', capacity: 6, label: 'V6', maxOccupancy: 6, minOccupancy: 2, objectType: 'table', price: 25, quantity, rowLabel: 'V6',
});
const partyLine = (quantity: number, held: boolean) =>
  ({ ...wholePickerTicket('t6'), held, label: 'V6', objectType: 'table', quantity, unitPrice: 25 });

/** The app has the hold on seat A-1, and the buyer has pressed `seat` since. */
async function chosenSince(seat: object, line: object, builders?: SeatLayerPickerBuilders): Promise<void> {
  const hold = { active: true, ownership: 'host' };
  await open('phone', { page: { hold, selection: { seats: [first.seat] }, cart: { items: [first.line] } } }, builders);
  await shows({ selection: { seats: [first.seat, seat] }, cart: { items: [first.line, line] } });
  await settle(400);
}

describe('what a buyer chooses while the app has the hold', () => {
  it('takes the ticket type of its seat card', async () => {
    const tiers = [{ id: 'adult', name: 'Adult', price: 70 }, { id: 'student', name: 'Student', price: 40 }];
    await chosenSince(wholePickerSeat('B-1', { tiers }), { ...wholePickerTicket('B-1'), held: false });
    const student = host((node) => node.props.accessibilityRole === 'radio' && words(node).includes('Student'))[0]!;
    await press(student.props.accessibilityLabel);
    await press('Add seat');
    await settle(2_000);
    expect(page().told('picker.setSeatTier')).toEqual([{ seatId: 'B-1', tierId: 'student' }]);
  });

  it('is asked for the guests of a table where the app has a seat card of its own', async () => {
    await chosenSince(party(2), partyLine(2, false), { confirmCard: () => null });
    await tap('seatLayerPlacesMore');
    await press('Add table for 3');
    expect(page().told('picker.setTableQuantity')).toEqual([expect.objectContaining({ label: 'V6', quantity: 3 })]);
  });

  it('can have other guests at its table, from the cart', async () => {
    await chosenSince(party(2), partyLine(2, false));
    await press('Add table for 2');
    await settle(2_000);
    await event('seat.retap', { seat: party(2) });
    await settle(400);
    await tap('seatLayerPlacesMore');
    await press('Change to 3 guests');
    expect(page().told('picker.setTableQuantity').map(({ quantity }) => quantity)).toEqual([2, 3]);
  });
});
