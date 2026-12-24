import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const focused: unknown[] = [];
(globalThis as never as { __slFocus: unknown[] }).__slFocus = focused;

vi.mock('react-native', () => {
  class Value {
    constructor(public value: number) {}
    setValue(next: number) { this.value = next; }
    interpolate({ outputRange }: { outputRange: (number | string)[] }) { return outputRange[outputRange.length - 1]; }
  }
  const animation = (onDone?: () => void) => ({
    start: (done?: (result: { finished: boolean }) => void) => { onDone?.(); done?.({ finished: true }); },
    stop: () => undefined,
  });
  return {
    AccessibilityInfo: {
      setAccessibilityFocus: (handle: unknown) => { (globalThis as never as { __slFocus: unknown[] }).__slFocus.push(handle); },
      isReduceMotionEnabled: async () => false,
      addEventListener: () => ({ remove: () => undefined }),
    },
    Animated: {
      View: 'Animated.View',
      Value,
      timing: (value: Value, config: { toValue: number }) => animation(() => value.setValue(config.toValue)),
      sequence: () => animation(),
      delay: () => animation(),
      loop: () => animation(),
    },
    Easing: { bezier: () => 'bezier', inOut: () => 'inOut', ease: 'ease' },
    I18nManager: { isRTL: false }, Image: 'Image', Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', View: 'View',
    findNodeHandle: () => 7,
    useWindowDimensions: () => ({ width: 390, height: 844 }),
    StyleSheet: {
      create: <T,>(value: T) => value, hairlineWidth: 1, absoluteFill: { position: 'absolute' },
      flatten: (value: unknown) => Object.assign({}, ...[value].flat(Infinity).filter(Boolean)),
    },
  };
});

let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => scope }));
vi.mock('../src/picker/SeatLayerPickerDecisionPrompts', () => ({
  SeatLayerPickerSeatTierSelector: ({ onValueChange }: { onValueChange?: (value: string) => void }) =>
    React.createElement('Pressable', { accessibilityLabel: 'chooseChildTier', onPress: () => onValueChange?.('child') }),
}));

import {
  SeatLayerConfirmCard,
  seatLayerPickerConfirmCardRoom,
  seatLayerPickerConfirmCardSeatStrip,
} from '../src/picker/SeatLayerConfirmCard';
import { seatLayerPickerGluedPlace } from '../src/picker/confirmCardFace';
import { SeatLayerPickerOutsideAnswerContext } from '../src/picker/promptOutside';
import type { SeatLayerPickerSnapshot } from '../src/picker/models';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const photoSeat = {
  id: 'seat-a', label: 'inventory-a', sectionLabel: 'Orchestra', rowLabel: 'A', seatNumber: '12',
  price: 42, currency: 'USD', seatViewThumb: { reference: '/pub/events/event/assets/a1', kind: 'real' },
  sightlineMetres: 24,
};

function pickerSnapshot(overrides: Partial<SeatLayerPickerSnapshot> = {}): SeatLayerPickerSnapshot {
  return {
    schema: 'seatlayer.picker.snapshot/1', sessionId: 'runtime', revision: 1,
    event: { key: 'event', name: 'Event', mode: 'sale', currency: 'USD', salesClosed: false }, branding: { attributionRequired: false },
    categories: [{ key: 'gold', label: 'Gold', color: '#F5E663', price: 42 }], zones: [], sections: [{ id: 'orchestra', label: 'Orchestra' }],
    bestAvailableZones: [], generalAdmissionAreas: [],
    map: { rung: 'overview', viewMode: 'map', buyerView: 'map', view3DNavigationMode: 'orbit', colorblindSafe: false, hideLimitedView: false, canZoomIn: true, canZoomOut: true, categoryFilter: [], accessibilityFilter: [], floors: [] },
    selection: [{ id: 'seat-a', label: 'inventory-a', categoryKey: 'gold', sectionLabel: 'Orchestra', rowLabel: 'A', seatNumber: '12', price: 42, currency: 'USD' }],
    maxSelection: 4, ticketCount: 1, cartLines: [], cartTotal: 42, currency: 'USD', hold: { active: false }, accessConfigured: true, accessStatus: 'available', capabilities: [], raw: null,
    ...overrides,
  } as SeatLayerPickerSnapshot;
}

