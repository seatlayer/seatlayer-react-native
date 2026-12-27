import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const announced: string[] = [];
vi.mock('react-native', () => {
  const still = { start: () => {}, stop: () => {} };
  return {
    AccessibilityInfo: {
      addEventListener: () => ({ remove: () => {} }), announceForAccessibility: (text: string) => { announced.push(text); },
      isBoldTextEnabled: async () => false, isReduceMotionEnabled: async () => false,
    },
    ActivityIndicator: 'ActivityIndicator',
    Animated: {
      View: 'Animated.View', Text: 'Animated.Text',
      Value: class { interpolate() { return 1; } setValue() {} stopAnimation() {} addListener() { return 1; } removeListener() {} },
      delay: () => still, loop: () => still, sequence: () => still, spring: () => still, timing: () => still,
    },
    Easing: { bezier: () => 'easing', linear: 'linear', out: () => 'out', cubic: 'cubic' },
    I18nManager: { isRTL: false }, Image: 'Image', LayoutAnimation: { configureNext: () => {} }, Linking: {}, Modal: 'Modal',
    PanResponder: { create: () => ({ panHandlers: {} }) }, PixelRatio: { getFontScale: () => 1 }, Platform: { OS: 'ios' },
    Pressable: 'Pressable', ScrollView: 'ScrollView',
    StyleSheet: { create: <T,>(value: T) => value, flatten: (value: unknown) => Object.assign({}, ...[value].flat(9)), hairlineWidth: 1, absoluteFill: {}, absoluteFillObject: {} },
    Text: 'Text', TextInput: 'TextInput', View: 'View',
    useWindowDimensions: () => ({ width: 390, height: 844 }),
  };
});

/** How often each part of the picker was drawn, by the part that read the scope. */
const drawn = new Map<string, number>();
let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({
  useSeatLayerPickerScope: () => {
    const caller = /at (?:Module\.)?(\w+)/.exec(new Error().stack?.split('\n')[2] ?? '')?.[1] ?? '?';
    drawn.set(caller, (drawn.get(caller) ?? 0) + 1);
    return scope;
  },
  SeatLayerPickerScopeReprovider: ({ children }: { children?: React.ReactNode }) => children,
}));

import { decodeSeatLayerPickerSnapshot } from '../src/picker/decode';
import { SeatLayerPickerHeader } from '../src/picker/header';
import { seatLayerPickerSnapshotSchema } from '../src/picker/models';
import { SeatLayerBookButton, SeatLayerCartSheet } from '../src/picker/SeatLayerCartSheet';
import { SeatLayerCartList } from '../src/picker/SeatLayerCartList';
import { SeatLayerPickerSalesClosedStatement } from '../src/picker/SeatLayerPickerAccessPanel';
import { SeatLayerPickerLineNote } from '../src/picker/SeatLayerPickerLineNote';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { decodeSeatLayerWaitingLine, SeatLayerWaitingLineStore } from '../src/picker/waitingLine';

const h = React.createElement;
const now = 1_798_000_000_000;
const note = { heading: 'Tickets go on sale today at 5:15 PM', sentence: 'Keep this page open. It opens by itself.' };
let store: SeatLayerWaitingLineStore;
let joins: Array<(joined: boolean) => void>;
let trees: ReactTestRenderer[] = [];

function snapshotOf(more: Record<string, unknown> = {}) {
  return decodeSeatLayerPickerSnapshot({
    schema: seatLayerPickerSnapshotSchema, sessionId: 's', revision: 1,
    event: { key: 'ev', name: 'Night at the Grand', currency: 'EUR' }, branding: {}, catalog: {}, map: {},
    selection: { seats: [] },
    cart: { items: [{ lineKey: 'C-6', label: 'C-6', objectId: 'C-6', objectType: 'seat', unitPrice: 75, currency: 'EUR', quantity: 1 }] },
    hold: {}, access: {}, ...more,
  })!;
}

