// An app that asks itself how many tickets of a standing area, or how many
// guests at a table: its own part in the ready-made picker, and a layout of its
// own. Nothing else asks beside it.
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import React from 'react';
import { act, type ReactTestInstance } from 'react-test-renderer';

import { SeatLayerConfirmCard } from '../src/picker/SeatLayerConfirmCard';
import { createSeatLayerPickerTableCandidate } from '../src/picker/decisionPrompts';
import type { SeatLayerPickerBuilders, SeatLayerPickerPartContext } from '../src/picker/builders';
import { SeatLayerPickerTablePrompt } from '../src/picker/SeatLayerPickerDecisionPrompts';
import { SeatLayerPickerScope, useSeatLayerPickerScope } from '../src/picker/SeatLayerPickerScope';
import { SeatLayerPickerChart } from '../src/picker/SeatLayerPickerChart';
import { wholePickerCatalog, wholePickerSeat, wholePickerTicket } from './fixtures/wholePicker';
import { event, host, mount, open, page, press, settle, shows, stage, starts, useWholePickerStage, type Layout } from './fixtures/wholePickerStage';

useWholePickerStage();

const all = (testID: string) => host((node) => node.props.testID === testID);
const flat = (style: unknown) => Object.assign({}, ...[style].flat(9).filter(Boolean)) as Record<string, unknown>;
const lawn = { id: 'lawn', label: 'lawn-1', displayLabel: 'Lawn', categoryKey: 'standard', price: 25, currency: 'EUR', available: 40 };
const table = (quantity = 2) => wholePickerSeat('t6', {
  bookingMode: 'variable', capacity: 6, label: 'V6', maxOccupancy: 6, minOccupancy: 2, objectType: 'table', price: 25, quantity, rowLabel: 'V6',
});
const inCart = (quantity: number) => ({
  selection: { seats: [table(quantity)] },
  cart: { items: [{ ...wholePickerTicket('t6'), label: 'V6', objectType: 'table', quantity, unitPrice: 25 }] },
});
/** The seat card, whether it asks to add or to remove. */
const confirmCards = () => all('seatLayerConfirmPrimary').length;

/** The map is 600 high, and the cart takes the 200 under it. */
async function laysOut(): Promise<void> {
  const around = host((node) => node.props.onLayout !== undefined && node.findAll((child) => (child.type as unknown) === 'web-view').length > 0
    && !String(node.props.testID).startsWith('seatlayer-adaptive-'));
  await act(async () => {
    around[1]!.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } });
    around[2]!.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } });
  });
}
/** Where the part of the app stands: the layer over the map, and the slot in it. */
function placeOf(part: ReactTestInstance): Record<string, unknown> {
  const layer = all('seatlayer-card-layer')[0]!;
  let slot = part;
  while (slot.parent !== null && flat(slot.props.style).justifyContent === undefined) slot = slot.parent;
  return { foot: flat(layer.props.style).bottom, stands: flat(slot.props.style).justifyContent };
}