function setup(snapshot = pickerSnapshot(), options: { thumbnails?: boolean; retap?: boolean } = {}) {
  let current = snapshot; let pending: any = snapshot.selection[0]; const commands: unknown[][] = []; const errors: unknown[] = [];
  let confirmed = 0; let cancelled = 0; let readOnly = false; let nativeSeatChrome = false;
  let seatView: { seatId?: string } | undefined; const seatViewListeners = new Set<() => void>();
  const retapListeners = new Set<(seat: unknown) => void>();
  const controller = {
    getSnapshot: () => current,
    mapController: {
      isReady: true,
      supportsPickerCapability: (value: string) =>
        (options.thumbnails === true && value === 'seat-view-thumbnail-v1') ||
        ['tiers', 'seat-view-v1', 'venue-3d-v1'].includes(value),
      supportsPickerCommand: (value: string) => ['picker.setSeatTier', 'picker.openSeatView', 'picker.setBuyerView'].includes(value),
    },
    supportsSelectionFocus: true,
    setSelectionFocus: async (seatId: string | null) => { commands.push(['focus', seatId]); },
    removeCartLine: async (label: string) => { commands.push(['removeCartLine', label]); },
    subscribeSeatRetap: (listener: (seat: unknown) => void) => {
      if (options.retap === false) return () => undefined;
      retapListeners.add(listener);
      return () => retapListeners.delete(listener);
    },
    get supportsSeatView() { return current.capabilities.includes('seatView'); },
    get supportsVenue3D() { return current.capabilities.includes('venue3d'); },
    get supportsNativeSeatViewChrome() { return nativeSeatChrome; },
    setSeatTier: async (...args: unknown[]) => { commands.push(['tier', ...args]); },
    openSeatView: async (id: string) => { commands.push(['seatView', id]); },
    setBuyerView: async (...args: unknown[]) => { commands.push(['venue3d', ...args]); },
    getSeatView: () => seatView,
    subscribeSeatView: (listener: () => void) => { seatViewListeners.add(listener); return () => seatViewListeners.delete(listener); },
  };
  const publishScope = () => {
    scope = {
      controller, snapshot: current, pendingSeat: pending, sessionId: 1, isBusy: false, readOnly,
      configuration: { event: 'event', buyerAccessToken: { token: 't' } },
      confirmPending: () => { confirmed += 1; pending = null; },
      cancelPending: async () => { if (!pending || pending.id !== current.selection[0]?.id) return false; cancelled += 1; pending = null; return true; },
      reportError: (error: unknown) => errors.push(error), styles: {},
      formatMoney: (amount: number, currency: string) => `${currency === 'USD' ? '$' : `${currency} `}${amount}`,
      strings: { translate: (key: string, opts?: { values?: Record<string, string> }) => {
        if (key === 'rowIdentity') return `Row ${opts?.values?.row}`;
        if (key === 'seatNumberIdentity') return `Seat ${opts?.values?.seat}`;
        if (key === 'seatIdentity') return opts?.values?.parts ?? '';
        if (key === 'sightline') return `~ ${opts?.values?.m} m`;
        return key;
      } },
      resolvedTheme: { colors: { surface: '#fff', divider: '#ccc', accent: '#06f', text: '#111', onAccent: '#fff', mutedText: '#666', error: '#b00', warning: '#fa0' }, fontFamily: 'Brand' },
    };
  };
  publishScope();
  return {
    commands, errors, controller, counts: () => ({ confirmed, cancelled }),
    update: (next: SeatLayerPickerSnapshot, nextPending = next.selection[0]) => { current = next; pending = nextPending; publishScope(); },
    replaceController: () => { scope = { ...scope, controller: { ...controller } }; },
    setReadOnly: (next: boolean) => { readOnly = next; publishScope(); },
    setNativeSeatChrome: (next: boolean) => { nativeSeatChrome = next; },
    setPending: (next: unknown) => { pending = next; publishScope(); },
    retap: (seat: unknown) => { for (const listener of [...retapListeners]) listener(seat); },
    setVenueTarget: (id: string | undefined) => { current = { ...current, map: { ...current.map, buyerView: 'venue3d', view3DTargetSeatId: id } } as SeatLayerPickerSnapshot; publishScope(); },
    mountSeatView: (id?: string) => { seatView = id === undefined ? undefined : { seatId: id }; for (const listener of seatViewListeners) listener(); },
  };
}

async function mount(props: Record<string, unknown> = {}): Promise<ReactTestRenderer> {
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(React.createElement(SeatLayerConfirmCard, props)); });
  return renderer;
}
const find = (tree: ReactTestRenderer, testID: string) => tree.root.findByProps({ testID });
const findAll = (tree: ReactTestRenderer, testID: string) => tree.root.findAllByProps({ testID });
const flatten = (style: unknown) => Object.assign({}, ...[style].flat(4)) as Record<string, unknown>;
const texts = (tree: ReactTestRenderer) => tree.root.findAllByType('Text' as never).map((node) => node.props.children);

describe('§3.8.5 pulling the card down', () => {
  const touch = (pageY: number, timestamp: number, pageX = 100, fingers = 1) =>
    ({ nativeEvent: { pageX, pageY, timestamp, touches: Array.from({ length: fingers }, () => ({})) } });
  const card = (tree: ReactTestRenderer) => find(tree, 'seatLayerConfirmCard');
  const offset = (tree: ReactTestRenderer) => flatten(card(tree).props.style).transform as { translateY?: { value: number } }[];
  /** One finger from `from` through `path`, let go `rest` milliseconds after its last move. */
  const pull = async (tree: ReactTestRenderer, path: readonly (readonly [number, number])[], rest = 10) => {
    const from = path[0]!;
    const last = path[path.length - 1]!;
    await act(async () => {
      const view = card(tree).props;
      expect(view.onStartShouldSetResponderCapture(touch(from[0], from[1]))).toBe(false);
      expect(view.onMoveShouldSetResponder(touch(path[1]![0], path[1]![1]))).toBe(true);
      for (const [y, time] of path.slice(1)) view.onResponderMove(touch(y, time));
      view.onResponderRelease(touch(last[0], last[1] + rest));
    });
  };

  it('gives the seat back past a comfortable distance, once', async () => {
    const env = setup();
    const actions: string[] = [];
    const tree = await mount({ onAction: (event: { action: string }) => actions.push(event.action) });
    await pull(tree, [[600, 0], [630, 200], [680, 500]], 300);
    expect(env.counts()).toEqual({ confirmed: 0, cancelled: 1 });
    expect(actions).toEqual(['cancel']);
  });

  it('gives the seat back for a quick flick, however short', async () => {
    const env = setup();
    await pull(await mount(), [[600, 0], [612, 12], [630, 28]]);
    expect(env.counts().cancelled).toBe(1);
  });

  it('goes back to its place after a short, slow pull, or a finger that rested', async () => {
    const env = setup();
    const tree = await mount();
    await act(async () => {
      card(tree).props.onStartShouldSetResponderCapture(touch(600, 0));
      card(tree).props.onResponderMove(touch(640, 300));
    });
    expect(offset(tree)[0]!.translateY!.value).toBe(40);
    await act(async () => { card(tree).props.onResponderRelease(touch(640, 320)); });
    await pull(tree, [[600, 0], [640, 30]], 400);
    expect(offset(tree)[0]!.translateY!.value).toBe(0);
    expect(env.counts().cancelled).toBe(0);
  });

  it('leaves a sideways move, an upward one, a small one and a second finger alone', async () => {
    setup();
    const { props } = card(await mount());
    props.onStartShouldSetResponderCapture(touch(600, 0));
    expect([touch(620, 10, 140), touch(560, 10), touch(605, 10), touch(640, 10, 100, 2)].map((move) => props.onMoveShouldSetResponder(move)))
      .toEqual([false, false, false, false]);
  });

  it('goes back to its place when the Cancel is refused', async () => {
    const env = setup();
    const tree = await mount();
    scope.cancelPending = async () => false;
    await pull(tree, [[600, 0], [690, 400]]);
    expect(env.counts().cancelled).toBe(0);
    expect(offset(tree)[0]!.translateY!.value).toBe(0);
  });

  it('keeps the seat in the cart where the card asks to remove it', async () => {
    const env = setup();
    env.setPending(null);
    const tree = await mount();
    await act(async () => { env.retap(env.controller.getSnapshot().selection[0]); });
    expect(find(tree, 'seatLayerConfirmPrimary').props.accessibilityLabel).toBe('removeSeat');
    await pull(tree, [[600, 0], [690, 400]]);
    expect(tree.toJSON()).toBeNull();
    expect(env.commands.filter(([name]) => name === 'removeCartLine')).toEqual([]);
  });
});

