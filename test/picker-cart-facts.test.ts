import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', () => ({
  AccessibilityInfo: { addEventListener: () => ({ remove: () => {} }), isReduceMotionEnabled: async () => true },
  Animated: { Value: class { stopAnimation() {} }, View: 'Animated.View' }, Easing: {},
  I18nManager: { isRTL: false }, PixelRatio: { getFontScale: () => 1 }, Pressable: 'Pressable', Text: 'Text', View: 'View',
  StyleSheet: {
    create: <T,>(value: T) => value, hairlineWidth: 1,
    flatten: (value: unknown) => Object.assign({}, ...[value].flat(9)),
  },
}));

import {
  seatLayerCartCardName, SeatLayerCartText, seatLayerCartFacts, seatLayerCartFactText,
} from '../src/picker/cartFacts';
import { resolveSeatLayerTicketLine } from '../src/picker/cartLines';
import type { SeatLayerPickerCartLine } from '../src/picker/models';
import type { SeatLayerPickerSuite } from '../src/picker/suites';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const words: Record<string, string> = {
  guestsWord: 'Guests', placeWord: 'PLACE', rowWord: 'Row', seatWord: 'Seat', tableWord: 'Table',
};
const translate = (key: string, options?: { count?: number }) =>
  key === 'ticketCount' ? `${options?.count} tickets`
    : key === 'guestCount' ? `${options?.count} guests` : words[key] ?? key;

/** What the card of a cart line says: its name, then its facts. */
function said(line: object, seat?: object, suite?: SeatLayerPickerSuite): [string, string[]] {
  const item = {
    categoryKey: 'a', currency: 'EUR', label: 'x', lineKey: 'x', objectId: 'x', objectType: 'seat',
    quantity: 1, unitPrice: 10, ...line,
  } as unknown as SeatLayerPickerCartLine;
  const resolved = resolveSeatLayerTicketLine(item, seat ? [{ label: 'x', ...seat } as never] : []);
  return [
    seatLayerCartCardName(resolved, suite, translate),
    seatLayerCartFacts(resolved, suite, undefined, translate).map(seatLayerCartFactText),
  ];
}

const place = { rowLabel: 'D', seatNumber: '6', sectionLabel: 'Stalls D' };
const tiers = [{ id: 'adult', name: 'Adult', price: 10 }, { id: 'child', name: 'Child', price: 5 }];

describe('what a cart card says', () => {
  it('names the section, then the row and the seat', () => {
    expect(said(place)).toEqual(['Stalls D', ['Row D', 'Seat 6']]);
  });

  it('takes the chart’s own word for a row, and the word for a place of a booth', () => {
    expect(said(place, { displayType: 'Bench' })[1]).toEqual(['Bench D', 'Seat 6']);
    expect(said({ objectType: 'booth', sectionLabel: 'Hall', seatNumber: '4' })).toEqual(['Hall', ['Place 4']]);
  });

  it('says the table of a chair that is sold on its own', () => {
    const chair = { objectType: 'table', rowLabel: '5', seatNumber: '2', sectionLabel: 'Hall' };
    expect(said(chair)).toEqual(['Hall', ['Table 5', 'Seat 2']]);
    expect(said({ ...chair, rowLabel: 'Table 5' })[1]).toEqual(['Table 5', 'Seat 2']);
    // A hold calls it a seat; the seat on the map is still at its table.
    expect(said({ ...chair, objectType: 'seat' }, { objectType: 'table' })[1]).toEqual(['Table 5', 'Seat 2']);
    expect(said(chair, { displayType: 'Booth' })[1]).toEqual(['Booth 5', 'Seat 2']);
  });

  it('says a label that is not a seat number without the word for a seat', () => {
    expect(said({ displayLabel: 'Corner sofa', sectionLabel: 'Lounge' })).toEqual(['Lounge', ['Corner sofa']]);
  });

  it('says a seat number like the name of its section', () => {
    expect(said({ rowLabel: 'D', seatNumber: '6', sectionLabel: '6' })).toEqual(['6', ['Row D', 'Seat 6']]);
  });

  it('ends with the chosen ticket type, and only where there was a choice', () => {
    expect(said({ ...place, tierId: 'child' }, { tiers })[1]).toEqual(['Row D', 'Seat 6', 'Child']);
    expect(said({ ...place, tierId: 'adult' }, { tiers: tiers.slice(0, 1) })[1]).toEqual(['Row D', 'Seat 6']);
  });

  it('names a table booked as one, and says its guests', () => {
    expect(said({ objectType: 'table', quantity: 4, rowLabel: 'T2', sectionLabel: 'Floor' }, { bookingMode: 'whole' }))
      .toEqual(['Table T2', ['4 guests']]);
  });

  it('names a standing area, and says how many tickets it holds', () => {
    expect(said({ displayLabel: 'Standing', objectType: 'ga', quantity: 2, sectionLabel: 'Floor' }))
      .toEqual(['Standing', ['2 tickets']]);
  });

  it('says a whole suite in the page’s own words', () => {
    const suite = { guests: 8, guestsText: '8 guests', id: 's', kindText: 'Whole suite', name: 'Suite 4' } as SeatLayerPickerSuite;
    expect(said({ ...place, suiteId: 's' }, undefined, suite)).toEqual(['Suite 4', ['8 guests', 'Whole suite']]);
    expect(said({ ...place, suiteId: 's' }, undefined, { ...suite, guestsText: '', kindText: '' })[1]).toEqual(['Guests 8']);
  });

  it('draws the place and the values in the text colour, and breaks only after a separator', async () => {
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(React.createElement(SeatLayerCartText, {
        facts: [{ value: 'D', word: 'Row' }, { value: '6', word: 'Seat' }, { value: '', word: 'Child' }],
        name: 'Stalls B',
        theme: { colors: { mutedText: '#777777', text: '#111111' } } as never,
      }));
    });
    const line = tree.root.findAllByType('Text' as never)[0]!;
    const spoken = (node: ReactTestInstance | string): string =>
      typeof node === 'string' ? node : node.children.map(spoken).join('');
    expect(spoken(line)).toBe('Stalls B\u00a0\u00b7 Row\u00a0D\u00a0\u00b7 Seat\u00a06\u00a0\u00b7 Child');
    expect(line.props.numberOfLines).toBeUndefined();
    expect(line.findAllByType('Text' as never).slice(1).map((node) => node.props.style)).toEqual([
      { color: '#111111', fontWeight: '700' }, { color: '#111111', fontWeight: '700' }, { color: '#111111', fontWeight: '700' },
    ]);
    expect(Object.assign({}, ...line.props.style)).toMatchObject({
      color: '#777777', lineHeight: seatLayerPickerTokens.size.cartLineHeight,
    });
  });
});
