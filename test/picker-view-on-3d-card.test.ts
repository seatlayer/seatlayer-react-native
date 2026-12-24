import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The animations started, and whether the buyer asked for less movement. */
const motion = vi.hoisted(() => ({ reduced: false, started: [] as { duration: number; toValue: number }[] }));

vi.mock('react-native', () => {
  class Value {
    constructor(public value: number) {}
    setValue(next: number) { this.value = next; }
    interpolate({ outputRange: [from, to] }: { outputRange: (number | string)[] }) {
      return typeof from === 'number' && typeof to === 'number' ? from + (to - from) * this.value : to;
    }
  }
  const animation = (onDone?: () => void) => ({
    start: (done?: (result: { finished: boolean }) => void) => { onDone?.(); done?.({ finished: true }); },
    stop: () => undefined,
  });
  return {
    AccessibilityInfo: {
      setAccessibilityFocus: () => undefined,
      isReduceMotionEnabled: async () => motion.reduced,
      addEventListener: () => ({ remove: () => undefined }),
    },
    Animated: {
      View: 'Animated.View', Value,
      timing: (value: Value, config: { duration: number; toValue: number }) => animation(() => {
        motion.started.push({ duration: config.duration, toValue: config.toValue });
        value.setValue(config.toValue);
      }),
      sequence: () => animation(), delay: () => animation(), loop: () => animation(),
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
vi.mock('../src/picker/SeatLayerPickerDecisionPrompts', () => ({ SeatLayerPickerSeatTierSelector: () => null }));

import { SeatLayerConfirmCard } from '../src/picker/SeatLayerConfirmCard';
import { seatLayerPickerAssetLoaderFor } from '../src/picker/seatConfirmationRemoval';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const drawn = 'data:image/jpeg;base64,ZHJhd24=';
const photograph = 'data:image/jpeg;base64,cGhvdG8=';
const reference = '/pub/events/event/assets/a1';
const { thumbOut, crossfade } = seatLayerPickerTokens.motion.duration;

const seatOf = (id: string, extra: object = {}) => ({
  id, label: `label-${id}`, categoryKey: 'gold', sectionLabel: 'Orchestra', rowLabel: 'A', seatNumber: '12',
  price: 42, currency: 'USD', ...extra,
});
const withPhoto = { seatViewThumb: { reference, kind: 'real' } };

/** The buyer over the 3D venue, on a page that draws a seat's view with `answer`. */
function venue(options: {
  answer?: (seatId: string) => Promise<string | null>;
  capabilities?: string[];
  photo?: string | null;
  seat?: ReturnType<typeof seatOf>;
  still?: boolean;
  thumbnails?: boolean;
} = {}) {
  const seat = options.seat ?? seatOf('seat-a');
  const commands: unknown[][] = [];
  const errors: unknown[] = [];
  const retapped = new Set<(seat: unknown) => void>();
  const seatViewHeard = new Set<() => void>();
  let seatView: { seatId: string } | undefined;
  let current: Record<string, any> = {
    sessionId: 'runtime', revision: 1, categories: [{ key: 'gold', label: 'Gold', color: '#F5E663', price: 42 }],
    sections: [{ id: 'orchestra', label: 'Orchestra' }], map: { buyerView: 'venue3d' }, selection: [seat], cartLines: [],
    currency: 'USD', hold: { active: false }, capabilities: options.capabilities ?? ['venue3d', 'seatView', 'tiers'],
  };
  const controller = {
    getSnapshot: () => current,
    mapController: {
      isReady: true,
      supportsPickerCapability: (value: string) => value === 'seat-view-thumbnail-v1' ? options.thumbnails === true : value === 'tiers',
      supportsPickerCommand: (value: string) => value === 'picker.setSeatTier',
    },
    get supportsSeatStill() { return options.still !== false; },
    seatStill: (...args: [string]) => {
      commands.push(['seatStill', ...args]);
      return (options.answer ?? (async () => drawn))(...args);
    },
    get supportsSeatView() { return true; },
    get supportsVenue3D() { return true; },
    get supportsNativeSeatViewChrome() { return true; },
    setSelectionFocus: async () => undefined,
    removeCartLine: async (label: string) => { commands.push(['removeCartLine', label]); },
    subscribeSeatRetap: (listener: (value: unknown) => void) => { retapped.add(listener); return () => retapped.delete(listener); },
    openSeatView: async (id: string) => { commands.push(['openSeatView', id]); env.panorama(id); },
    setBuyerView: async (...args: unknown[]) => { commands.push(['setBuyerView', ...args]); },
    getSeatView: () => seatView,
    subscribeSeatView: (listener: () => void) => { seatViewHeard.add(listener); return () => seatViewHeard.delete(listener); },
  };
  scope = {
    controller, snapshot: current, pendingSeat: seat, sessionId: 1, isBusy: false, readOnly: false,
    configuration: { event: 'event', buyerAccessToken: { token: 't' } },
    confirmPending: () => undefined, cancelPending: async () => true,
    reportError: (error: unknown) => errors.push(error), styles: {},
    formatMoney: (amount: number) => `$${amount}`,
    strings: { translate: (key: string, opts?: { values?: Record<string, string> }) => key === 'seatIdentity' ? opts?.values?.parts ?? '' : key },
    resolvedTheme: { colors: { surface: '#fff', divider: '#ccc', accent: '#06f', text: '#111', onAccent: '#fff' }, fontFamily: 'Brand' },
  };
  const loader = seatLayerPickerAssetLoaderFor(scope as never)!;
  const load = vi.spyOn(loader, 'load').mockImplementation(async () => options.photo ?? undefined);
  const env = {
    commands, errors, load,
    stills: () => commands.filter(([name]) => name === 'seatStill'),
    /** A new snapshot, with the buyer at `target`'s own place or over the venue. */
    look: (target: string | undefined, next: Record<string, unknown> = {}) => {
      current = { ...current, revision: current.revision + 1, map: { buyerView: 'venue3d', view3DTargetSeatId: target }, ...next };
      scope = { ...scope, snapshot: current };
    },
    ask: (next: unknown) => { scope = { ...scope, pendingSeat: next }; },
    set: (next: object) => { scope = { ...scope, ...next }; },
    retap: (next: unknown) => { for (const listener of [...retapped]) listener(next); },
    panorama: (seatId: string | undefined) => {
      seatView = seatId === undefined ? undefined : { seatId };
      for (const listener of [...seatViewHeard]) listener();
    },
  };
  return env;
}

const card = (props: object = {}) => React.createElement(SeatLayerConfirmCard, props);
const mounted: ReactTestRenderer[] = [];
async function mount(props: object = {}): Promise<ReactTestRenderer> {
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(card(props)); });
  mounted.push(tree);
  return tree;
}
const redraw = (tree: ReactTestRenderer, props: object = {}) => act(async () => { tree.update(card(props)); });
const all = (tree: ReactTestRenderer, testID: string) =>
  tree.root.findAll((node) => typeof node.type === 'string' && node.props.testID === testID);
const frame = (tree: ReactTestRenderer) => all(tree, 'seatLayerConfirmView')[0];
const picture = (tree: ReactTestRenderer) => all(tree, 'seatLayerConfirmViewPicture')[0]?.props.source.uri;
const flat = (node: ReactTestInstance | undefined) => Object.assign({}, ...[node?.props.style].flat(4)) as Record<string, any>;
const height = (tree: ReactTestRenderer) => flat(frame(tree)).height as number;
const press = (tree: ReactTestRenderer) => act(async () => { frame(tree)!.props.onPress(); });
/** The card's own "View from here", in the answer row or beside the passport. */
const ownButton = (tree: ReactTestRenderer) => all(tree, 'seatLayerConfirmSeatView').length;
const later = () => {
  let settle!: (value: string | null) => void;
  const promise = new Promise<string | null>((resolve) => { settle = resolve; });
  return { promise, settle: (value: string | null) => act(async () => { settle(value); }) };
};

beforeEach(() => { motion.reduced = false; motion.started.length = 0; });
afterEach(async () => {
  await act(async () => { for (const tree of mounted.splice(0)) tree.unmount(); });
  vi.restoreAllMocks();
});

describe('the view from a seat at the top of its card in 3D', () => {
  it('opens the card with the picture the page draws', async () => {
    const env = venue();
    const tree = await mount();
    expect(env.stills()).toEqual([['seatStill', 'seat-a']]);
    expect(picture(tree)).toBe(drawn);
    // Edge to edge above the seat's name, inside the box that clips to the card's corners.
    const clip = all(tree, 'seatLayerConfirmCardSurface')[0]!.children[0] as ReactTestInstance;
    const [first, second] = tree.root.findAll((node) => node.type === 'Animated.View' as never && node.props.onLayout !== undefined
      || node.props.testID === 'seatLayerConfirmIdentity').slice(1);
    expect(flat(clip).overflow).toBe('hidden');
    expect(first!.findAll((node) => node.props.testID === 'seatLayerConfirmView').length).toBeGreaterThan(0);
    expect(second!.props.testID).toBe('seatLayerConfirmIdentity');
    expect(flat(first)).toMatchObject({ height: height(tree), overflow: 'hidden', width: '100%' });
    // 16:9 of 340 would be 191: more than its share of the window.
    expect(height(tree)).toBeCloseTo(844 * 0.22);
    // One way to look: the picture's.
    expect(ownButton(tree)).toBe(0);
    expect(all(tree, 'seatLayerConfirmPhotoStrip')).toHaveLength(0);
  });

  it('is 16:9 of the width it is laid out in', async () => {
    venue();
    const tree = await mount();
    const room = tree.root.findAll((node) => node.type === 'Animated.View' as never && flat(node).width === '100%' && node.props.onLayout !== undefined
      && node.props.testID === undefined)[0]!;
    await act(async () => { room.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 185 } } }); });
    expect(height(tree)).toBe(180);
  });

  it('is one button for a screen reader, with its words drawn on it', async () => {
    venue();
    const button = frame(await mount())!;
    expect(button.type).toBe('Pressable');
    expect(button.props).toMatchObject({
      accessibilityLabel: 'viewFromThisSeat', accessibilityRole: 'button', accessibilityState: { busy: false, disabled: false }, disabled: false,
    });
    expect(button.findAll((node) => node.type === 'Pressable' as never)).toHaveLength(1);
    const words = button.findAllByType('Text' as never);
    expect(words.map((node) => node.props.children)).toEqual(['viewFromHere']);
    expect(flat(words[0]!.parent as ReactTestInstance)).toMatchObject({ bottom: 8, position: 'absolute', start: 8 });
  });

  it('goes to the seat on a press, steps back there, and is there at once afterwards', async () => {
    const env = venue();
    const seen: string[] = [];
    const props = { onAction: ({ action }: { action: string }) => { seen.push(action); } };
    const tree = await mount(props);
    await press(tree);
    expect(env.commands).toContainEqual(['setBuyerView', 'venue3d', { flyToSeatId: 'seat-a' }]);
    expect(seen).toEqual(['venue3d']);
    env.look('seat-a');
    await redraw(tree, props);
    expect(frame(tree)).toBeUndefined();
    expect(ownButton(tree)).toBe(1);
    expect(all(tree, 'seatLayerConfirmPrimary')).toHaveLength(1);
    motion.started.length = 0;
    env.look(undefined);
    await redraw(tree, props);
    expect(picture(tree)).toBe(drawn);
    expect(ownButton(tree)).toBe(0);
    // The frame comes back; the picture in it does not fade in again.
    expect(motion.started).toEqual([{ duration: thumbOut, toValue: 1 }]);
    expect(env.stills()).toHaveLength(1);
    expect(env.errors).toEqual([]);
  });

  it('keeps a picture that lands while the buyer is at the seat', async () => {
    const answer = later();
    const env = venue({ answer: () => answer.promise });
    const tree = await mount();
    env.look('seat-a');
    await redraw(tree);
    await answer.settle(drawn);
    expect(frame(tree)).toBeUndefined();
    env.look(undefined);
    await redraw(tree);
    expect(picture(tree)).toBe(drawn);
    expect(env.stills()).toHaveLength(1);
  });

  it('keeps it too while the 360° view covers the card', async () => {
    const env = venue();
    let tree = await mount();
    env.look('seat-a');
    await redraw(tree);
    await act(async () => { env.panorama('seat-a'); });
    expect(all(tree, 'seatLayerConfirmCard')).toHaveLength(0);
    // The ready-made layout takes the card off altogether for that view.
    await act(async () => { tree.unmount(); });
    env.panorama(undefined);
    tree = await mount();
    env.look(undefined);
    await redraw(tree);
    expect(picture(tree)).toBe(drawn);
    expect(env.stills()).toHaveLength(1);
    // A question that ends takes its picture along.
    await act(async () => { tree.unmount(); });
    await mount();
    expect(env.stills()).toHaveLength(2);
  });

  it('has its height from the start, and fades the picture in', async () => {
    const answer = later();
    venue({ answer: () => answer.promise });
    const tree = await mount();
    const before = height(tree);
    expect(before).toBeGreaterThan(84);
    expect(picture(tree)).toBeUndefined();
    motion.started.length = 0;
    await answer.settle(drawn);
    expect(height(tree)).toBe(before);
    expect(picture(tree)).toBe(drawn);
    expect(motion.started).toEqual([{ duration: crossfade, toValue: 1 }]);
  });

  it('moves nothing where the buyer asked for less movement', async () => {
    motion.reduced = true;
    const answer = later();
    const env = venue({ answer: () => answer.promise });
    const tree = await mount();
    motion.started.length = 0;
    await answer.settle(drawn);
    expect(picture(tree)).toBe(drawn);
    env.look('seat-a');
    await redraw(tree);
    expect(frame(tree)).toBeUndefined();
    expect(motion.started).toEqual([{ duration: 0, toValue: 0 }]);
  });

  it.each([
    ['answers none', async () => null],
    ['fails', async () => { throw new Error('no'); }],
  ])('leaves no empty frame where the page %s', async (_what, answer) => {
    const env = venue({ answer });
    const tree = await mount();
    expect(frame(tree)).toBeUndefined();
    expect(motion.started).toContainEqual({ duration: thumbOut, toValue: 0 });
    expect(ownButton(tree)).toBe(1);
    expect(env.errors).toEqual([]);
    env.look('seat-a');
    await redraw(tree);
    env.look(undefined);
    await redraw(tree);
    expect(env.stills()).toHaveLength(1);
  });

  it('leaves none either where the picture cannot be shown', async () => {
    venue();
    const tree = await mount();
    await act(async () => { all(tree, 'seatLayerConfirmViewPicture')[0]!.props.onError(); });
    expect(frame(tree)).toBeUndefined();
    expect(ownButton(tree)).toBe(1);
  });

  it('is the card it was where there is nothing to show', async () => {
    const bare = async (options: Parameters<typeof venue>[0], props = {}, change?: (env: ReturnType<typeof venue>) => void) => {
      const env = venue(options);
      change?.(env);
      const tree = await mount(props);
      expect(frame(tree)).toBeUndefined();
      expect(env.stills()).toHaveLength(0);
      expect(motion.started.filter(({ duration }) => duration === thumbOut)).toEqual([]);
      expect(tree.root.findAll((node) => node.type === 'Animated.View' as never && flat(node).overflow === 'hidden')).toHaveLength(0);
      motion.started.length = 0;
      return tree;
    };
    // A page that draws none, a card without 3D, and one that may not show the view.
    expect(ownButton(await bare({ still: false }))).toBe(1);
    expect(ownButton(await bare({}, { show3D: false }))).toBe(1);
    expect(ownButton(await bare({}, { showSeatView: false }))).toBe(0);
    await bare({ capabilities: ['venue3d'] });
    // Over the map, and at the seat itself.
    await bare({}, {}, (env) => env.look(undefined, { map: { buyerView: 'map' } }));
    expect(ownButton(await bare({}, {}, (env) => env.look('seat-a')))).toBe(1);
  });

  it('shows none for a whole suite', async () => {
    const suite = { id: 'suite-1', name: 'Box 4' };
    const env = venue({ seat: seatOf('seat-a', { suite }) });
    env.look(undefined, { suites: [{ id: 'suite-1', name: 'Box 4', categoryKey: 'gold', seatIds: ['seat-a'], price: 900, currency: 'USD', seats: 1 }] });
    expect(frame(await mount())).toBeUndefined();
    expect(env.stills()).toHaveLength(0);
  });

  it('takes the venue’s own photograph first, and a press opens it', async () => {
    const env = venue({ photo: photograph, seat: seatOf('seat-a', withPhoto), thumbnails: true });
    const tree = await mount();
    expect(picture(tree)).toBe(photograph);
    expect(env.load).toHaveBeenCalledTimes(1);
    expect(env.stills()).toHaveLength(0);
    await press(tree);
    expect(env.commands).toEqual([['openSeatView', 'seat-a']]);
    await act(async () => { env.panorama(undefined); });
    expect(picture(tree)).toBe(photograph);
    expect(env.load).toHaveBeenCalledTimes(1);
  });

  it('draws the view where the photograph does not arrive', async () => {
    const env = venue({ photo: null, seat: seatOf('seat-a', withPhoto), thumbnails: true });
    const tree = await mount();
    expect(env.load).toHaveBeenCalledTimes(1);
    expect(env.stills()).toHaveLength(1);
    expect(picture(tree)).toBe(drawn);
  });

  it('shows a photograph also where no picture can be drawn, and leaves when it does not arrive', async () => {
    const options = { seat: seatOf('seat-a', withPhoto), still: false, thumbnails: true };
    venue({ ...options, photo: photograph });
    expect(picture(await mount({ show3D: false }))).toBe(photograph);
    venue({ ...options, photo: null });
    expect(frame(await mount())).toBeUndefined();
  });

  it('is lower beside ticket types and where the card has little room', async () => {
    const tiers = [{ id: 'adult', name: 'Adult', price: 42 }, { id: 'child', name: 'Child', price: 20 }];
    const env = venue({ seat: seatOf('seat-a', { tierId: 'adult', tiers }) });
    const tree = await mount();
    expect(height(tree)).toBe(84);
    env.set({ isBusy: true });
    await redraw(tree);
    expect(height(tree)).toBe(84);
    venue({ seat: seatOf('seat-a', { tierId: 'adult', tiers: tiers.slice(0, 1) }) });
    expect(height(await mount())).toBeCloseTo(844 * 0.22);
    venue();
    expect(height(await mount({ maxHeight: 299 }))).toBe(84);
    venue();
    expect(height(await mount({ maxHeight: 300 }))).toBeCloseTo(844 * 0.22);
  });

  it('does nothing while the card is busy', async () => {
    const env = venue();
    env.set({ isBusy: true });
    const button = frame(await mount())!;
    expect(button.props).toMatchObject({ accessibilityState: { disabled: true }, disabled: true });
  });

  it('leaves the row with the passport to the passport', async () => {
    const seatViewConfidence = {
      headline: 'Built from the venue plan', model: 'm', reality: 'r', coverage: 'c', provenance: 'p', freshness: 'f', limitations: [],
    };
    const env = venue({ seat: seatOf('seat-a', { seatViewConfidence }), thumbnails: true });
    const props = { onSeatConfidence: () => undefined };
    const tree = await mount(props);
    expect(frame(tree)).toBeDefined();
    expect([all(tree, 'seatLayerConfirmPassport').length, ownButton(tree)]).toEqual([1, 0]);
    env.look('seat-a');
    await redraw(tree, props);
    expect([all(tree, 'seatLayerConfirmPassport').length, ownButton(tree)]).toEqual([1, 1]);
  });

  it('starts anew for another seat, and drops the answer for the one before', async () => {
    const answers: Record<string, ReturnType<typeof later>> = { 'seat-a': later(), 'seat-b': later() };
    const env = venue({ answer: (id) => answers[id]!.promise });
    const tree = await mount();
    const next = seatOf('seat-b');
    env.look(undefined, { selection: [seatOf('seat-a'), next] });
    env.ask(next);
    await redraw(tree);
    await answers['seat-a']!.settle('data:image/jpeg;base64,b2xk');
    expect(frame(tree)).toBeDefined();
    expect(picture(tree)).toBeUndefined();
    await answers['seat-b']!.settle(drawn);
    expect(picture(tree)).toBe(drawn);
    expect(env.stills()).toEqual([['seatStill', 'seat-a'], ['seatStill', 'seat-b']]);
  });

  it('stands on the question to take a seat out as well, for each seat its own', async () => {
    const env = venue({ answer: async (id) => `data:image/jpeg;base64,${id}` });
    const [first, second] = [seatOf('seat-a'), seatOf('seat-b')];
    env.look(undefined, { selection: [first, second] });
    env.ask(null);
    const tree = await mount();
    await act(async () => { env.retap(first); });
    expect(all(tree, 'seatLayerConfirmPrimary')[0]!.props.accessibilityLabel).toBe('removeSeat');
    expect(picture(tree)).toBe('data:image/jpeg;base64,seat-a');
    await press(tree);
    expect(env.commands).toContainEqual(['setBuyerView', 'venue3d', { flyToSeatId: 'seat-a' }]);
    await act(async () => { env.retap(second); });
    expect(picture(tree)).toBe('data:image/jpeg;base64,seat-b');
    expect(env.stills()).toHaveLength(2);
    // The view from a seat covers the map, and the card's picture with it.
    await act(async () => { env.panorama('seat-b'); });
    expect(frame(tree)).toBeUndefined();
  });
});
