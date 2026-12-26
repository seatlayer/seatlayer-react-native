import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const announced: string[] = [];
/** Every height an animated value was put at. */
const stood: number[] = [];
vi.mock('react-native', () => {
  const still = { start: () => {}, stop: () => {} };
  return {
    AccessibilityInfo: {
      addEventListener: () => ({ remove: () => {} }), announceForAccessibility: (text: string) => { announced.push(text); },
      isBoldTextEnabled: async () => false, isReduceMotionEnabled: async () => false, setAccessibilityFocus: () => {},
    },
    ActivityIndicator: 'ActivityIndicator',
    Animated: {
      View: 'Animated.View', Text: 'Animated.Text',
      Value: class { interpolate() { return 1; } setValue(value: number) { stood.push(value); } stopAnimation() {} addListener() { return 1; } removeListener() {} },
      delay: () => still, loop: () => still, sequence: () => still, spring: () => still, timing: () => still,
    },
    Easing: { bezier: () => 'easing', linear: 'linear', out: () => 'out', inOut: () => 'inOut', ease: 'ease', cubic: 'cubic' },
    I18nManager: { isRTL: false }, Image: 'Image', LayoutAnimation: { configureNext: () => {} }, Linking: {}, Modal: 'Modal',
    PanResponder: { create: () => ({ panHandlers: {} }) }, PixelRatio: { getFontScale: () => 1 }, Platform: { OS: 'ios' },
    Pressable: 'Pressable', ScrollView: 'ScrollView',
    StyleSheet: { create: <T,>(value: T) => value, flatten: (value: unknown) => Object.assign({}, ...[value].flat(9)), hairlineWidth: 1, absoluteFill: {}, absoluteFillObject: {} },
    Text: 'Text', TextInput: 'TextInput', View: 'View', findNodeHandle: () => 7,
    useWindowDimensions: () => ({ width: 390, height: 844 }),
  };
});

let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => scope }));

import { decodeSeatLayerPickerSnapshot } from '../src/picker/decode';
import { SeatLayerCartList } from '../src/picker/SeatLayerCartList';
import { SeatLayerCartSheet } from '../src/picker/SeatLayerCartSheet';
import { SeatLayerConfirmCard } from '../src/picker/SeatLayerConfirmCard';
import { seatLayerPickerContrastRatio } from '../src/picker/confirmCardIdentity';
import { SeatLayerPickerOfferBanner } from '../src/picker/SeatLayerPickerOfferBanner';
import { SeatLayerPickerWidePanel } from '../src/picker/SeatLayerPickerWidePanel';
import { SeatLayerPickerWidePriceList } from '../src/picker/SeatLayerPickerWidePriceList';
import { priceLegendMeasurementSignature, SeatLayerPriceLegend } from '../src/picker/SeatLayerPriceLegend';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatLayerPickerUiGlyphMasks } from '../src/picker/uiGlyphMasks.g';
import { earlyBird, offerSnapshot, typesOffer } from './fixtures/ticketOffer';

const h = React.createElement;
const spoken = 'Current ticket offer, Early bird, €60 · 12 available · 2d 5h left';
let trees: ReactTestRenderer[];

function setup(input: Parameters<typeof offerSnapshot>[0] = {}, more: Record<string, unknown> = {}): void {
  const snapshot = decodeSeatLayerPickerSnapshot(offerSnapshot(input))!;
  scope = {
    controller: {
      getSnapshot: () => scope.snapshot, getCheckoutHandoff: () => undefined, getBookedHandoff: () => undefined,
      subscribeSeatRetap: () => () => {}, subscribeBooked: () => () => {}, getConnection: () => null, subscribeConnection: () => () => {},
      getLine: () => null, getLineJoining: () => false, subscribeLine: () => () => {},
      mapController: { isReady: true, supportsPickerCapability: () => true, supportsPickerCommand: () => true },
    },
    snapshot, sessionId: 1, isSessionActive: () => true, pendingSeat: null, readOnly: false, isBusy: false, isReady: true,
    confirmedCountText: null, isHoldLapseBusy: false, holdLapse: undefined, holdLapsed: false,
    clearError: () => {}, reportError: vi.fn(), setBusyAction: () => {}, emitHaptic: () => {},
    presentation: { prompt: null, sheet: 'expanded' }, claimPrompt: () => undefined,
    claimViewportInsetBand: () => ({ set: () => {}, remove: () => {} }),
    styles: {}, configuration: { event: 'night' }, pricing: { formatter: (amount: number) => `€${amount}` },
    resolvedTheme: resolveSeatLayerPickerTheme({ themeMode: 'light' }),
    formatMoney: (amount: number) => `€${amount}`,
    strings: { locale: 'en', translate: (key: string, value?: any) => value?.values?.parts ?? (value?.count === undefined ? key : `${key} ${value.count}`) },
    ...more,
  };
}

