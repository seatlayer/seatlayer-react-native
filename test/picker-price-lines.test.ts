import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', () => ({
  AccessibilityInfo: { addEventListener: () => ({ remove: () => {} }), isReduceMotionEnabled: async () => false },
  Animated: { View: 'Animated.View', Value: class { setValue() {} } }, Easing: { ease: 0, inOut: () => 0 },
  I18nManager: { isRTL: false }, Image: 'Image', Platform: { OS: 'ios' }, Pressable: 'Pressable', ScrollView: 'ScrollView',
  StyleSheet: { create: <T,>(value: T) => value, flatten: (value: unknown) => Object.assign({}, ...[value].flat(9)), hairlineWidth: 1, absoluteFill: {} },
  Text: 'Text', View: 'View', useWindowDimensions: () => ({ fontScale: 1, height: 820, width: 1180 }),
}));

let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => scope }));

import { decodeSeatLayerPickerSnapshot } from '../src/picker/decode';
import { formatSeatLayerPickerMoney, type SeatLayerPickerMoneyFormatter } from '../src/picker/format';
import { createSeatLayerPickerStringResolver } from '../src/picker/locale';
import { seatLayerPickerAllFree } from '../src/picker/priceLines';
import { SeatLayerPickerWidePanel } from '../src/picker/SeatLayerPickerWidePanel';
import { SeatLayerPickerWidePriceList } from '../src/picker/SeatLayerPickerWidePriceList';
import { priceLegendMeasurementSignature, SeatLayerPriceLegend } from '../src/picker/SeatLayerPriceLegend';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { pricedCategory as category, pricesHall, pricesSnapshot, wholeSuites } from './fixtures/prices';

const h = React.createElement;
let trees: ReactTestRenderer[];
let setCategoryFilter: ReturnType<typeof vi.fn>;

function setup(categories: readonly unknown[], formatter?: SeatLayerPickerMoneyFormatter): void {
  const snapshot = decodeSeatLayerPickerSnapshot(pricesSnapshot(categories))!;
  setCategoryFilter = vi.fn(async () => undefined);
  scope = {
    controller: {
      getSnapshot: () => snapshot, setCategoryFilter,
      mapController: { isReady: true, supportsPickerCapability: () => true, supportsPickerCommand: () => true },
    },
    snapshot, sessionId: 1, isBusy: false, reportError: vi.fn(), styles: {}, pricing: formatter && { formatter },
    resolvedTheme: resolveSeatLayerPickerTheme({ themeMode: 'light' }),
    strings: createSeatLayerPickerStringResolver({ locale: 'en' }),
  };
}

function draw(element: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => { tree = create(element); });
  trees.push(tree);
  return tree;
}

const nodes = (tree: ReactTestInstance, type: string) => tree.findAll((node) => (node.type as unknown) === type);
const texts = (tree: ReactTestInstance): string[] => nodes(tree, 'Text').map((node) => node.children.join(''));
const buttons = (tree: ReactTestRenderer) => nodes(tree.root, 'Pressable');
const spoken = (tree: ReactTestRenderer): string[] => buttons(tree).map((node) => node.props.accessibilityLabel);
const button = (tree: ReactTestRenderer, label: string) => buttons(tree).find((node) => node.props.accessibilityLabel === label)!;
const panel = () => h(SeatLayerPickerWidePanel, {
  actionError: null, bestAvailable: null, cartList: null, checkout: null, floors: null, holdLapse: null,
  legend: h(SeatLayerPickerWidePriceList), loading: false, sections: null, tickets: false, width: 360,
});

beforeEach(() => { trees = []; });
afterEach(() => act(() => trees.forEach((tree) => tree.unmount())));

describe('a category', () => {
  const read = (raw: unknown) => decodeSeatLayerPickerSnapshot(pricesSnapshot([raw]))!.categories[0]!;

  it('has the prices the page counted, before its own', () => {
    const one = read(category('a', 'A', { price: 30, priceMin: 12, priceMax: 90 }));
    expect(one).toMatchObject({ priceMin: 12, priceMax: 90, hasPrice: true });
    expect('wholeSuites' in one).toBe(false);
  });

  it('has its own on an older page, and those of its ticket types', () => {
    expect(read(category('a', 'A', { price: 30 }))).toMatchObject({ priceMin: 30, priceMax: 30, hasPrice: true });
    expect(read(category('a', 'A', {
      price: 30, tiers: [{ id: 'x', name: 'X', price: 30 }, { id: 'y', name: 'Y', price: 20 }],
    }))).toMatchObject({ priceMin: 20, priceMax: 30, hasPrice: true });
  });

  it('at 0 is free only where the page counted it', () => {
    expect(read(category('a', 'A', { priceMin: 0, priceMax: 0 })).hasPrice).toBe(true);
    expect(read(category('a', 'A')).hasPrice).toBe(false);
  });

  it('says what its whole suites cost, or that buyers ask', () => {
    expect(read(pricesHall[2]).wholeSuites)
      .toEqual({ label: 'Whole suite', beside: true, priceMin: 9000, priceMax: 12000, priceText: null });
    expect(read(pricesHall[3]).wholeSuites)
      .toEqual({ label: 'Whole suite', beside: false, priceMin: null, priceMax: null, priceText: 'On request' });
    expect(Object.isFrozen(read(pricesHall[2]).wholeSuites)).toBe(true);
    for (const nothing of ['yes', { label: 'Suite' }, { priceMin: 9000 }, { label: ' ', priceText: 'On request' }]) {
      expect(read(category('a', 'A', { wholeSuites: nothing })).wholeSuites).toBeUndefined();
    }
  });
});