describe('§3.8.3 the card’s anatomy', () => {
  const flat = (node: ReactTestInstance) => Object.assign({}, ...[node.props.style].flat(4)) as Record<string, unknown>;

  it('names the seat in one sentence, with its category under it and its price beside it', async () => {
    setup();
    const tree = await mount();
    expect(find(tree, 'seatLayerConfirmPlace-0').props.children).toBe('Orchestra · rowWord A · seatWord 12');
    expect(findAll(tree, 'seatLayerConfirmPlace-1')).toHaveLength(0);
    expect(find(tree, 'seatLayerConfirmCategory').props.children).toBe('Gold');
    expect(find(tree, 'seatLayerConfirmPrice').props.children).toBe('$42');
    expect(flat(find(tree, 'seatLayerConfirmDot')).backgroundColor).toBe('rgba(245, 230, 99, 1)');
    expect(find(tree, 'seatLayerConfirmPrimary').props.accessibilityLabel).toBe('addSeat');
    expect(find(tree, 'seatLayerConfirmCancel').props.accessibilityLabel).toBe('cancel');
  });

  it('reads the seat first, then its price, then its category', async () => {
    setup();
    const tree = await mount();
    const parts = ['seatLayerConfirmPlace-0', 'seatLayerConfirmPrice', 'seatLayerConfirmCategory'];
    expect(tree.root.findAll((node) => (node.type as unknown) === 'Text' && parts.includes(node.props.testID)).map((node) => node.props.testID))
      .toEqual(parts);
  });

  it('breaks a long place only between its facts, unless a fact is wider than the line', () => {
    const place = 'Table Grand Dining \u00b7 Seat 12';
    expect(seatLayerPickerGluedPlace(place, () => true)).toBe('Table\u00a0Grand\u00a0Dining\u00a0\u00b7 Seat\u00a012');
    expect(seatLayerPickerGluedPlace(place, (fact) => fact.length < 10)).toBe('Table Grand Dining \u00b7 Seat\u00a012');
  });

  it('moves the row and the seat to the next line together where the sentence is too long, and cuts nothing', async () => {
    const section = 'The Upper Grand Circle';
    setup(pickerSnapshot({ selection: [{ ...pickerSnapshot().selection[0]!, sectionLabel: section }] as never }));
    const tree = await mount();
    const measured = tree.root.findAll((node) => (node.type as unknown) === 'Text' && typeof node.props.onLayout === 'function' && String(node.props.children).startsWith(section))[0]!;
    const words = tree.root.findAll((node) => (node.type as unknown) === 'View' && typeof node.props.onLayout === 'function' && node.findAllByProps({ testID: 'seatLayerConfirmPlace-0' }).length > 0).pop()!;
    await act(async () => {
      measured.props.onLayout({ nativeEvent: { layout: { width: 260, height: 19 } } });
      words.props.onLayout({ nativeEvent: { layout: { width: 250, height: 40 } } });
    });
    const lines = [0, 1].map((index) => find(tree, `seatLayerConfirmPlace-${index}`));
    expect(lines.map((line) => line.props.children)).toEqual([section, 'rowWord\u00a0A\u00a0· seatWord\u00a012']);
    expect(lines.every((line) => line.props.numberOfLines === undefined)).toBe(true);
    await act(async () => { words.props.onLayout({ nativeEvent: { layout: { width: 261, height: 40 } } }); });
    expect(findAll(tree, 'seatLayerConfirmPlace-1')).toHaveLength(0);
  });

  it('leaves the price to the ticket types where there are several', async () => {
    const tiers = [{ id: 'adult', name: 'Adult', price: 42 }, { id: 'child', name: 'Child', price: 20 }];
    const priced = (list: typeof tiers) => pickerSnapshot({ capabilities: ['tiers'], selection: [{ ...pickerSnapshot().selection[0]!, tierId: 'adult', tiers: list }] as never });
    setup(priced(tiers));
    expect(findAll(await mount(), 'seatLayerConfirmPrice')).toHaveLength(0);
    setup(priced(tiers.slice(0, 1)));
    expect(find(await mount(), 'seatLayerConfirmPrice').props.children).toBe('$42');
  });

  it('gives the app’s own style for the seat’s name to the sentence', async () => {
    setup();
    const tree = await mount({ slots: { confirmCardIdentityText: { color: '#123456' } } });
    expect(flat(find(tree, 'seatLayerConfirmPlace-0')).color).toBe('#123456');
  });

  it('closes with a square of its own beside the answers', async () => {
    setup();
    const tree = await mount();
    const cancel = find(tree, 'seatLayerConfirmCancel');
    expect(flat(cancel).width).toBe(seatLayerPickerTokens.size.minimumHitTarget);
    expect(cancel.findAllByType('Text' as never)).toHaveLength(0);
    expect(cancel.findAllByType('Image' as never)).toHaveLength(1);
  });

  it('casts its shadow from a box that does not clip', async () => {
    setup();
    const surface = flat(find(await mount(), 'seatLayerConfirmCardSurface'));
    expect(surface.shadowRadius).toBeGreaterThan(0);
    expect(surface.overflow).toBeUndefined();
  });

  it('draws no strip at all where the seat names no photograph, and offers 3D on the row', async () => {
    setup();
    const tree = await mount();
    expect(findAll(tree, 'seatLayerConfirmPhotoStrip')).toHaveLength(0);
    expect(findAll(tree, 'seatLayerConfirm3dSquare')).toHaveLength(0);
    const withVenue = await (async () => { setup(pickerSnapshot({ capabilities: ['venue3d'] })); return mount(); })();
    expect(findAll(withVenue, 'seatLayerConfirmPhotoStrip')).toHaveLength(0);
    const square = find(withVenue, 'seatLayerConfirm3dSquare');
    expect(square.props.accessibilityLabel).toBe('seeItIn3D');
    expect(square.findAllByType('Text' as never).map((node) => node.props.children)).toEqual(['seeItIn3D']);
    expect(square.findAllByType('Image' as never)).toHaveLength(1);
  });

  it('carries the answer mark in the primary action before it is answered', async () => {
    setup();
    const tree = await mount();
    // Tick to accept — the glyph slot of the answer, not a receipt for one.
    expect(findAll(tree, 'seatLayerConfirmTick')).toHaveLength(1);
    expect(findAll(tree, 'seatLayerConfirmBin')).toHaveLength(0);
  });

  it('scales the answer down before it truncates, and clamps the platform’s scale', async () => {
    setup();
    const primary = find(await mount(), 'seatLayerConfirmPrimary');
    const label = primary.findAllByType('Text' as never)[0]!;
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.maxFontSizeMultiplier).toBe(seatLayerPickerTokens.type.scaleClamp.card);
  });
});