function draw(element: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => { tree = create(element); });
  trees.push(tree);
  return tree;
}

type Drawn = ReactTestRenderer | ReactTestInstance;
const nodes = (tree: Drawn, type: string, id?: string): ReactTestInstance[] => ('root' in tree ? tree.root : tree)
  .findAll((node) => (node.type as unknown) === type && (id === undefined || node.props.testID === id));
const words = (node: ReactTestInstance | string): string => typeof node === 'string' ? node : node.children.map(words).join('');
const texts = (tree: Drawn): string[] => nodes(tree, 'Text').map(words).filter(Boolean);
const text = (tree: Drawn, said: string): ReactTestInstance => nodes(tree, 'Text').find((node) => words(node) === said)!;
const flat = (style: unknown): Record<string, any> => Object.assign({}, ...[style].flat(9).filter(Boolean));
const marks = (tree: Drawn): string[] => nodes(tree, 'Image').map((image) => String(image.props.testID))
  .filter((id) => id.startsWith('seatlayer-offer-mark'));
const pressed = (tree: Drawn, label: string | RegExp): ReactTestInstance => nodes(tree, 'Pressable')
  .find((node) => typeof label === 'string' ? node.props.accessibilityLabel === label : label.test(String(node.props.accessibilityLabel)))!;

beforeEach(() => { trees = []; announced.length = 0; });
afterEach(() => act(() => trees.forEach((tree) => tree.unmount())));

describe('the banner of a ticket offer', () => {
  const banner = () => h(SeatLayerPickerOfferBanner);

  it('says the page’s words, in one sentence for a screen reader', () => {
    setup({ offer: earlyBird });
    const tree = draw(banner());
    expect(texts(tree)).toEqual(['Current ticket offer', 'Early bird', earlyBird.line]);
    expect(marks(tree)).toEqual(['seatlayer-offer-mark-early-bird']);
    expect(nodes(tree, 'View', 'seatlayer-offer-words')[0]!.props).toMatchObject({ accessible: true, accessibilityLabel: spoken });
  });

  it('opens how the offer works, and stays open when the next minute lands', () => {
    setup({ offer: earlyBird });
    const tree = draw(banner());
    const info = () => pressed(tree, earlyBird.detailLabel);
    expect(info().props).toMatchObject({ accessibilityRole: 'button', accessibilityState: { expanded: false } });
    expect(flat(info().props.style({ pressed: false }))).toMatchObject({ height: 44, width: 44 });
    act(() => info().props.onPress());
    expect(texts(tree)).toContain(earlyBird.detail);
    expect(info().props.accessibilityState).toEqual({ expanded: true });
    setup({ offer: { ...earlyBird, line: '€60 · 1m left' }, revision: 2 });
    act(() => tree.update(banner()));
    expect(texts(tree)).toEqual(['Current ticket offer', 'Early bird', '€60 · 1m left', earlyBird.detail]);
    // A minute is no news to a screen reader.
    expect(announced).toEqual([]);
    expect(tree.root.findAll((node) => node.props.accessibilityLiveRegion !== undefined)).toHaveLength(0);
    act(() => info().props.onPress());
    expect(texts(tree)).not.toContain(earlyBird.detail);
    setup({ revision: 3 });
    act(() => tree.update(banner()));
    expect(tree.toJSON()).toBeNull();
  });

  it('says the name and the end only of an offer on ticket types', () => {
    setup({ offer: typesOffer });
    const tree = draw(banner());
    expect(texts(tree)).toEqual(['Members week', '2d 5h left']);
    expect(marks(tree)).toEqual(['seatlayer-offer-mark']);
    expect(nodes(tree, 'Pressable')).toHaveLength(0);
    expect(nodes(tree, 'View', 'seatlayer-offer-words')[0]!.props.accessibilityLabel).toBe('Members week, 2d 5h left');
  });

  it('leaves out a line and an “i” the page left out', () => {
    setup({ offer: { ...earlyBird, line: '', detail: null as never } });
    const tree = draw(banner());
    expect(texts(tree)).toEqual(['Current ticket offer', 'Early bird']);
    expect(nodes(tree, 'Pressable')).toHaveLength(0);
  });

  it.each(['light', 'dark'] as const)('is gold for an early bird and the accent for another, readable on %s', (themeMode) => {
    for (const accent of ['#0060F0', '#FFE86B', '#0B1A4A']) {
      const resolvedTheme = resolveSeatLayerPickerTheme({ themeMode, organizerBranding: { accent } } as never);
      const paint = (offer: typeof earlyBird) => {
        setup({ offer }, { resolvedTheme });
        const tree = draw(banner());
        const ground = flat(nodes(tree, 'View', 'seatlayer-offer-banner')[0]!.props.style);
        const kicker = flat(text(tree, 'Current ticket offer').props.style).color;
        expect(seatLayerPickerContrastRatio(kicker, ground.backgroundColor)).toBeGreaterThanOrEqual(4.5);
        expect(ground.borderRadius).toBe(seatLayerPickerTokens.radius.peekButton);
        return ground.backgroundColor;
      };
      expect(paint(earlyBird)).not.toBe(paint({ ...earlyBird, earlyBird: false }));
    }
    setup({ offer: earlyBird }, { resolvedTheme: resolveSeatLayerPickerTheme({ themeMode }) });
    // The middle of the two golds.
    const image = nodes(draw(banner()), 'Image')[0]!;
    expect(flat(image.props.style).tintColor).toBe('rgb(251, 144, 1)');
    expect(image.props.source.uri).toContain(seatLayerPickerUiGlyphMasks.earlyBird);
  });
});