describe('a question of the app in the ready-made picker', () => {
  const own = ({ part }: SeatLayerPickerPartContext) => React.createElement('own-part', { testID: `own-${part}` });

  it.each(['phone', 'wide'] as const)('stands in the middle of the map, and the cart stays free (%s)', async (layout: Layout) => {
    await open(layout, { page: { catalog: { ...wholePickerCatalog, gaAreas: [lawn] } } }, { generalAdmissionPrompt: own, tablePrompt: own });
    if (layout === 'phone') await laysOut();
    const place = { foot: layout === 'phone' ? 200 : 0, stands: 'center' };
    await event('ga.click', { area: { id: 'lawn' } });
    await settle(400);
    expect(placeOf(all('own-generalAdmissionPrompt')[0]!)).toEqual(place);
    // A press beside it does nothing: the app has its own way out.
    expect(all('seatlayer-prompt-outside')).toHaveLength(0);
    await act(async () => { stage.controller.clearGACandidate(stage.controller.getGACandidate()!.clickEpoch); });
    await shows(inCart(2));
    await settle(400);
    expect(placeOf(all('own-tablePrompt')[0]!)).toEqual(place);
    expect(all('seatlayer-prompt-outside')).toHaveLength(0);
    expect(confirmCards()).toBe(0);
  });

  it('keeps the place of a card where the app only wraps the ready-made question', async () => {
    const wraps = ({ defaultChild, part }: SeatLayerPickerPartContext) => React.createElement('own-part', { testID: `own-${part}` }, defaultChild);
    await open('phone', { page: { catalog: { ...wholePickerCatalog, gaAreas: [lawn] } } }, { generalAdmissionPrompt: wraps });
    await laysOut();
    await event('ga.click', { area: { id: 'lawn' } });
    await settle(400);
    expect(all('seatLayerAreaCard')).toHaveLength(1);
    expect(placeOf(all('own-generalAdmissionPrompt')[0]!)).toEqual({ foot: 0, stands: 'flex-end' });
    expect(all('seatlayer-prompt-outside')).toHaveLength(1);
  });

  it('is the only one about a table, until the app has set its guests and in the cart', async () => {
    let part!: SeatLayerPickerPartContext;
    const builders: SeatLayerPickerBuilders = { tablePrompt: (context) => { part = context; return own(context); } };
    await open('phone', {}, builders);
    await shows(inCart(2));
    await settle(400);
    expect([all('own-tablePrompt').length, confirmCards()]).toEqual([1, 0]);
    page().answers['picker.setTableQuantity'] = () => { page().has(inCart(4)); return {}; };
    await act(async () => { await part.controller.setTableQuantity('V6', 4); part.scope.confirmPending(); });
    await settle(400);
    // Answered: nothing asks, and the button is free.
    expect([all('own-tablePrompt').length, confirmCards()]).toEqual([0, 0]);
    expect(host((node) => /checkout/i.test(String(node.props.accessibilityLabel)) && node.props.onPress && !node.props.disabled)).not.toHaveLength(0);
    expect(all('seatlayer-cart-card-change')).toHaveLength(0);
    await event('seat.retap', { seat: table(4) });
    await settle(400);
    expect(confirmCards()).toBe(1);
    expect(all('seatLayerPlacesMore')).toHaveLength(0);
    await press('Remove table');
  });

  it('stays while the picker is at work', async () => {
    let part!: SeatLayerPickerPartContext;
    await open('phone', {}, { tablePrompt: (context) => { part = context; return own(context); } });
    await shows(inCart(2));
    await settle(400);
    let fail!: (error: object) => void;
    page().answers['picker.deselectObjects'] = () => new Promise((_resolve, reject) => { fail = reject; });
    await act(async () => { void part.scope.cancelPending(); });
    expect(all('own-tablePrompt')).toHaveLength(1);
    expect(all('seatlayer-prompt-outside')).toHaveLength(0);
    await act(async () => { fail({ code: 'network', message: 'no answer' }); });
    await settle(400);
    expect(all('own-tablePrompt')).toHaveLength(1);
  });
});

describe('a question of the app in a layout of its own', () => {
  async function layout(children: React.ReactNode): Promise<void> {
    await mount('phone', React.createElement(SeatLayerPickerScope, {
      configuration: { event: 'ev' }, controller: stage.controller, locale: 'en',
    } as never, React.createElement(SeatLayerPickerChart), children));
    await starts();
  }

  it('has the card leave a table to it, and nothing else', async () => {
    await layout(React.createElement(SeatLayerConfirmCard, { asksForGuests: false }));
    await shows(inCart(2));
    await settle(400);
    expect(confirmCards()).toBe(0);
    await event('seat.retap', { seat: table() });
    await shows({ selection: { seats: [wholePickerSeat('A1')] }, cart: { items: [wholePickerTicket('A1')] } });
    await settle(400);
    expect(confirmCards()).toBe(1);
  });

  it('is asked by the card without a word of the app', async () => {
    await layout(React.createElement(SeatLayerConfirmCard));
    await shows(inCart(2));
    await settle(400);
    expect(confirmCards()).toBe(1);
  });

  it('is asked once by the prompt that stands beside the card', async () => {
    function Both(): React.ReactElement {
      const scope = useSeatLayerPickerScope();
      const seat = scope.pendingSeat;
      return React.createElement(React.Fragment, null, React.createElement(SeatLayerConfirmCard), React.createElement(SeatLayerPickerTablePrompt, {
        candidate: seat?.id == null ? undefined : createSeatLayerPickerTableCandidate(scope, seat.id, 1),
      }));
    }
    await layout(React.createElement(Both));
    await shows(inCart(2));
    await settle(400);
    expect(all('seatLayerPlacesPrimary')).toHaveLength(1);
    expect(confirmCards()).toBe(0);
  });
});
