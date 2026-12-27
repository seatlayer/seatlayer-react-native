import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', () => {
  const still = { start: (done?: (result: { finished: boolean }) => void) => done?.({ finished: true }), stop: () => {} };
  return {
    AccessibilityInfo: {
      addEventListener: () => ({ remove: () => {} }), announceForAccessibility: () => {}, isBoldTextEnabled: async () => false,
      isReduceMotionEnabled: async () => false, setAccessibilityFocus: () => {},
    },
    Animated: {
      View: 'Animated.View', Text: 'Animated.Text',
      Value: class { interpolate() { return 1; } setValue() {} stopAnimation() {} addListener() { return 1; } removeListener() {} },
      delay: () => still, loop: () => still, sequence: () => still, spring: () => still, timing: () => still,
    },
    Easing: { bezier: () => 'easing', linear: 'linear', out: () => 'out', inOut: () => 'inOut', ease: 'ease', cubic: 'cubic' },
    I18nManager: { isRTL: false }, Image: 'Image', LayoutAnimation: { configureNext: () => {} }, Modal: 'Modal',
    PanResponder: { create: () => ({ panHandlers: {} }) }, PixelRatio: { getFontScale: () => 1 }, Platform: { OS: 'ios' },
    Pressable: 'Pressable', ScrollView: 'ScrollView',
    StyleSheet: { create: <T,>(value: T) => value, flatten: (value: unknown) => Object.assign({}, ...[value].flat(9)), hairlineWidth: 1, absoluteFill: {}, absoluteFillObject: {} },
    Text: 'Text', TextInput: 'TextInput', View: 'View', findNodeHandle: () => 7,
    useWindowDimensions: () => ({ width: 390, height: 844 }),
  };
});

let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => scope }));

import { useSeatLayerCartBarSummary } from '../src/picker/cartBarWords';
import { decodeSeatLayerPickerCheckoutHandoff, decodeSeatLayerPickerSnapshot } from '../src/picker/decode';
import { SeatLayerCartList } from '../src/picker/SeatLayerCartList';
import { SeatLayerConfirmCard } from '../src/picker/SeatLayerConfirmCard';
import { SeatLayerPickerSeatConfirmation } from '../src/picker/SeatLayerPickerSeatConfirmation';
import { SeatLayerPickerWideSummary } from '../src/picker/SeatLayerPickerWideSummary';
import { SeatLayerPickerBookedOverlay } from '../src/picker/SeatLayerPickerStateOverlays';
import { rememberSeatLayerPickerCheckoutCount } from '../src/picker/suites';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { loneSeat, suiteEntry, suiteRef, suiteSeats, suiteSnapshot } from './fixtures/wholeSuite';

const h = React.createElement;
let sent: unknown[][];
let retap: ((seat: unknown) => void) | undefined;
let trees: ReactTestRenderer[];

function setup(input: Parameters<typeof suiteSnapshot>[0] = {}, pending = false): void {
  const snapshot = decodeSeatLayerPickerSnapshot(suiteSnapshot(input))!;
  sent = [];
  const answer = (name: string) => async (...args: unknown[]) => { sent.push([name, ...args]); };
  scope = {
    controller: {
      getSnapshot: () => scope.snapshot, getCheckoutHandoff: () => undefined, removeCartLine: answer('removeCartLine'),
      deselectObjects: answer('deselectObjects'), frameSeat: answer('frameSeat'), supportsFrameSeat: true,
      subscribeSeatRetap: (listener: (seat: unknown) => void) => { retap = listener; return () => { retap = undefined; }; },
      subscribeBooked: () => () => {}, getBookedHandoff: () => scope.booked,
      mapController: { isReady: true, supportsPickerCapability: () => true, supportsPickerCommand: () => true },
    },
    snapshot, sessionId: 1, isSessionActive: () => true, pendingSeat: pending ? snapshot.selection[0] : null, readOnly: false, isBusy: false, isReady: true,
    confirmedCountText: snapshot.cartCountText ?? null, clearError: () => {}, reportError: vi.fn(), setBusyAction: () => {}, emitHaptic: () => {},
    confirmPending: vi.fn(), cancelPending: vi.fn(async () => true), styles: {}, configuration: { event: 'ev' },
    resolvedTheme: resolveSeatLayerPickerTheme({ mode: 'light' } as never),
    formatMoney: (amount: number, currency: string) => `${currency} ${amount}`,
    strings: { locale: 'en', translate: (key: string, value?: any) => value?.values?.parts ?? (value?.count === undefined ? key : `${key} ${value.count}`) },
  };
}