describe('the prices of a hall', () => {
  it('have both ends beside the map, and a line for whole suites', () => {
    setup(pricesHall);
    const tree = draw(panel());
    expect(texts(tree.root)[0]).toBe('Ticket prices');
    expect(spoken(tree)).toEqual([
      'Stalls — €30–€40', 'Balcony — Free', 'Suites — €600', 'Whole suite — €9,000–€12,000', 'Loges — On request', 'Terrace',
    ]);
    expect(texts(button(tree, 'Stalls — €30–€40'))).toEqual(['Stalls', '€30–€40']);
    expect(texts(button(tree, 'Terrace'))).toEqual(['Terrace']);
  });

  it('have their lowest on a chip, and the name where there is no price', () => {
    setup(pricesHall);
    const tree = draw(h(SeatLayerPriceLegend));
    expect(spoken(tree)).toEqual([
      'Stalls — €30+', 'Balcony — Free', 'Suites — €600', 'Whole suite — €9,000+', 'Loges — On request', 'Terrace', 'All prices',
    ]);
    expect(buttons(tree).map((chip) => texts(chip)))
      .toEqual([['€30+'], ['Free'], ['€600'], ['€9,000+'], ['On request'], ['Terrace'], ['All prices']]);
  });

  it.each([
    ['a row', () => h(SeatLayerPickerWidePriceList), 'Whole suite — €9,000–€12,000'],
    ['a chip', () => h(SeatLayerPriceLegend), 'Whole suite — €9,000+'],
  ])('narrow the map to the category with either line of it: %s', async (_name, element, label) => {
    setup(pricesHall);
    const tree = draw(element());
    await act(async () => { button(tree, label).props.onPress(); });
    expect(setCategoryFilter).toHaveBeenCalledWith(['suites'], true);
    scope.snapshot = { ...scope.snapshot, map: { ...scope.snapshot.map, categoryFilter: ['suites'] } };
    act(() => tree.update(element()));
    expect(buttons(tree).filter((node) => node.props.accessibilityState.selected).map((node) => node.props.accessibilityLabel))
      .toEqual([expect.stringMatching(/^Suites/), label]);
  });

  it('are measured again when an end or the suites change', () => {
    const signature = (more: object) => priceLegendMeasurementSignature(
      [{ key: 'a', label: 'A', priceMin: 30, ...more }], 'EUR', false, false, 'auto', 44, 12,
    );
    const onRequest = { label: 'Whole suite', beside: true, priceMin: null, priceMax: null, priceText: 'On request' };
    expect(new Set([
      signature({}), signature({ priceMax: 40 }), signature({ hasPrice: false }), signature({ wholeSuites: onRequest }),
    ]).size).toBe(4);
  });

  it('strike the price before an offer on the category’s own line only', () => {
    const onOffer = { name: 'Early bird', earlyBird: true, previousPrice: 700 };
    setup([category('suites', 'Suites', {
      priceMin: 600, priceMax: 600, onOffer, wholeSuites: wholeSuites({ beside: true, priceMin: 9000, priceMax: 9000 }),
    })]);
    const tree = draw(h(SeatLayerPickerWidePriceList));
    expect(spoken(tree)).toEqual(['Suites — €600, Early bird', 'Whole suite — €9,000']);
    expect(texts(button(tree, 'Suites — €600, Early bird'))).toEqual(['Suites', '€700', '€600']);
    expect(texts(button(tree, 'Whole suite — €9,000'))).toEqual(['Whole suite', '€9,000']);
  });

  it('name the categories only where everything is free', () => {
    const onOffer = { name: 'Early bird', earlyBird: true, previousPrice: 20 };
    setup([
      category('a', 'Stalls', { priceMin: 0, priceMax: 0, onOffer }), category('b', 'Balcony', { priceMin: 0, priceMax: 0 }),
      category('c', 'Press', { priceMin: 50, priceMax: 50, notForSale: true }),
    ]);
    expect(texts(draw(panel()).root)).toEqual(['Seat categories', 'Stalls', 'Balcony']);
    expect(spoken(draw(h(SeatLayerPriceLegend)))).toEqual(['Stalls', 'Balcony', 'All prices']);
    expect(seatLayerPickerAllFree(undefined)).toBe(false);
  });

  it('are written by an app that formats amounts, 0 included', () => {
    setup(pricesHall, (amount) => `${Math.round(amount)} pts`);
    expect(spoken(draw(h(SeatLayerPickerWidePriceList))).slice(0, 2)).toEqual(['Stalls — 30 pts–40 pts', 'Balcony — 0 pts']);
    expect(spoken(draw(h(SeatLayerPriceLegend))).slice(0, 2)).toEqual(['Stalls — 30 pts+', 'Balcony — 0 pts']);
    setup(pricesHall);
    expect(spoken(draw(h(SeatLayerPriceLegend, { moneyFormatter: (amount) => `${amount} pts` })))[1]).toBe('Balcony — 0 pts');
  });
});

describe('an amount of 0', () => {
  it('reads “Free” unless the app writes amounts itself', () => {
    const free = (amount: number, formatter?: SeatLayerPickerMoneyFormatter, report?: (error: unknown) => void) =>
      formatSeatLayerPickerMoney(amount, 'EUR', formatter, report, 'en', 'Free');
    expect(free(0)).toBe('Free');
    expect(free(0.5)).toBe('€0.50');
    expect(free(Number.NaN)).toBe('€0');
    expect(free(0, (amount) => `${amount} pts`)).toBe('0 pts');
    // A formatter that fails leaves the amount to the picker.
    const report = vi.fn();
    expect(free(0, () => ' ', report)).toBe('Free');
    expect(report).toHaveBeenCalledOnce();
  });
});