describe('the card’s height', () => {
  const notedSeat = {
    id: 'seat-a', label: 'inventory-a', categoryKey: 'gold', sectionLabel: 'Orchestra', rowLabel: 'A', seatNumber: '12',
    price: 42, currency: 'USD', accessibility: ['wheelchair', 'companion', 'hearing', 'step-free'],
    commercial: { restrictedView: true, obstructedView: true, premium: true, note: 'Reached by six steps from the side aisle.' },
  };
  const within = (outer: { findAllByProps: (props: object) => unknown[] }, testID: string) =>
    outer.findAllByProps({ testID }).length > 0;

  const lay = (node: { props: { onLayout?: (event: unknown) => void } }, height: number, y = 0) =>
    act(async () => { node.props.onLayout?.({ nativeEvent: { layout: { x: 0, y, width: 360, height } } }); });
  const bodyMax = (tree: ReactTestRenderer) =>
    Object.assign({}, ...[find(tree, 'seatLayerConfirmCardBodyBox').props.style].flat(3).filter(Boolean)).maxHeight;
  /**
   * 149 above the body, the answers 69 and the card's two edges 2: 220 never
   * scrolls. The body 380, the first note row 50.
   */
  const measure = async (tree: ReactTestRenderer) => {
    await lay(find(tree, 'seatLayerConfirmCardBodyBox'), 380, 149);
    await lay(find(tree, 'seatLayerConfirmCardAnswers'), 69);
    const firstRow = tree.root.findAll((node) => String(node.props.testID ?? '').startsWith('seatLayerConfirmSeatNote-')
      && typeof node.props.onLayout === 'function')[0]!;
    await lay(firstRow, 50);
  };

  it('scrolls the notes in what the map leaves, never the seat’s name or answers', async () => {
    setup(pickerSnapshot({ selection: [notedSeat] as never }));
    const tree = await mount({ maxHeight: 400 });
    const body = find(tree, 'seatLayerConfirmCardBody');
    expect(body.type).toBe('ScrollView');
    expect(within(body, 'seatLayerConfirmSeatNotes')).toBe(true);
    for (const fixed of ['seatLayerConfirmIdentity', 'seatLayerConfirmCancel', 'seatLayerConfirmPrimary']) {
      expect(within(tree.root, fixed)).toBe(true);
      expect(within(body, fixed)).toBe(false);
    }
    expect(body.props.style).toMatchObject({ flexShrink: 1 });
    expect(bodyMax(tree)).toBeUndefined();
    await measure(tree);
    // 220 never scrolls; the body takes the other 180 of the 400.
    expect(bodyMax(tree)).toBe(180);
  });

  it('settles its cap at once, whatever height the body reports next', async () => {
    setup(pickerSnapshot({ selection: [notedSeat] as never }));
    const tree = await mount({ maxHeight: 400 });
    await measure(tree);
    // The body at its cap, then at a passing height, as a renderer may report
    // it between two frames: what never scrolls stays measured the same.
    await lay(find(tree, 'seatLayerConfirmCardBodyBox'), 180, 149);
    expect(bodyMax(tree)).toBe(180);
    await lay(find(tree, 'seatLayerConfirmCardBodyBox'), 104, 149);
    expect(bodyMax(tree)).toBe(180);
  });

  it('measures its room from the map: under the top chrome, over the dock, a seat strip kept free', () => {
    const inset = seatLayerPickerTokens.size.confirmCardRestInset;
    expect(seatLayerPickerConfirmCardSeatStrip).toBe(88);
    expect(seatLayerPickerConfirmCardRoom(661, 90, 56)).toBe(661 - 90 - 56 - 88 - inset);
    expect(seatLayerPickerConfirmCardRoom(200, 90, 56)).toBe(0);
    expect(seatLayerPickerConfirmCardRoom(0, 90, 56)).toBeUndefined();
  });

  it('keeps one note row on a map too small for the rest', async () => {
    setup(pickerSnapshot({ selection: [notedSeat] as never }));
    const tree = await mount({ maxHeight: 150 });
    await measure(tree);
    expect(bodyMax(tree)).toBe(50);
  });

  it('takes 72 per cent of the window where no room is given', async () => {
    setup(pickerSnapshot({ selection: [notedSeat] as never }));
    const tree = await mount();
    await measure(tree);
    expect(bodyMax(tree)).toBeCloseTo(844 * 0.72 - 220);
  });

  it('says the chosen type’s price on its first line while the types scroll, and fades the list where it goes on', async () => {
    setup(pickerSnapshot({ capabilities: ['tiers'], selection: [{ ...notedSeat, tierId: 'adult', tiers: [
      { id: 'adult', name: 'Adult', price: 42 }, { id: 'child', name: 'Child', price: 20 },
    ] }] as never }));
    const tree = await mount({ maxHeight: 400 });
    const price = () => tree.root.findAll((node) => (node.type as unknown) === 'Text' && node.props.testID === 'seatLayerConfirmPrice')
      .map((node) => node.props.children);
    const fade = () => tree.root.findAll((node) => (node.type as unknown) === 'View' && node.props.testID === 'seatLayerConfirmCardBodyFade')
      .map((node) => Object.assign({}, ...node.props.style).height);
    const list = find(tree, 'seatLayerConfirmCardBody');
    const sizes = (content: number, viewport: number) => act(async () => {
      list.props.onContentSizeChange(300, content); list.props.onLayout({ nativeEvent: { layout: { height: viewport } } });
    });
    const scrollTo = (y: number) => act(async () => { list.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } }); });
    await sizes(180, 180);
    expect([price(), fade()]).toEqual([[], []]);
    await sizes(300, 180);
    expect([price(), fade()]).toEqual([['$42'], [18]]);
    // At its end nothing more follows, but some of it is still out of view.
    await scrollTo(120);
    expect([price(), fade()]).toEqual([['$42'], []]);
    await scrollTo(40);
    expect(fade()).toEqual([18]);
    await sizes(300, 50);
    expect(fade()).toEqual([15]);
  });

  it('scrolls the tiers with the notes', async () => {
    setup(pickerSnapshot({ capabilities: ['tiers'], selection: [{ ...notedSeat, tierId: 'adult', tiers: [
      { id: 'adult', name: 'Adult', price: 42 }, { id: 'child', name: 'Child', price: 20 },
    ] }] as never }));
    const tree = await mount();
    const body = find(tree, 'seatLayerConfirmCardBody');
    expect(body.findAllByProps({ accessibilityLabel: 'chooseChildTier' })).not.toHaveLength(0);
  });

  it('draws no scroll for a seat with neither notes nor tiers', async () => {
    setup();
    expect(findAll(await mount(), 'seatLayerConfirmCardBody')).toHaveLength(0);
  });
});

