// The seat card in the whole ready-made picker, over a page that can choose the
// free seats beside the pressed one.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { act, type ReactTestInstance } from 'react-test-renderer';

import type { SeatLayerPickerOptions } from '../src/picker/options';
import { wholePicker, wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { host, open, page, press, settle, shows, stage, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

const focus = 'picker.setSelectionFocus';
const givesBack = 'picker.deselectObjects';
/** The seats of row D that are free beside seat 3, in the order the page takes them. */
const beside = [3, 4, 5, 2];
const hallSeat = (number: number, more: object = {}) => wholePickerSeat(`s${number}`, {
  label: `D-${number}`, sectionLabel: 'Stalls', rowLabel: 'D', seatNumber: String(number), ...more,
});

interface Row {
  readonly most?: number;
  readonly capable?: boolean;
  readonly layout?: Layout;
  readonly options?: SeatLayerPickerOptions;
  readonly seat?: (number: number) => object;
}

/** The picker with seat 3 just pressed, and what the app and the page have heard. */
async function pressed({ capable = true, layout = 'phone', most = 4, options, seat = () => ({}) }: Row = {}) {
  const told: string[] = [];
  const removed: string[] = [];
  let slow: Promise<void> | undefined;
  wholePicker.speaks = {
    capabilities: capable ? ['seats-together-v1'] : [],
    commands: [focus, 'picker.frameSeat', 'picker.setBlockedRegions'],
  };
  const chosen = (numbers: readonly number[]) => ({
    cart: { items: numbers.map((number) => ({ ...wholePickerTicket(`s${number}`), label: `D-${number}`, ...seat(number) })) },
    selection: {
      seats: numbers.map((number) => hallSeat(number, seat(number))),
      ...(capable && numbers.length > 0 ? { together: { seatId: 's3', seatIds: [...numbers].sort().map((number) => `s${number}`), most } } : {}),
    },
  });
  await open(layout, { options }, undefined, {
    callbacks: { onSeatSelected: (value) => { told.push(value.label); }, onSeatRemoved: (label) => { removed.push(label); } },
  });
  page().answers[focus] = async ({ count, seatId }) => {
    await slow;
    if (seatId === 's3' && count !== undefined) page().has(chosen(beside.slice(0, Math.min(count, most))));
    return {};
  };
  page().answers[givesBack] = () => { page().has(chosen([])); return {}; };
  await shows(chosen([3]));
  await settle(300);
  return { chosen, removed, told, waits: (until: Promise<void> | undefined) => { slow = until; } };
}

const all = (testID: string) => host((node) => node.props.testID === testID);
const words = (node: ReactTestInstance): string => node.children.map((child) => typeof child === 'string' ? child : words(child)).join('');
const says = (testID: string) => all(testID).map(words)[0];
const cardUp = () => all('seatLayerConfirmPrimary').length > 0;
/** The numbers of seats the page was asked for, `null` where the card let go of its seat. */
const asked = () => page().told(focus).map(({ count, seatId }) => seatId === null ? null : count);
const inside = (node: ReactTestInstance | null, testID: string): boolean => node !== null && (node.props.testID === testID || inside(node.parent, testID));
const inCart = () => stage.controller.getSnapshot()?.cartLines.length;

describe('seats together', () => {
  it('are offered on the card of the pressed seat, and one more is asked for with each press', async () => {
    await pressed();
    expect(asked()).toEqual([1]);
    expect([says('seatLayerConfirmTogether'), says('seatLayerConfirmTitle')]).toEqual(['Seats together1', 'Row D, seat 3']);
    await press('More seats');
    await press('More seats');
    expect(asked()).toEqual([1, 2, 3]);
    expect(says('seatLayerConfirmCount')).toBe('3');
    expect(says('seatLayerConfirmTitle')).toBe('Row D, seats 3 to 5');
    // What they cost together, and what one of them does.
    expect([says('seatLayerConfirmPrice'), says('seatLayerConfirmEach')]).toEqual(['€210', '€70 each']);
    expect(says('seatLayerConfirmPrimary')).toBe('Add 3 seats');
    await press('Fewer seats');
    expect(says('seatLayerConfirmTitle')).toBe('Row D, seats 3 and 4');
    expect(all('seatLayerConfirmPrimary')).toHaveLength(1);
  });

  it('are not in the cart, its numbers or its total until the buyer adds them', async () => {
    await pressed();
    await press('More seats');
    // The page has them in its cart already.
    expect(inCart()).toBe(2);
    const rows = () => host((node) => String(node.props.accessibilityLabel).startsWith('Remove seat')).length;
    const row = () => host((node) => /selected|^2 tickets,|€140/.test(String(node.props.accessibilityLabel)) && !inside(node, 'seatLayerConfirmCard'))
      .map((node) => node.props.accessibilityLabel);
    expect([rows(), row()]).toEqual([0, ['No seats selected']]);
    await press('Add 2 seats');
    await settle(2_000);
    expect(cardUp()).toBe(false);
    expect([rows(), row()]).toEqual([2, ['2 tickets, €140']]);
  });

  it('are all added with one press, and the app hears of each', async () => {
    const { removed, told } = await pressed();
    await press('More seats');
    await press('Add 2 seats');
    await settle(2_000);
    expect(cardUp()).toBe(false);
    expect(told).toEqual(['D-3', 'D-4']);
    // Neither is asked about again, and none is given back.
    expect([page().asked(givesBack), page().asked('picker.removeCartLine'), removed]).toEqual([0, 0, []]);
    // The page hears that the question is over.
    expect(asked()).toEqual([1, 2, null]);
    expect(stage.controller.getSnapshot()?.selection).toHaveLength(2);
  });

  it('go with the pressed one when the card is closed: it is given back, and the page gives the others', async () => {
    const { told } = await pressed();
    await press('More seats');
    await press('Cancel');
    await settle(2_000);
    expect(page().told(givesBack)).toEqual([{ objects: ['D-3'] }]);
    expect(asked()).toEqual([1, 2, null]);
    const order = page().frames.map((frame) => frame.t).filter((name) => [focus, givesBack].includes(name));
    expect(order.slice(-2)).toEqual([givesBack, focus]);
    expect([cardUp(), told]).toEqual([false, []]);
  });

  it('are what the buyer pressed while the page still answers, and "Add" waits for the last answer', async () => {
    const { told, waits } = await pressed();
    let ready!: () => void;
    waits(new Promise((resolve) => { ready = resolve; }));
    await press('More seats');
    await press('More seats');
    expect(says('seatLayerConfirmCount')).toBe('3');
    expect(says('seatLayerConfirmTitle')).toBe('Row D, seat 3');
    await press('Add seat');
    expect(told).toEqual([]);
    expect(cardUp()).toBe(true);
    await act(async () => { ready(); });
    await settle(2_000);
    expect(told).toEqual(['D-3', 'D-4', 'D-5']);
    expect(cardUp()).toBe(false);
  });

  it('stop at one, and at what the row or the buyer’s limit leaves', async () => {
    await pressed({ most: 2 });
    const step = (name: string) => host((node) => node.props.accessibilityLabel === name)[0]!.props;
    expect([step('Fewer seats').disabled, step('More seats').disabled]).toEqual([true, false]);
    await press('More seats');
    expect([step('Fewer seats').disabled, step('More seats').disabled]).toEqual([false, true]);
    expect(step('More seats').accessibilityState).toEqual({ disabled: true });
    expect(asked()).toEqual([1, 2]);
  });

  it('count each of several quick presses, also those before the card is drawn again', async () => {
    const { chosen } = await pressed({ most: 4 });
    const step = (name: string) => host((node) => node.props.accessibilityLabel === name)[0]!.props.onPress as () => void;
    const more = step('More seats');
    await act(async () => { more(); more(); more(); });
    expect([asked(), says('seatLayerConfirmCount')]).toEqual([[1, 2, 3, 4], '4']);
    const fewer = step('Fewer seats');
    // The fourth press asks for no seat at all, and is no question.
    await act(async () => { fewer(); fewer(); fewer(); fewer(); });
    expect([asked(), says('seatLayerConfirmCount')]).toEqual([[1, 2, 3, 4, 3, 2, 1], '1']);
    await act(async () => { more(); more(); more(); more(); });
    expect(asked().slice(7)).toEqual([2, 3, 4]);
    // A page that has chosen fewer since: the next press starts from there.
    await shows(chosen([3, 4]));
    await act(async () => { more(); more(); });
    expect(asked().slice(10)).toEqual([3, 4]);
  });

  it('have no price for one of them where they cost different amounts', async () => {
    await pressed({ seat: (number) => number === 4 ? { price: 45, unitPrice: 45 } : {} });
    await press('More seats');
    expect(says('seatLayerConfirmPrice')).toBe('€115');
    expect(all('seatLayerConfirmEach')).toHaveLength(0);
  });

  it('take one ticket type for all, set for the pressed one', async () => {
    const tiers = [{ id: 'adult', name: 'Adult', price: 70, currency: 'EUR' }, { id: 'child', name: 'Child', price: 35, currency: 'EUR' }];
    const { told } = await pressed({ seat: () => ({ tierId: 'adult', tiers }) });
    await press('More seats');
    const [, child] = all('seatLayerConfirmTiers')[0]!.findAll((node) => (node.type as unknown) === 'Pressable');
    await act(async () => { child!.props.onPress(); });
    expect([says('seatLayerConfirmPrice'), says('seatLayerConfirmEach')]).toEqual(['€70', '€35 each']);
    await press('Add 2 seats');
    await settle(2_000);
    expect(page().told('picker.setSeatTier')).toMatchObject([{ tierId: 'child' }]);
    expect(told).toEqual(['D-3', 'D-4']);
  });

  it('are no question for a seat with none free beside it', async () => {
    await pressed({ most: 1 });
    expect(all('seatLayerConfirmTogether')).toHaveLength(0);
    expect(says('seatLayerConfirmPrimary')).toBe('Add seat');
  });

  it('are not asked for on a page that cannot, nor where the app leaves them out', async () => {
    await pressed({ capable: false });
    expect([asked(), all('seatLayerConfirmTogether')]).toEqual([[undefined], []]);
  });

  it('are not asked for where the app leaves them out', async () => {
    await pressed({ options: { seatCard: { showSeatsTogether: false } } });
    expect([asked(), all('seatLayerConfirmTogether')]).toEqual([[undefined], []]);
  });

  it('say the new number, and have names for the plus and the minus', async () => {
    await pressed();
    wholePicker.said.length = 0;
    await press('More seats');
    expect(wholePicker.said).toEqual(['2', 'Row D, seats 3 and 4']);
    for (const name of ['More seats', 'Fewer seats']) {
      expect(host((node) => node.props.accessibilityLabel === name)[0]!.props).toMatchObject({ accessibilityRole: 'button' });
    }
  });

  it('are asked for on the card beside its seat as well', async () => {
    const { told } = await pressed({ layout: 'wide' });
    expect(asked()).toEqual([1]);
    await press('More seats');
    expect(says('seatLayerConfirmTitle')).toBe('Row D, seats 3 and 4');
    await press('Add 2 seats');
    await settle(2_000);
    expect(told).toEqual(['D-3', 'D-4']);
  });
});

const flat = (node: ReactTestInstance) => Object.assign({}, ...[node.props.style].flat(9).filter(Boolean)) as Record<string, any>;
/** A native layout pass over the nearest part around `testID` that asks for one. */
const lay = (testID: string, height: number, up = 0) => act(async () => {
  let node: ReactTestInstance = all(testID)[0]!;
  for (let left = up; left > 0 || node.props.onLayout === undefined || typeof node.type !== 'string'; node = node.parent!) {
    if (typeof node.type === 'string' && node.props.onLayout !== undefined) left -= 1;
  }
  node.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height } } });
});