describe('a ticket offer on the phone', () => {
  const sheet = (expanded: boolean) => h(SeatLayerCartSheet, {
    bestSeats: null, cartList: h(SeatLayerCartList), checkoutBar: null, expanded, onCheckout: () => {}, onExpandedChanged: () => {},
  } as never);
  const room = (tree: ReactTestRenderer) => nodes(tree, 'View', 'seatlayer-cart-offer')[0]!;

  it('is the first thing in the open cart, and out of reach while it is shut', () => {
    setup({ offer: earlyBird, ticket: true });
    const tree = draw(sheet(true));
    expect(nodes(tree, 'ScrollView')[0]!.findAll((node) => (node.type as unknown) === 'View')[0]!.props.testID).toBe('seatlayer-cart-offer');
    expect(texts(room(tree))).toEqual(['Current ticket offer', 'Early bird', earlyBird.line]);
    expect(room(tree).props).toMatchObject({ accessibilityElementsHidden: false, importantForAccessibility: 'auto', pointerEvents: 'auto' });
    const shut = draw(sheet(false));
    expect(room(shut).props).toMatchObject({
      accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', pointerEvents: 'none',
    });
  });

  it('makes the open sheet as much taller as the banner is, over a full list too', () => {
    const height = (banner: number): number => {
      stood.length = 0;
      setup({ offer: earlyBird, ticket: true });
      const tree = draw(sheet(true));
      const layout = (node: ReactTestInstance, tall: number) =>
        act(() => { node.props.onLayout({ nativeEvent: { layout: { height: tall } } }); });
      layout(room(tree), banner);
      layout(room(tree).parent!.findAll((node) => (node.type as unknown) === 'View' && node.props.onLayout !== undefined)[1]!, 900);
      return Math.max(...stood);
    };
    expect(height(80) - height(0)).toBe(80);
  });

  it('takes no room on an event without one', () => {
    setup({ ticket: true });
    const tree = draw(sheet(true));
    expect(texts(room(tree))).toEqual([]);
    expect(nodes(room(tree), 'View')).toHaveLength(1);
    expect(room(tree).props.style).toBeUndefined();
  });

  it('strikes the price before on its chip, and is read out with it', () => {
    setup({ offer: earlyBird });
    const tree = draw(h(SeatLayerPriceLegend));
    const chip = pressed(tree, 'Standard — €60, Early bird');
    expect(texts(chip)).toEqual(['€75', '€60']);
    expect(flat(text(chip, '€75').props.style).textDecorationLine).toBe('line-through');
    expect(flat(text(chip, '€60').props.style).textDecorationLine).toBeUndefined();
    expect(texts(pressed(tree, 'Balcony — €40'))).toEqual(['€40']);
  });

  it('strikes nothing where only ticket types are on offer, and where nothing is left', () => {
    setup({ offer: typesOffer });
    expect(texts(pressed(draw(h(SeatLayerPriceLegend)), 'Standard — €60, Members week'))).toEqual(['€60']);
    setup({ offer: earlyBird, soldOut: true });
    expect(texts(pressed(draw(h(SeatLayerPriceLegend)), 'Standard — €60, Early bird, soldOutTitle'))).toEqual(['€60']);
  });

  it('is measured again when the price before comes or goes', () => {
    const signature = (previousPrice: number | null | undefined) => priceLegendMeasurementSignature(
      [{ key: 'a', label: 'A', priceMin: 60, ...(previousPrice === undefined ? {} : { onOffer: { previousPrice } }) }], 'EUR', false, false, 'auto', 44, 12,
    );
    expect(signature(75)).not.toBe(signature(undefined));
    expect(signature(75)).not.toBe(signature(80));
  });

  it('marks its ticket in the cart, and is read out before the price', () => {
    setup({ offer: earlyBird, ticket: true });
    const tree = draw(h(SeatLayerCartList));
    expect(marks(tree)).toEqual(['seatlayer-offer-mark-early-bird']);
    expect(pressed(tree, /Stalls/).props.accessibilityLabel).toBe('Standard, Stalls · rowWord A · seatWord 1 · Adult, Early bird, €60');
    setup({ ticket: true });
    const plain = draw(h(SeatLayerCartList));
    expect(marks(plain)).toEqual([]);
    expect(pressed(plain, /Stalls/).props.accessibilityLabel).toBe('Standard, Stalls · rowWord A · seatWord 1 · Adult, €60');
  });

  it('is named on its ticket type on the seat card', () => {
    setup({ offer: typesOffer, ticket: true });
    scope.pendingSeat = scope.snapshot.selection[0];
    const tree = draw(h(SeatLayerConfirmCard));
    const rows = nodes(tree, 'Pressable').filter((node) => node.props.accessibilityRole === 'radio');
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual(['Adult · Members week · €60', 'Child · €30']);
    expect(rows.map((row) => nodes(row, 'View', 'seatlayer-offer-badge').length)).toEqual([1, 0]);
    expect(texts(rows[0]!)).toEqual(['Adult', 'Members week', '€60']);
  });
});