describe('§3.8.3 the photograph', () => {
  it('draws the strip, its two pills and the sight line where the runtime names one', async () => {
    setup(pickerSnapshot({ capabilities: ['seatView', 'venue3d'], selection: [photoSeat] as never }), { thumbnails: true });
    const tree = await mount();
    expect(find(tree, 'seatLayerConfirmPhotoStrip')).toBeTruthy();
    expect(find(tree, 'seatLayerConfirmPill-seatView').props.accessibilityLabel).toBe('viewFromHere');
    expect(find(tree, 'seatLayerConfirmPill-venue3d').props.accessibilityLabel).toBe('seeItIn3D');
    expect(find(tree, 'seatLayerConfirmSightline').findAllByType('Text' as never)[0]!.props.children).toBe('~ 24 m');
    // The strip's pill wins, so the decision row keeps no square of its own.
    expect(findAll(tree, 'seatLayerConfirm3dSquare')).toHaveLength(0);
  });

  it('reads none of it on a runtime that does not advertise the capability', async () => {
    setup(pickerSnapshot({ capabilities: ['venue3d'], selection: [photoSeat] as never }), { thumbnails: false });
    const tree = await mount();
    expect(findAll(tree, 'seatLayerConfirmPhotoStrip')).toHaveLength(0);
    expect(findAll(tree, 'seatLayerConfirmSightline')).toHaveLength(0);
    expect(find(tree, 'seatLayerConfirm3dSquare')).toBeTruthy();
  });
});

describe('§3.8.1a the card names its candidate to the runtime', () => {
  it('focuses the seat on open and clears the focus when it closes', async () => {
    const runtime = setup();
    const tree = await mount();
    await act(async () => { await Promise.resolve(); });
    expect(runtime.commands).toContainEqual(['focus', 'seat-a']);
    await act(async () => { tree.unmount(); });
    expect(runtime.commands).toContainEqual(['focus', null]);
  });
});

describe('§3.8.4a the same card asking the opposite question', () => {
  it('raises the remove card on a retap and takes the seat out down the cart’s own path', async () => {
    const runtime = setup();
    runtime.setPending(null);
    const tree = await mount();
    expect(tree.toJSON()).toBeNull();
    await act(async () => { runtime.retap(runtime.controller.getSnapshot().selection[0]); });
    const primary = find(tree, 'seatLayerConfirmPrimary');
    expect(primary.props.accessibilityLabel).toBe('removeSeat');
    expect(find(tree, 'seatLayerConfirmBin')).toBeTruthy();
    await act(async () => { primary.props.onPress(); await Promise.resolve(); });
    expect(runtime.commands).toContainEqual(['removeCartLine', 'inventory-a']);
  });

  it('names the party of a party table asked about from the cart', async () => {
    const party = {
      id: 'chair-1', label: 'T3', categoryKey: 'gold', sectionLabel: 'Orchestra', rowLabel: 'T3', objectType: 'table',
      bookingMode: 'variable', minOccupancy: 2, maxOccupancy: 6, capacity: 6, quantity: 3, price: 42, currency: 'USD',
    };
    const runtime = setup(pickerSnapshot({ selection: [party] as never }));
    runtime.setPending(null);
    const tree = await mount();
    await act(async () => { runtime.retap(party); });
    expect(find(tree, 'seatLayerConfirmPrimary').props.accessibilityLabel).toBe('removeSeat');
    expect(find(tree, 'seatLayerConfirmPlace-0').props.children).toBe('Orchestra · guestsWord 3 · tableWord T3');
  });

  it('keeps the seat when the buyer cancels out of the question', async () => {
    const runtime = setup();
    runtime.setPending(null);
    const tree = await mount();
    await act(async () => { runtime.retap(runtime.controller.getSnapshot().selection[0]); });
    await act(async () => { find(tree, 'seatLayerConfirmCancel').props.onPress(); });
    expect(runtime.commands.filter(([name]) => name === 'removeCartLine')).toHaveLength(0);
    expect(tree.toJSON()).toBeNull();
  });

  it('lets an unanswered add outrank a retap', async () => {
    const runtime = setup();
    const tree = await mount();
    await act(async () => { runtime.retap(runtime.controller.getSnapshot().selection[0]); });
    expect(findAll(tree, 'seatLayerConfirmPrimary')).toHaveLength(1);
    expect(find(tree, 'seatLayerConfirmPrimary').props.accessibilityLabel).toBe('addSeat');
  });

  it('never raises it on a read-only picker', async () => {
    const runtime = setup();
    runtime.setPending(null);
    runtime.setReadOnly(true);
    const tree = await mount();
    await act(async () => { runtime.retap(runtime.controller.getSnapshot().selection[0]); });
    expect(tree.toJSON()).toBeNull();
  });
});