describe('the card on a phone', () => {
  it('stands on the foot of the screen, over the cart, which waits', async () => {
    await pressed();
    const layer = all('seatlayer-card-layer')[0]!;
    const cart = all('seatlayer-cart-region')[0]!;
    // Neither is inside the other, and the card is drawn later, so it is on top.
    const drawn = host((node) => ['seatlayer-card-layer', 'seatlayer-cart-region'].includes(node.props.testID)).map((node) => node.props.testID);
    expect(drawn).toEqual(['seatlayer-cart-region', 'seatlayer-card-layer']);
    expect(layer.props.pointerEvents).toBe('auto');
    const blockedBy = (node: ReactTestInstance | null): boolean => node !== null && (node.props.pointerEvents === 'none' || blockedBy(node.parent));
    expect(blockedBy(cart)).toBe(true);
    await press('Add seat');
    await settle(2_000);
    expect(all('seatlayer-card-layer')[0]!.props.pointerEvents).toBe('none');
    expect(blockedBy(all('seatlayer-cart-region')[0]!)).toBe(false);
  });

  it('closes on a press beside it', async () => {
    const { told } = await pressed();
    const outside = host((node) => node.props.testID === 'seatlayer-prompt-outside')[0]!;
    await act(async () => { (outside.props.onPress ?? outside.props.onResponderRelease)(); });
    await settle(2_000);
    expect([cardUp(), page().asked(givesBack), told]).toEqual([false, 1, []]);
  });

  it('closes on Back', async () => {
    const { told } = await pressed();
    let handled = false;
    await act(async () => { handled = wholePicker.back.some((listener) => listener()); });
    await settle(2_000);
    expect([handled, cardUp(), page().asked(givesBack), told]).toEqual([true, false, 1, []]);
  });

  it('leaves the light on every seat it asks about', async () => {
    // Seats 2 to 5 stand 20 apart, and seat 3 at 100.
    await pressed({ seat: (number) => ({ screenPoint: { x: 40 + number * 20, y: 200 } }) });
    const light = () => {
      const rings = all('seatLayerSpotlightGlass')[0]!.findAll((node) => (node.type as unknown) === 'View' && flat(node).borderWidth !== undefined).map(flat);
      const { borderWidth, left, width } = rings.reduce((a, b) => (a.borderWidth >= b.borderWidth ? a : b));
      return { x: left + width / 2, clear: width / 2 - borderWidth };
    };
    expect(light()).toEqual({ x: 100, clear: 56 });
    await press('More seats');
    await press('More seats');
    // Seats 3, 4 and 5: around the one in the middle, as far as the others.
    expect(light()).toEqual({ x: 120, clear: 56 + 20 });
    await press('More seats');
    expect(light()).toEqual({ x: 110, clear: 56 + 30 });
    await press('Fewer seats');
    await press('Fewer seats');
    await press('Fewer seats');
    expect(light()).toEqual({ x: 100, clear: 56 });
  });

  it('keeps the seat it asks about in sight, and the map stands still for one that is open', async () => {
    await pressed();
    await lay('seatlayer-chart-owner', 560);
    await lay('seatlayer-chart-owner', 700, 1);
    await lay('seatLayerConfirmCard', 300);
    await settle(300);
    const frames = () => page().told('picker.frameSeat').map(({ fraction, seatId }) => ({ fraction, seatId }));
    const [first] = frames();
    // In the middle of what is left of the map: 700 is the whole, 140 of the card stand over the cart under it.
    expect(first!.seatId).toBe('s3');
    expect(first!.fraction * 560).toBeLessThan(560 - (300 - 140));
    await press('More seats');
    await settle(300);
    // A second seat asks for no other place.
    expect(new Set(frames().map((frame) => JSON.stringify(frame))).size).toBe(1);
  });
});
