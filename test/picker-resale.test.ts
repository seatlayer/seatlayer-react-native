// Seats that their holders sell on, in the whole ready-made picker: what a
// holder put up together is one question on the card, and leaves the cart together.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act, type ReactTestInstance } from 'react-test-renderer';

import { decodeSelectedSeat } from '../src/decode';
import { decodeSeatLayerSeatsTogether } from '../src/picker/seatsTogether';
import { wholePicker, wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { host, open, page, press, settle, shows, useWholePickerStage } from './fixtures/wholePickerStage';

useWholePickerStage();

const focus = 'picker.setSelectionFocus';

const chosen = (numbers: readonly number[], soldWith: readonly number[], asked = false) => {
  const seatIds = soldWith.map((number) => `s${number}`);
  return {
    cart: { items: numbers.map((number) => ({ ...wholePickerTicket(`s${number}`), label: `D-${number}` })) },
    selection: {
      seats: numbers.map((number) => wholePickerSeat(`s${number}`, {
        label: `D-${number}`, sectionLabel: 'Stalls', rowLabel: 'D', seatNumber: String(number), resale: { seatIds },
      })),
      ...(asked ? { together: { seatId: `s${numbers[0]}`, seatIds, most: seatIds.length, whole: true } } : {}),
    },
  };
};

async function opened() {
  const told: string[] = [];
  const removed: string[] = [];
  wholePicker.speaks = {
    capabilities: ['seats-together-v1', 'resale-together-v1'],
    commands: [focus, 'picker.frameSeat', 'picker.setBlockedRegions'],
  };
  await open('phone', {}, undefined, {
    callbacks: { onSeatSelected: (seat) => { told.push(seat.label); }, onSeatRemoved: (label) => { removed.push(label); } },
  });
  return { removed, told };
}

const all = (testID: string) => host((node) => node.props.testID === testID);
const words = (node: ReactTestInstance): string => node.children.map((child) => typeof child === 'string' ? child : words(child)).join('');
const says = (testID: string) => all(testID).map(words)[0];
const named = (start: string) => host((node) => String(node.props.accessibilityLabel).startsWith(start));

describe('seats that their holders sell on', () => {
  it('are read off the page', () => {
    expect(decodeSelectedSeat({ id: 's7', label: 'D-7', resale: { seatIds: ['s7', 's8'] } })?.resale).toEqual({ seatIds: ['s7', 's8'] });
    expect(decodeSelectedSeat({ id: 's7', label: 'D-7' })).not.toHaveProperty('resale');
    const together = { seatId: 's7', seatIds: ['s7', 's8'], most: 2 };
    expect(decodeSeatLayerSeatsTogether({ ...together, whole: true })).toEqual({ ...together, whole: true });
    expect(decodeSeatLayerSeatsTogether(together)).toEqual(together);
  });

  it('are one question where they are sold together, in no other number', async () => {
    const { told } = await opened();
    await shows(chosen([7, 8], [7, 8], true));
    await settle(300);
    expect([says('seatLayerConfirmTitle'), says('seatLayerConfirmPrice')]).toEqual(['Row D, seats 7 and 8', '€140']);
    expect(says('seatLayerConfirmSeatNotes')).toBe('ResaleThese 2 seats are sold together.');
    expect(all('seatLayerConfirmTogether')).toHaveLength(0);
    await press('Add 2 seats');
    await settle(2_000);
    expect(all('seatLayerConfirmPrimary')).toHaveLength(0);
    expect(told).toEqual(['D-7', 'D-8']);
  });

  it('say who sells one that goes on its own', async () => {
    await opened();
    await shows(chosen([7], [7]));
    await settle(300);
    expect(says('seatLayerConfirmTitle')).toBe('Row D, seat 7');
    expect(says('seatLayerConfirmSeatNotes')).toBe('ResaleThe holder of this seat is selling it.');
  });

  it('are not asked about again where one joins the others after the answer', async () => {
    await opened();
    await shows(chosen([7], [7]));
    await settle(300);
    await press('Add seat');
    await settle(2_000);
    await shows(chosen([7, 8], [7, 8]));
    await settle(2_000);
    expect(all('seatLayerConfirmPrimary')).toHaveLength(0);
    expect(named('Remove 2 seats')).toHaveLength(2);
  });

  it('are all given back with a second press on one of them', async () => {
    const { removed, told } = await opened();
    await shows(chosen([7, 8], [7, 8], true));
    await settle(300);
    await press('Add 2 seats');
    await settle(2_000);
    await act(async () => { page().event('seat.retap', { seat: chosen([8], [7, 8]).selection.seats[0] }); });
    await settle(300);
    expect(says('seatLayerConfirmTitle')).toBe('Row D, seats 7 and 8');
    expect(says('seatLayerConfirmPrimary')).toBe('Remove 2 seats');
    page().answers['picker.removeCartLine'] = () => { page().has(chosen([], [])); return {}; };
    await act(async () => { all('seatLayerConfirmPrimary')[0]!.props.onPress(); });
    await settle(2_000);
    expect(removed).toEqual(['D-8', 'D-7']);
    expect(told).toEqual(['D-7', 'D-8']);
  });

  it('leave the cart together, with one request', async () => {
    const { removed } = await opened();
    await shows(chosen([7, 8], [7, 8], true));
    await settle(300);
    await press('Add 2 seats');
    await settle(2_000);
    page().answers['picker.removeCartLine'] = () => { page().has(chosen([], [])); return {}; };
    const [cross] = named('Remove 2 seats');
    await act(async () => { cross!.props.onPress(); });
    await settle(2_000);
    expect(page().told('picker.removeCartLine')).toMatchObject([{ label: 'D-7' }]);
    expect(removed).toEqual(['D-7', 'D-8']);
    expect(named('Remove 2 seats')).toHaveLength(0);
  });
});