describe('§3.8.6 the card is a dialog', () => {
  it('names itself with the identity sentence and offers both answers as custom actions', async () => {
    setup();
    const tree = await mount();
    const card = find(tree, 'seatLayerConfirmCard');
    expect(card.props.accessibilityViewIsModal).toBe(true);
    expect(card.props.accessibilityLabel).toBe('Orchestra · rowWord A · seatWord 12 · Gold · $42');
    expect(card.props.accessibilityActions).toEqual([
      { name: 'activate', label: 'addSeat' },
      { name: 'cancel', label: 'cancel' },
    ]);
  });

  it('answers both custom actions the way the buttons do', async () => {
    const runtime = setup();
    const tree = await mount();
    await act(async () => { find(tree, 'seatLayerConfirmCard').props.onAccessibilityAction({ nativeEvent: { actionName: 'cancel' } }); });
    expect(runtime.counts()).toEqual({ confirmed: 0, cancelled: 1 });
  });

  it('lands the focus on the answer the card exists to collect', async () => {
    setup();
    focused.length = 0;
    await mount();
    expect(focused).toEqual([7]);
  });
});

describe('the workflow the card shares with the wide composition', () => {
  it('confirms locally, observes once, and retires when the selection turns variable', async () => {
    const runtime = setup(); const observed: any[] = [];
    const tree = await mount({ onAction: (event: unknown) => observed.push(event) });
    await act(async () => { find(tree, 'seatLayerConfirmPrimary').props.onPress(); });
    expect(runtime.counts()).toEqual({ confirmed: 1, cancelled: 0 });
    expect(observed).toHaveLength(1);
    expect(observed[0]).toMatchObject({ action: 'confirm', seat: { id: 'seat-a' } });
    runtime.update(pickerSnapshot({ selection: [{ id: 'table', label: 'table', objectType: 'table', bookingMode: 'variable' }] as never }));
    await act(async () => { tree.update(React.createElement(SeatLayerConfirmCard)); });
    expect(tree.toJSON()).toBeNull();
  });

  it('ignores a second press while the first is committing', async () => {
    const runtime = setup(); const observed: string[] = [];
    const tree = await mount({ onAction: ({ action }: { action: string }) => { observed.push(action); } });
    const press = find(tree, 'seatLayerConfirmPrimary').props.onPress;
    await act(async () => { press(); press(); });
    expect(runtime.counts().confirmed).toBe(1);
    expect(observed).toEqual(['confirm']);
  });

  it('uses exact cancellation and makes a stale press inert after a controller replacement', async () => {
    const runtime = setup(); const observed: string[] = [];
    const tree = await mount({ onAction: ({ action }: { action: string }) => { observed.push(action); } });
    const stale = find(tree, 'seatLayerConfirmCancel').props.onPress;
    runtime.replaceController();
    await act(async () => { tree.update(React.createElement(SeatLayerConfirmCard, { onAction: ({ action }: { action: string }) => { observed.push(action); } })); });
    await act(async () => { stale(); });
    expect(runtime.counts()).toEqual({ confirmed: 0, cancelled: 0 });
    await act(async () => { find(tree, 'seatLayerConfirmCancel').props.onPress(); });
    expect(runtime.counts()).toEqual({ confirmed: 0, cancelled: 1 });
    expect(observed).toEqual(['cancel']);
  });

  it('commits an explicit tier choice before local confirmation', async () => {
    const runtime = setup(pickerSnapshot({
      capabilities: ['tiers'],
      selection: [{ id: 'seat-a', label: 'inventory-a', categoryKey: 'gold', tierId: 'adult', tiers: [{ id: 'adult', name: 'Adult', price: 42 }, { id: 'child', name: 'Child', price: 20 }] }] as never,
    }));
    const tree = await mount();
    await act(async () => { tree.root.findByProps({ accessibilityLabel: 'chooseChildTier' }).props.onPress(); });
    // The dialog's own name still says what the seat costs in the chosen type.
    expect(find(tree, 'seatLayerConfirmCard').props.accessibilityLabel).toContain('$20');
    await act(async () => { find(tree, 'seatLayerConfirmPrimary').props.onPress(); });
    expect(runtime.commands).toContainEqual(['tier', 'seat-a', 'child']);
    expect(runtime.counts().confirmed).toBe(1);
  });

  it('disables every action in a read-only scope without changing card ownership', async () => {
    const runtime = setup(pickerSnapshot({ capabilities: ['seatView', 'venue3d'] }));
    runtime.setReadOnly(true);
    const tree = await mount();
    for (const node of tree.root.findAllByType('Pressable' as never)) {
      expect(node.props.disabled).toBe(true);
    }
    expect(runtime.counts()).toEqual({ confirmed: 0, cancelled: 0 });
  });

  it('keeps 44 pt of answer without defeating a host’s own radius', async () => {
    setup();
    const tree = await mount({
      style: { backgroundColor: '#123', height: 1 },
      slots: { confirmCardPrimaryButton: { backgroundColor: '#456', borderRadius: 1, height: 1, minHeight: 1 } },
    });
    const primary = find(tree, 'seatLayerConfirmPrimary');
    expect(flatten(primary.props.style).minHeight).toBe(seatLayerPickerTokens.size.minimumHitTarget);
    const paint = primary.findAllByType('View' as never)[0]!;
    expect(flatten(paint.props.style)).toMatchObject({ backgroundColor: '#456', borderRadius: 1 });
  });

  it('owns no external media and follows the current theme', async () => {
    const runtime = setup();
    const tree = await mount();
    // Only the marks the package draws for its own buttons.
    for (const image of tree.root.findAllByType('Image' as never)) expect(image.props.source.uri).toMatch(/^data:image\/png;base64,/);
    const surfaced = (color: string) => tree.root.findAllByType('View' as never).some((node) =>
      [node.props.style].flat(2).some((item: Record<string, unknown> | undefined) => item?.backgroundColor === color));
    expect(surfaced('#fff')).toBe(true);
    scope = { ...scope, resolvedTheme: { ...scope.resolvedTheme, colors: { ...scope.resolvedTheme.colors, surface: '#101010', text: '#f8f8f8' } } };
    await act(async () => { tree.update(React.createElement(SeatLayerConfirmCard)); });
    expect(surfaced('#101010')).toBe(true);
    expect(runtime.counts()).toEqual({ confirmed: 0, cancelled: 0 });
  });
});