function draw(element: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => { tree = create(element); });
  trees.push(tree);
  return tree;
}

const native = (tree: ReactTestRenderer, type: string): ReactTestInstance[] => tree.root.findAll((node) => (node.type as unknown) === type);
const words = (node: ReactTestInstance | string): string => typeof node === 'string' ? node : node.children.map(words).join('');
const texts = (tree: ReactTestRenderer): string[] => native(tree, 'Text').map(words).filter(Boolean);
const part = (tree: ReactTestRenderer, id: string): string => words(tree.root.findAll((node) => typeof node.type === 'string' && node.props.testID === id)[0]!);
const flat = (node: ReactTestInstance): Record<string, unknown> => Object.assign({}, ...[node.props.style].flat(9).filter(Boolean));
const button = (tree: ReactTestRenderer, label: string): ReactTestInstance =>
  native(tree, 'Pressable').find((node) => node.props.accessibilityLabel === label)!;

describe('a whole suite on screen', () => {
  beforeEach(() => { trees = []; });
  afterEach(() => act(() => trees.forEach((tree) => tree.unmount())));

  it('is one seat card, in the page’s words and at the page’s price', () => {
    setup({}, true);
    for (const Card of [SeatLayerConfirmCard, SeatLayerPickerSeatConfirmation]) {
      const tree = draw(h(Card as never));
      const said = texts(tree);
      expect(['seatLayerConfirmPlace', 'seatLayerConfirmTitle', 'seatLayerConfirmPrice', 'seatLayerConfirmPrimary'].map((id) => part(tree, id)))
        .toEqual(['Whole suite · 8 guests', 'Stalls D', 'EUR 600', 'Add suite']);
      expect(said).toEqual(expect.arrayContaining(['Rows D–E, seats 1–4', 'Private bar and parking']));
      // It is never one of a number of seats together.
      expect(tree.root.findAllByProps({ testID: 'seatLayerConfirmTogether' })).toHaveLength(0);
      expect(said.indexOf('Rows D–E, seats 1–4')).toBeLessThan(said.indexOf('Private bar and parking'));
      expect(said.join('|')).not.toMatch(/EUR 70|EUR 560|D-1|seatWord|rowWord/);
      expect(native(tree, 'Image').filter((image) => String(image.props.testID).startsWith('seatLayerSeatIcon'))).toHaveLength(0);
    }
  });

  it('is the same one card inside the 3D venue', () => {
    setup({}, true);
    scope.snapshot = { ...scope.snapshot, map: { ...scope.snapshot.map, buyerView: 'venue3d' } };
    const tree = draw(h(SeatLayerConfirmCard));
    expect(texts(tree)).toEqual(expect.arrayContaining(['Whole suite · 8 guests', 'Stalls D', 'EUR 600', 'Private bar and parking', 'Add suite']));
    expect(tree.root.findAllByProps({ testID: 'seatLayerConfirm3dSquare' })).toHaveLength(0);
  });

  it('is counted and priced over the wide panel’s button', () => {
    setup();
    scope.styles = { peekSummaryText: { letterSpacing: 2 } };
    const summary = draw(h(SeatLayerPickerWideSummary)).root.findAll((node) => node.props.testID === 'seatlayer-wide-summary' && (node.type as unknown) === 'View')[0]!;
    const drawn = summary.findAll((node) => (node.type as unknown) === 'Text');
    expect(summary.props).toMatchObject({ accessible: true, accessibilityLiveRegion: 'polite' });
    let said: ReturnType<typeof useSeatLayerCartBarSummary> | undefined;
    const Read = () => { said = useSeatLayerCartBarSummary(); return null; };
    draw(h(Read));
    expect(said!.total).not.toBe('');
    expect(drawn.map((node) => node.props.children)).toEqual([said!.first, said!.total]);
    expect(summary.props.accessibilityLabel).toBe(said!.spoken);
    expect([drawn[0]!.props.style].flat(3)).toContainEqual({ letterSpacing: 2 });
    // An empty cart says so and has no price; a sale that is over has its own statement.
    scope.snapshot = { ...scope.snapshot, selection: [], cartLines: [], ticketCount: 0, cartTotal: 0, cartCountText: undefined };
    scope.confirmedCountText = null;
    expect(texts(draw(h(SeatLayerPickerWideSummary)))).toEqual(['noSeatsSelected']);
    scope.snapshot = { ...scope.snapshot, event: { ...scope.snapshot.event, salesClosed: true } };
    expect(texts(draw(h(SeatLayerPickerWideSummary)))).toEqual([]);
  });

  it('prints its answer whole, however narrow the card', () => {
    setup({}, true);
    const tree = draw(h(SeatLayerPickerSeatConfirmation as never));
    const answers = () => native(tree, 'View').find((node) => node.props.testID === 'seatConfirmationAnswers')!;
    for (const width of [100, 420]) {
      act(() => answers().props.onLayout({ nativeEvent: { layout: { width, height: 60 } } }));
      const [word, ...more] = answers().findAll((node) => (node.type as unknown) === 'Pressable').map((node) => node.findByType('Text' as never));
      expect(more).toEqual([]);
      expect(words(word!)).toBe('Add suite');
      expect(word!.props.numberOfLines).toBeUndefined();
      expect(word!.props.adjustsFontSizeToFit).toBeUndefined();
    }
  });

  it('answers with one word for all of its seats', async () => {
    setup({}, true);
    const tree = draw(h(SeatLayerConfirmCard));
    await act(async () => { button(tree, 'Add suite').props.onPress(); });
    expect(scope.confirmPending).toHaveBeenCalledTimes(1);
    const again = draw(h(SeatLayerConfirmCard));
    await act(async () => { button(again, 'cancel').props.onPress(); });
    expect(scope.cancelPending).toHaveBeenCalledTimes(1);
  });

  it('has no price and no notes until the page describes it', () => {
    setup({ suites: [] }, true);
    const said = texts(draw(h(SeatLayerConfirmCard)));
    expect(said).toEqual(expect.arrayContaining(['Stalls · guestsWord 8', 'Stalls D', 'select']));
    expect(said.join('|')).not.toMatch(/EUR/);
  });

  it('leaves out what the page left out', () => {
    setup({ suites: [{ ...suiteEntry, placeText: null, includedText: null }] }, true);
    expect(draw(h(SeatLayerConfirmCard)).root.findAllByProps({ testID: 'seatLayerConfirmSeatNotes' })).toHaveLength(0);
  });

  // Deselecting never releases a hold: a held suite would stay paid for.
  it.each([
    ['chosen', {}],
    ['held', { active: true, expiresAt: 1_900_000_000_000, ownership: 'host' }],
  ])('asks to give a %s suite back by the way of one cart line', async (_state, hold) => {
    setup({ hold });
    const told: [string, string[] | undefined][] = [];
    const tree = draw(h(SeatLayerConfirmCard, {
      onAction: ({ action, removed }) => { told.push([action, removed?.map((seat) => seat.label)]); },
    }));
    act(() => retap!(scope.snapshot.selection[2]));
    expect(texts(tree)).toEqual(expect.arrayContaining(['Whole suite · 8 guests', 'Stalls D', 'EUR 600', 'Remove suite']));
    // The same quiet answer as for a seat.
    expect(flat(tree.root.findAll((node) => (node.type as unknown) === 'Pressable' && node.props.testID === 'seatLayerConfirmPrimary')[0]!).backgroundColor)
      .not.toBe(scope.resolvedTheme.colors.error);
    await act(async () => { button(tree, 'Remove suite').props.onPress(); });
    expect(sent.filter(([name]) => name !== 'frameSeat')).toEqual([['removeCartLine', 'D-3']]);
    expect(told.map(([action, removed]) => [action, removed?.slice().sort()])).toEqual([['confirm', suiteEntry.labels]]);
  });

  it('is one cart card where its first line stood', () => {
    setup({ seats: [loneSeat, ...suiteSeats], countText: '1 suite · 2 tickets' });
    const tree = draw(h(SeatLayerCartList));
    const faces = tree.root.findAll((node) => (node.type as unknown) === 'Pressable' && node.props.testID === 'seatlayer-cart-card-face');
    expect(faces.map((face) => face.props.accessibilityLabel)).toEqual([
      'Stalls, Arena A · rowWord A · seatWord 7, EUR 70',
      'Stalls D · 8 guests · Whole suite · Rows D–E, seats 1–4, EUR 600',
    ]);
    expect(texts(tree)).toEqual(expect.arrayContaining(['Stalls D\u00a0· 8 guests\u00a0· Whole suite', 'Rows D–E, seats 1–4', 'EUR\u00a0600']));
    act(() => faces[1]!.props.onPress());
    expect(sent[0]?.slice(0, 2)).toEqual(['frameSeat', 'r3:0']);
  });

  it('is removed with one command, and faded whole until it is gone', async () => {
    setup();
    let done!: () => void;
    scope.controller.removeCartLine = (label: string) => { sent.push(['removeCartLine', label]); return new Promise<void>((resolve) => { done = resolve; }); };
    const removed: string[] = [];
    const tree = draw(h(SeatLayerCartList, { onSeatRemoved: (line) => { removed.push(line.label); } }));
    const cross = () => button(tree, 'Remove suite Stalls D');
    await act(async () => { cross().props.onPress(); cross().props.onPress(); });
    expect(sent).toEqual([['removeCartLine', 'D-1']]);
    expect(cross().props.disabled).toBe(true);
    await act(async () => { done(); });
    expect(sent).toHaveLength(1);
    expect(removed).toEqual(suiteEntry.labels);
  });

  it('is counted in the page’s words and named once under the count', () => {
    let summary!: ReturnType<typeof useSeatLayerCartBarSummary>;
    const Probe = () => { summary = useSeatLayerCartBarSummary(); return null; };
    setup();
    draw(h(Probe));
    expect(summary).toMatchObject({ first: '1 suite · 8 guests', total: 'EUR 600', second: 'Stalls D' });
    // While its card asks, it is not in the cart.
    setup({}, true);
    scope.confirmedCountText = null;
    draw(h(Probe));
    expect(summary).toMatchObject({ first: 'noSeatsSelected', total: '', second: '' });
    setup({ seats: [loneSeat], suites: [], countText: null });
    draw(h(Probe));
    expect(summary).toMatchObject({ first: 'ticketCount 1', total: 'EUR 70', second: 'Arena A · A-7' });
  });

  it('is one name, and the page’s count, on the booked screen', () => {
    setup();
    scope.booked = decodeSeatLayerPickerCheckoutHandoff({
      holdId: 'h_1', expiresAt: 5, currency: 'EUR',
      lineItems: suiteEntry.labels.map((label) => ({ label, unitPrice: 75, currency: 'EUR', quantity: 1, suite: suiteRef })),
    });
    rememberSeatLayerPickerCheckoutCount(scope.booked, '1 suite · 8 guests');
    const said = texts(draw(h(SeatLayerPickerBookedOverlay)));
    expect(said).toContain('1 suite · 8 guests confirmedAndOnWay');
    expect(said.filter((text) => text === 'Stalls D')).toHaveLength(1);
    expect(said.join('|')).not.toContain('D-1');
  });
});