function setup(more: Record<string, unknown> = {}): void {
  const snapshot = snapshotOf(more);
  store = new SeatLayerWaitingLineStore();
  joins = [];
  scope = {
    controller: {
      getSnapshot: () => scope.snapshot, getLine: () => store.line, getLineJoining: () => store.joining, subscribeLine: store.subscribe,
      supportsJoinLine: true,
      joinLine: vi.fn(() => { store.setJoining(true); return new Promise((resolve) => { joins.push(resolve as never); }); }),
      checkout: vi.fn(), getConnection: () => null, subscribeConnection: () => () => {},
      mapController: { isReady: true, supportsPickerCapability: () => true, supportsPickerCommand: () => true },
    },
    snapshot, sessionId: 1, isSessionActive: () => true, pendingSeat: null, readOnly: false, isBusy: false, isReady: true,
    isHoldLapseBusy: false, holdLapse: undefined, holdLapsed: false, clearError: vi.fn(), reportError: vi.fn(),
    presentation: { prompt: null, sheet: 'expanded' }, claimPrompt: () => undefined,
    claimViewportInsetBand: () => ({ set: () => {}, remove: () => {} }),
    resolvedTheme: resolveSeatLayerPickerTheme({ mode: 'light' } as never),
    styles: {}, formatMoney: (amount: number) => `€${amount}`,
    strings: { locale: 'en', translate: (key: string, value?: any) => value?.values?.clock ?? (value?.count === undefined ? key : `${key} ${value.count}`) },
  };
}

function say(line: unknown): void {
  act(() => store.accept(decodeSeatLayerWaitingLine(line)));
}

function draw(...parts: React.ReactElement[]): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => { tree = create(h(React.Fragment, null, ...parts)); });
  trees.push(tree);
  return tree;
}

const texts = (tree: ReactTestRenderer): string[] => tree.root.findAll((node) => (node.type as unknown) === 'Text')
  .map((node) => [node.props.children].flat(3).join('')).filter(Boolean);
const checkout = (tree: ReactTestRenderer): ReactTestInstance =>
  tree.root.findAll((node) => (node.type as unknown) === 'Pressable' && /checkout/.test(String(node.props.testID)))[0] ??
  tree.root.findAll((node) => (node.type as unknown) === 'Pressable')[0]!;
const flat = (style: unknown): Record<string, unknown> => Object.assign({}, ...[style].flat(9));