describe('the seat card’s answers at any text size', () => {
  // The ruler measures a word once, ever, so each case speaks words of its own.
  let speaker = 0;
  function speak() {
    speaker += 1;
    const base = scope.strings.translate;
    scope = { ...scope, strings: { translate: (key: string, options?: { values?: Record<string, string> }) =>
      ['seeItIn3D', 'addSeat', 'added'].includes(key) ? `${key} ${speaker}` : base(key, options) } };
  }
  // The card's words and its row, as a native layout pass reports them.
  async function layOut(tree: ReactTestRenderer, widths: { row: number; look: number; question: number; receipt: number }) {
    const report = (node: ReactTestInstance, width: number) =>
      node.props.onLayout({ nativeEvent: { layout: { width, height: 20 } } });
    const word = (start: string) => tree.root.findAll((node) =>
      (node.type as unknown) === 'Text' && typeof node.props.onLayout === 'function' && String(node.props.children).startsWith(start))[0]!;
    await act(async () => {
      report(find(tree, 'seatLayerConfirmCardAnswers'), widths.row + 20);
      report(word('seeItIn3D '), widths.look);
      report(word('addSeat '), widths.question);
      report(word('added '), widths.receipt);
    });
  }
  const order = (tree: ReactTestRenderer) => tree.root.findAll((node) =>
    (node.type as unknown) === 'Pressable' && /^seatLayerConfirm(3dSquare|Cancel|Primary)$/.test(String(node.props.testID)))
    .map((node) => node.props.testID);
  const styleOf = (tree: ReactTestRenderer, testID: string) => flatten(find(tree, testID).props.style);
  const wordsOf = (tree: ReactTestRenderer) => find(tree, 'seatLayerConfirm3dSquare').findAllByType('Text' as never).length;
  const { confirm3dGap, confirm3dPadX, confirmActionIconSize, minimumHitTarget } = seatLayerPickerTokens.size;

  it('stands the ways out in front of the primary answer, the middle one with its words where they fit', async () => {
    setup(pickerSnapshot({ capabilities: ['venue3d'] }));
    speak();
    const tree = await mount();
    await layOut(tree, { row: 308, look: 70, question: 60, receipt: 50 });
    expect(order(tree)).toEqual(['seatLayerConfirmCancel', 'seatLayerConfirm3dSquare', 'seatLayerConfirmPrimary']);
    expect(wordsOf(tree)).toBe(1);
    // One point more than the words measure: a width rounded down would cut the last of them.
    expect(styleOf(tree, 'seatLayerConfirm3dSquare').width).toBe(70 + 1 + 2 * confirm3dPadX + confirmActionIconSize + confirm3dGap);
    // A longer question leaves the middle answer its mark alone.
    await layOutAgain(tree, 60);
    expect(wordsOf(tree)).toBe(0);
    expect(styleOf(tree, 'seatLayerConfirm3dSquare').width).toBe(minimumHitTarget);
    expect(find(tree, 'seatLayerConfirm3dSquare').props.accessibilityLabel).toMatch(/^seeItIn3D/);
  });

  // The row grows narrower under the same words.
  async function layOutAgain(tree: ReactTestRenderer, less: number) {
    await act(async () => {
      find(tree, 'seatLayerConfirmCardAnswers').props.onLayout({ nativeEvent: { layout: { width: 328 - less, height: 64 } } });
    });
  }

  it('stacks the answers where they do not fit: the primary answer on top, the others under it', async () => {
    setup(pickerSnapshot({ capabilities: ['venue3d'] }));
    speak();
    const tree = await mount();
    await layOut(tree, { row: 250, look: 120, question: 160, receipt: 50 });
    expect(styleOf(tree, 'seatLayerConfirmCardAnswers').flexDirection).toBe('column');
    expect(order(tree)).toEqual(['seatLayerConfirmPrimary', 'seatLayerConfirmCancel', 'seatLayerConfirm3dSquare']);
    expect(styleOf(tree, 'seatLayerConfirm3dSquare').flexGrow).toBe(1);
  });

  it('measures the receipt too, so the row keeps its shape under the press', async () => {
    setup(pickerSnapshot({ capabilities: ['venue3d'] }));
    speak();
    const tree = await mount();
    await layOut(tree, { row: 250, look: 70, question: 50, receipt: 190 });
    expect(order(tree)[0]).toBe('seatLayerConfirmPrimary');
  });
});