describe('a ticket offer beside the map', () => {
  const panel = () => h(SeatLayerPickerWidePanel, {
    actionError: null, bestAvailable: null, cartList: null, checkout: null, floors: null, holdLapse: null,
    legend: h(SeatLayerPickerWidePriceList), loading: false, sections: null, tickets: false, width: 360,
  });

  it('stands over the prices, and marks the price it sets', () => {
    setup({ offer: earlyBird });
    const tree = draw(panel());
    const said = texts(tree);
    expect(said.slice(0, 4)).toEqual(['Current ticket offer', 'Early bird', earlyBird.line, 'ticketPrices']);
    const row = pressed(tree, 'Standard — €60, Early bird');
    expect(texts(row)).toEqual(['Standard', '€75', '€60']);
    expect(marks(row)).toEqual(['seatlayer-offer-mark-early-bird']);
    expect(flat(text(row, '€75').props.style)).toMatchObject({ fontSize: 11, textDecorationLine: 'line-through' });
    expect(texts(pressed(tree, 'Balcony — €40'))).toEqual(['Balcony', '€40']);
  });

  it('leaves a sold-out price its one line through', () => {
    setup({ offer: earlyBird, soldOut: true });
    const row = pressed(draw(panel()), 'Standard — €60, Early bird, soldOutTitle');
    expect(texts(row)).toEqual(['Standard', '€60']);
    expect(marks(row)).toEqual([]);
  });

  it('changes nothing on an event without one', () => {
    setup();
    const tree = draw(panel());
    expect(texts(tree)[0]).toBe('ticketPrices');
    expect(marks(tree)).toEqual([]);
    expect(texts(pressed(tree, 'Standard — €60'))).toEqual(['Standard', '€60']);
  });
});