describe('the waiting line on the picker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    drawn.clear();
    announced.length = 0;
    trees = [];
    setup();
  });
  afterEach(() => {
    act(() => trees.forEach((tree) => tree.unmount()));
    vi.useRealTimers();
  });

  it('puts the page’s words on the button, with the way come so far under them', () => {
    store.accept(decodeSeatLayerWaitingLine({ button: { words: '130 ahead of you', fill: 59, joins: false } }));
    const tree = draw(h(SeatLayerBookButton, { onCheckout: () => {} }));
    const button = checkout(tree);
    expect(button.props.accessibilityLabel).toBe('130 ahead of you');
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    expect(flat(tree.root.findByProps({ testID: 'seatlayer-line-fill' }).props.style)).toMatchObject({ start: 0, width: '59%' });
    const ink = (words: string) => flat(tree.root.findAll((node) => (node.type as unknown) === 'Text' && node.props.children === words)[0]!.props.style).color;
    // The muted ink is too faint over the painted part.
    expect(ink('130 ahead of you')).toBe(scope.resolvedTheme.colors.text);
    say({ button: { words: '320 ahead of you', fill: null, joins: false } });
    expect(tree.root.findAllByProps({ testID: 'seatlayer-line-fill' })).toHaveLength(0);
    expect(ink('320 ahead of you')).toBe(scope.resolvedTheme.colors.mutedText);
  });

  it('sends one join for two quick presses and no checkout, and says why it was refused', async () => {
    store.accept(decodeSeatLayerWaitingLine({ button: { words: 'Join the line', fill: null, joins: true } }));
    const tree = draw(h(SeatLayerBookButton, { onCheckout: () => {} }));
    const { onPress } = checkout(tree).props;
    act(() => { onPress(); onPress(); });
    expect(scope.controller.joinLine).toHaveBeenCalledTimes(1);
    expect(scope.controller.checkout).not.toHaveBeenCalled();
    expect(checkout(tree).props.accessibilityState).toMatchObject({ disabled: true });
    act(() => store.setJoining(false));
    const refusal = new Error('busy');
    scope.controller.joinLine.mockImplementationOnce(() => Promise.reject(refusal));
    await act(async () => { checkout(tree).props.onPress(); });
    expect(scope.reportError).toHaveBeenCalledWith(refusal);
    expect(scope.controller.joinLine).toHaveBeenCalledTimes(2);
  });

  it('stands the note above the cart, says it once, and no longer calls the sale closed', () => {
    setup({ event: { key: 'ev', currency: 'EUR', salesClosed: true } });
    const parts = [h(SeatLayerPickerHeader, { key: 'h' }), h(SeatLayerPickerLineNote, { key: 'n' }), h(SeatLayerPickerSalesClosedStatement, { key: 's' })];
    const closed = draw(...parts);
    expect(texts(closed)).toContain('salesClosedPill');
    expect(texts(closed)).toContain('salesClosedCopy');
    store.accept(decodeSeatLayerWaitingLine({ button: { words: 'Opens in 0:09', fill: null, joins: false }, note }));
    const tree = draw(...parts);
    expect(texts(tree)).toEqual(expect.arrayContaining([note.heading, note.sentence]));
    expect(texts(tree).join()).not.toMatch(/salesClosed/);
    say({ button: { words: 'Opens in 0:08', fill: null, joins: false }, note });
    say({ button: { words: 'Opens in 0:07', fill: null, joins: false }, note: { ...note, sentence: 'Soon.' } });
    // `closed` heard it appear as well.
    expect(announced.filter((text) => text.startsWith(note.heading))).toEqual(Array(2).fill(`${note.heading}. ${note.sentence}`));
  });

  it('has its header, with the way out, before the page has said what it supports', () => {
    const native = { ...scope.controller.mapController, supportsPickerCapability: () => false, supportsPickerCommand: () => false };
    scope = { ...scope, controller: { ...scope.controller, mapController: { ...native, isReady: false } }, isReady: false };
    const onClose = vi.fn();
    const tree = draw(h(SeatLayerPickerHeader, { onClose }));
    act(() => { tree.root.findAll((node) => (node.type as unknown) === 'Pressable')[0]!.props.onPress(); });
    expect(onClose).toHaveBeenCalledTimes(1);
    // An old page that draws a header of its own keeps it.
    scope = { ...scope, controller: { ...scope.controller, mapController: native }, isReady: true };
    act(() => tree.update(h(SeatLayerPickerHeader, { onClose })));
    expect(tree.toJSON()).toBeNull();
  });

  it('counts the turn in the pill, and the hold once there is one', () => {
    store.accept(decodeSeatLayerWaitingLine({ turn: { words: 'Your turn', endsAt: now + 598_000 } }));
    const tree = draw(h(SeatLayerPickerHeader, { clock: Date.now }));
    expect(texts(tree)).toEqual(expect.arrayContaining(['Your turn', '09:58']));
    const pill = () => tree.root.findAll((node) => node.props.testID === 'seatlayer-hold-countdown' && node.props.accessibilityLabel !== undefined)[0]!;
    expect(pill().props.accessibilityLabel).toBe('Your turn, holdMinutesLeft 10');
    scope = { ...scope, snapshot: snapshotOf({ hold: { active: true, owner: 'picker', expiresAt: now + 900_000 } }) };
    act(() => tree.update(h(React.Fragment, null, h(SeatLayerPickerHeader, { clock: Date.now }))));
    expect(texts(tree)).toContain('15:00');
    expect(JSON.stringify(tree.toJSON())).not.toContain('Your turn');
  });

  it('draws only the button again for each second of a countdown', () => {
    const opens = (clock: string) => ({ button: { words: `Opens in ${clock}`, fill: null, joins: false }, note });
    store.accept(decodeSeatLayerWaitingLine(opens('0:10')));
    const tree = draw(
      h(SeatLayerPickerHeader, { key: 'header' }),
      h(SeatLayerCartSheet, { cartList: h(SeatLayerCartList), expanded: true, key: 'sheet', onCheckout: () => {}, onExpandedChanged: () => {} } as never),
      h(SeatLayerPickerSalesClosedStatement, { key: 'closed' }),
    );
    expect([...drawn.keys()]).toEqual(expect.arrayContaining(
      ['SeatLayerPickerHeader', 'SeatLayerSheetFoot', 'SeatLayerCartList', 'SeatLayerBookButton', 'SeatLayerPickerLineNote'],
    ));
    drawn.clear();
    for (const clock of ['0:09', '0:08', '0:07']) say(opens(clock));
    expect(checkout(tree).props.accessibilityLabel).toBe('Opens in 0:07');
    expect([...drawn.keys()].filter((name) => name.startsWith('SeatLayer'))).toEqual(['SeatLayerBookButton']);
    expect(drawn.get('SeatLayerBookButton')).toBe(3);
    // The note is drawn again only when it changes itself.
    drawn.clear();
    say({ ...opens('0:06'), note: { ...note, sentence: 'Soon.' } });
    expect(drawn.get('SeatLayerPickerLineNote')).toBe(1);
    expect(drawn.has('SeatLayerCartList')).toBe(false);
  });
});