describe('§3.8.8 the card inside the 3D venue', () => {
  const flat = (node: ReactTestInstance) => Object.assign({}, ...[node.props.style].flat(4)) as Record<string, unknown>;
  const confidence = {
    headline: 'Built from the venue plan', model: 'm', reality: 'r', coverage: 'c', provenance: 'p', freshness: 'f', limitations: [],
  };
  const inVenue = (overrides: Partial<SeatLayerPickerSnapshot> = {}, options: Parameters<typeof setup>[1] = {}) => {
    const page = setup(pickerSnapshot({ capabilities: ['venue3d', 'seatView'], ...overrides }), options);
    page.setVenueTarget('seat-a');
    return page;
  };

  it('asks there in its own, smaller dimensions', async () => {
    inVenue();
    const tree = await mount();
    const size = seatLayerPickerTokens.size;
    expect(flat(find(tree, 'seatLayerConfirmCard')).maxWidth).toBe(size.confirmCardImmersiveMaxWidth);
    // The same face as over the map: only the room around the answers is smaller.
    expect(find(tree, 'seatLayerConfirmPlace-0').props.children).toBe('Orchestra · rowWord A · seatWord 12');
    expect(find(tree, 'seatLayerConfirmPrice').props.children).toBe('$42');
    expect(flat(find(tree, 'seatLayerConfirmCardAnswers'))).toMatchObject({ paddingTop: size.confirmImmersiveBodyTop, paddingBottom: size.confirmImmersiveBodyBottom });
    expect(find(tree, 'seatLayerConfirmPrimary').props.accessibilityLabel).toBe('addSeat');
    expect(find(tree, 'seatLayerConfirmCancel')).toBeTruthy();
  });

  it('has one row to look from the seat, and no photograph and no way into 3D', async () => {
    const page = inVenue({ selection: [photoSeat] as never }, { thumbnails: true });
    const tree = await mount();
    expect(findAll(tree, 'seatLayerConfirmPhotoStrip')).toHaveLength(0);
    expect(findAll(tree, 'seatLayerConfirm3dSquare')).toHaveLength(0);
    const chip = tree.root.findAll((node) => (node.type as unknown) === 'Pressable' && node.props.testID === 'seatLayerConfirmSeatView')[0]!;
    // Said in full, printed short: the seat is named twice right above it.
    expect(chip.props.accessibilityLabel).toBe('viewFromThisSeat');
    expect(chip.findByType('Text' as never).props.children).toBe('viewFromHere');
    // The middle answer of the row, not a row of its own.
    expect(findAll(tree, 'seatLayerConfirmInspection')).toHaveLength(0);
    await act(async () => { chip.props.onPress(); });
    expect(page.commands).toContainEqual(['seatView', 'seat-a']);
  });

  it('goes for the view from the seat, and is back with the same question after it', async () => {
    const page = inVenue();
    const tree = await mount();
    await act(async () => { page.mountSeatView('seat-a'); });
    expect(findAll(tree, 'seatLayerConfirmCard')).toHaveLength(0);
    await act(async () => { page.mountSeatView(); });
    expect(find(tree, 'seatLayerConfirmPrimary').props.accessibilityLabel).toBe('addSeat');
    expect(page.counts()).toEqual({ confirmed: 0, cancelled: 0 });
  });

  it('opens the passport where the app takes it, and says what it knows where it does not', async () => {
    const known = { selection: [{ ...photoSeat, seatViewConfidence: confidence }] as never };
    inVenue(known, { thumbnails: true });
    const plain = await mount();
    expect(findAll(plain, 'seatLayerConfirmPassport')).toHaveLength(0);
    expect(texts(plain)).toContain('Built from the venue plan');
    const opened = vi.fn();
    const tree = await mount({ onSeatConfidence: opened });
    expect(texts(tree)).not.toContain('Built from the venue plan');
    const chip = tree.root.findAll((node) => (node.type as unknown) === 'Pressable' && node.props.testID === 'seatLayerConfirmPassport')[0]!;
    expect(chip.props.accessibilityLabel).toBe('passport');
    await act(async () => { chip.props.onPress(); });
    expect(opened).toHaveBeenCalledWith(expect.objectContaining({ id: 'seat-a' }));
    // On the open map there is no model on screen to say anything about.
    setup(pickerSnapshot(known), { thumbnails: true });
    expect(findAll(await mount({ onSeatConfidence: opened }), 'seatLayerConfirmPassport')).toHaveLength(0);
  });

  it('opens the venue from the map without a complaint, and stays up in it', async () => {
    const page = setup(pickerSnapshot({ capabilities: ['venue3d'] }));
    page.controller.setBuyerView = async () => { page.setVenueTarget(undefined); };
    const tree = await mount();
    await act(async () => { find(tree, 'seatLayerConfirm3dSquare').props.onPress(); });
    await act(async () => { tree.update(React.createElement(SeatLayerConfirmCard)); });
    expect(page.errors).toEqual([]);
    expect(find(tree, 'seatLayerConfirmCard')).toBeTruthy();
    expect(findAll(tree, 'seatLayerConfirm3dSquare')).toHaveLength(0);
  });

  it('asks about a seat in the cart there as well', async () => {
    const page = inVenue();
    page.setPending(null);
    const tree = await mount();
    await act(async () => { page.retap(pickerSnapshot().selection[0]); });
    expect(find(tree, 'seatLayerConfirmPrimary').props.accessibilityLabel).toBe('removeSeat');
    expect(flat(find(tree, 'seatLayerConfirmCard')).maxWidth).toBe(seatLayerPickerTokens.size.confirmCardImmersiveMaxWidth);
    await act(async () => { find(tree, 'seatLayerConfirmPrimary').props.onPress(); });
    expect(page.commands).toContainEqual(['removeCartLine', 'inventory-a']);
  });
});

describe('§3.8.5 a tap beside the card', () => {
  async function beside(props: Record<string, unknown> = {}) {
    const holder: { current: (() => void) | undefined } = { current: undefined };
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(React.createElement(SeatLayerPickerOutsideAnswerContext.Provider, { value: holder },
        React.createElement(SeatLayerConfirmCard, props)));
    });
    return { tree, tap: () => act(async () => { holder.current?.(); }) };
  }

  it('gives an added seat back, once', async () => {
    const page = setup();
    const onAction = vi.fn();
    const { tap } = await beside({ onAction });
    await tap();
    await tap();
    expect(page.counts()).toEqual({ confirmed: 0, cancelled: 1 });
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ action: 'cancel' }));
  });

  it('leaves a seat of the cart where it is', async () => {
    const page = setup();
    page.setPending(null);
    const { tree, tap } = await beside();
    await act(async () => { page.retap(pickerSnapshot().selection[0]); });
    expect(findAll(tree, 'seatLayerConfirmCard').length).toBeGreaterThan(0);
    await tap();
    expect(findAll(tree, 'seatLayerConfirmCard')).toHaveLength(0);
    expect(page.commands.filter(([name]) => name === 'removeCartLine')).toEqual([]);
    expect(page.counts()).toEqual({ confirmed: 0, cancelled: 0 });
  });
});
