// The venue's own blocks stand on the page while it builds the map. The page
// draws them and says so; what this file holds is what the app asks for, and
// that its own loading picture gives way to them and to nothing else. All of it
// runs on the real scope, chart and bridge, over a web view that only records.
import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Frame = Readonly<{ k: string; t: string; id?: string; p?: any }>;

const state = vi.hoisted(() => ({
  dark: false,
  reduced: false,
  window: { width: 390, height: 844, fontScale: 1 },
  /** Every web view that was mounted, in order, with what it was sent. */
  pages: [] as Array<{ frames: Array<{ k: string; t: string; id?: string; p?: any }>; hear: (event: unknown) => void }>,
  fades: [] as Array<Record<string, unknown>>,
}));

vi.mock('react-native', () => ({
  AccessibilityInfo: {
    addEventListener: () => ({ remove: () => {} }), announceForAccessibility: () => {}, isBoldTextEnabled: async () => false,
    isReduceMotionEnabled: async () => state.reduced, isScreenReaderEnabled: async () => false,
  },
  // A fade that is half way after half of its time, on the test's clock.
  Animated: {
    View: 'Animated.View',
    Value: class { constructor(public value: number) {} setValue(value: number) { this.value = value; } },
    timing: (target: { value: number }, config: { duration: number; toValue: number }) => {
      state.fades.push(config);
      let timers: Array<ReturnType<typeof setTimeout>> = [];
      return {
        start: () => {
          const from = target.value;
          timers = [.5, 1].map((share) => setTimeout(() => { target.value = from + (config.toValue - from) * share; }, config.duration * share));
        },
        stop: () => { timers.forEach(clearTimeout); },
      };
    },
  },
  AppState: { currentState: 'active', addEventListener: () => ({ remove: () => {} }) },
  Easing: { bezier: (...curve: number[]) => curve }, I18nManager: { isRTL: false }, PixelRatio: { getFontScale: () => 1 },
  Platform: { OS: 'ios', select: (choice: { ios: unknown }) => choice.ios }, Pressable: 'Pressable', ScrollView: 'ScrollView', StatusBar: 'StatusBar',
  StyleSheet: {
    create: <T,>(value: T) => value, flatten: (value: unknown) => Object.assign({}, ...[value].flat(9)), hairlineWidth: 1,
    absoluteFill: { position: 'absolute' }, absoluteFillObject: { position: 'absolute' },
  },
  Text: 'Text', View: 'View', useColorScheme: () => (state.dark ? 'dark' : 'light'), useWindowDimensions: () => state.window,
}));
vi.mock('../src/picker/loadingBreath', () => ({ useSeatLayerPickerLoadingBreath: () => 1 }));
vi.mock('react-native-webview', async () => {
  const { Component, createElement } = await import('react');
  return {
    WebView: class extends Component<{ source: { uri: string }; onMessage: (event: unknown) => void }> {
      private readonly page = {
        frames: [] as Frame[],
        hear: (data: unknown) => this.props.onMessage({ nativeEvent: { data: JSON.stringify(data), url: this.props.source.uri } }),
      };
      constructor(props: never) { super(props); state.pages.push(this.page); }
      injectJavaScript(script: string): void {
        const frame = JSON.parse(JSON.parse(/recv\((".*")\); true;$/s.exec(script)![1]!)) as Frame;
        this.page.frames.push(frame);
        if (frame.k === 'cmd') queueMicrotask(() => { this.page.hear({ sl: 1, k: 'res', t: frame.t, id: frame.id, p: {} }); });
      }
      override render() { return createElement('web-view'); }
    },
  };
});
vi.mock('../src/picker/SeatLayerMapControls', () => ({ SeatLayerMapControls: 'controls', seatLayerPickerMapControlsEdgeInset: 12, seatLayerPickerMapControlsRailTop: 8 }));
vi.mock('../src/picker/accessibility', () => ({ SeatLayerPickerAccessibilityFilters: 'accessibility', canRenderSeatLayerPickerAccessibilityFilters: () => false }));
vi.mock('../src/picker/SeatLayerConfirmCard', () => ({ SeatLayerConfirmCard: 'confirm', seatLayerPickerConfirmCardRoom: () => 400 }));
vi.mock('../src/picker/SeatLayerPickerSeatConfirmation', () => ({ SeatLayerPickerSeatConfirmation: 'wide-confirm' }));
vi.mock('../src/picker/SeatLayerSuiteRequestCard', () => ({ SeatLayerSuiteRequestCard: 'suite-request' }));
vi.mock('../src/picker/SpotlightGlass', () => ({ SpotlightGlass: 'spotlight' }));
vi.mock('../src/picker/SeatLayerPickerDecisionPrompts', () => ({ SeatLayerPickerGAPrompt: 'ga-prompt', SeatLayerPickerTablePrompt: 'table-prompt' }));
vi.mock('../src/picker/header', () => ({ SeatLayerPickerHeader: 'header' }));
vi.mock('../src/picker/SeatLayerPriceLegend', () => ({ SeatLayerPriceLegend: 'legend' }));
vi.mock('../src/picker/SeatLayerPickerWidePanel', () => ({ SeatLayerPickerWidePanel: 'wide-panel' }));
vi.mock('../src/picker/SeatLayerFloorStrip', () => ({ SeatLayerMeasuredFloorStrip: 'floors' }));
vi.mock('../src/picker/SeatLayerPickerFloorSelector', () => ({ SeatLayerPickerFloorSelector: 'floor-selector' }));
vi.mock('../src/picker/SeatLayerPickerSectionNavigator', () => ({ SeatLayerPickerSectionNavigator: 'section-navigator' }));
vi.mock('../src/picker/SeatLayerCartSheet', () => ({ SeatLayerCartSheet: 'cart-sheet', SeatLayerBookButton: 'checkout' }));
vi.mock('../src/picker/SeatLayerCartList', () => ({ SeatLayerCartList: 'cart-list' }));
vi.mock('../src/picker/SeatLayerBestSeatsForm', () => ({ SeatLayerBestSeatsForm: 'best-seats' }));
vi.mock('../src/picker/SeatLayerHoldLapseNotice', () => ({ SeatLayerHoldLapseNotice: 'hold-lapse' }));
vi.mock('../src/picker/SeatLayerSeatPanoramaChrome', () => ({ SeatLayerSeatPanoramaChrome: 'panorama' }));
vi.mock('../src/picker/SeatLayerVenue3DChrome', () => ({ SeatLayerVenue3DChrome: 'venue' }));
vi.mock('../src/picker/actionError', () => ({ SeatLayerPickerActionError: 'action-error' }));
vi.mock('../src/picker/connectionStatus', () => ({ SeatLayerPickerConnectionStatus: 'connection', seatLayerPickerWideConnectionPlace: () => ({}) }));
vi.mock('../src/picker/systemStatusBar', () => ({ SeatLayerPickerSystemStatusBar: 'system-bars' }));
vi.mock('../src/picker/scopeBackHandler', () => ({ SeatLayerPickerScopeBackHandler: 'back-handler' }));
vi.mock('../src/picker/SeatLayerDockBar', () => ({ SeatLayerDockBar: 'dock' }));
vi.mock('../src/picker/SeatLayerPickerStateOverlays', () => ({ SeatLayerPickerSoldOutOverlay: 'sold-out', SeatLayerPickerBookedOverlay: 'booked' }));
vi.mock('../src/picker/SeatLayerPickerAccessPanel', () => ({ SeatLayerPickerAccessPanel: 'access-panel', SeatLayerPickerSalesClosedStatement: 'sales-closed' }));
vi.mock('../src/picker/SeatLayerHoldOwnershipNotice', () => ({ SeatLayerHoldOwnershipNotice: 'hold-ownership' }));
vi.mock('../src/picker/SeatLayerPickerToast', () => ({
  SeatLayerPickerToastLayer: 'toast-layer', useSeatLayerPickerToastQueue: () => ({ queue: { current: null }, show: () => {} }),
}));

import { pickerBridgeProfile } from '../src/bridge/profile';
import { SeatLayerPickerController } from '../src/picker/controller';
import { seatLayerPickerSnapshotSchema } from '../src/picker/models';
import type { SeatLayerPickerScopeProps } from '../src/picker/pickerScopeTypes';
import { SeatLayerPickerAdaptiveLayout, type SeatLayerPickerAdaptiveLayoutProps } from '../src/picker/SeatLayerPickerAdaptiveLayout';
import { SeatLayerPickerChart, type SeatLayerPickerChartProps } from '../src/picker/SeatLayerPickerChart';
import { SeatLayerPickerScope } from '../src/picker/SeatLayerPickerScope';
import { SeatLayerPickerLoadingView, seatLayerPickerSlowOpeningMs } from '../src/picker/status';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatLayerVenueSketchConfig } from '../src/picker/venueSketch';
import { useSeatLayerVenueShown } from '../src/picker/venueSketchHooks';

const shown = 'picker.venueShown';
const loading = 'Loading seat map…';
const slow = 'The seat map is taking longer to load. Please wait…';
const { color } = seatLayerPickerTokens;
const profile = pickerBridgeProfile({ config: { enable3D: true, enableSeatView: true } });
const corner = { width: 60, height: 152 };
const phone = { top: 0, right: 0, bottom: 0, left: 0, corner };
const phoneBand = { ...phone, top: 56 };

let controller: SeatLayerPickerController;
let tree: ReactTestRenderer | undefined;
let revision: number;

const page = () => state.pages[state.pages.length - 1]!;
const event = (type: string, payload: unknown = {}) => { revision += 1; page().hear({ sl: 1, k: 'evt', t: type, n: revision, p: payload }); };
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const venueShows = () => act(async () => { event(shown); });

/** The page answers: it names what it can do, and is sent its start. */
async function hello(): Promise<void> {
  await act(async () => {
    page().hear({ sl: 1, k: 'hello', t: 'hello', p: {
      protocol: { min: 2, max: 2 },
      capabilities: [...profile.requiredCapabilities, 'native-chrome-contract-v1', 'viewport-insets-v1', 'zoom', 'venue-sketch-v1'],
      commands: [...profile.requiredCommands, 'picker.setViewportInsets'], events: ['sys.ready', 'picker.snapshot', shown],
    } });
  });
}
const ready = () => act(async () => {
  event('sys.ready', { protocol: 2, snapshot: {
    schema: seatLayerPickerSnapshotSchema, sessionId: 'session', revision: 1, event: { key: 'ev', name: 'Event', currency: 'EUR' }, branding: {},
    catalog: { categories: [{ key: 'standard', label: 'Standard', color: '#336699', available: 40 }] },
    map: { buyerView: 'map' }, features: { venue3d: true }, selection: { seats: [] }, cart: { items: [] }, hold: {}, access: {},
  } });
});
const asked = () => page().frames.find((frame) => frame.k === 'init')!.p.config.venueSketch as Record<string, unknown> | undefined;
const reported = () => page().frames.filter((frame) => frame.t === 'picker.setViewportInsets').map((frame) => frame.p);

type Scoped = Partial<SeatLayerPickerScopeProps>;
const scoped = (child: React.ReactElement, props: Scoped = {}) =>
  React.createElement(SeatLayerPickerScope, { configuration: { event: 'ev' }, controller, locale: 'en', ...props }, child);
const readyMade = (layout: Partial<SeatLayerPickerAdaptiveLayoutProps> = {}, props?: Scoped) =>
  scoped(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: () => undefined, ...layout }), props);
const ownMap = (props: SeatLayerPickerChartProps = {}) => scoped(React.createElement(SeatLayerPickerChart, props));

const nodes = (test: (node: ReactTestInstance) => boolean): ReactTestInstance[] =>
  tree!.root.findAll((node) => typeof node.type === 'string' && test(node));
const find = (id: string): ReactTestInstance | undefined => nodes((node) => node.props.testID === id)[0];
const style = (node: ReactTestInstance): Record<string, any> => Object.assign({}, ...[node.props.style].flat(9));
const words = () => nodes((node) => (node.type as string) === 'Text').map((node) => node.props.children as string);
/** The rings of the silhouette. */
const rings = () => nodes((node) => (node.type as string) === 'View' && style(node).borderRadius === 999 && style(node).borderWidth === 16);
const covers = ['seatlayer-status-cover', 'seatlayer-loading-surface'];
/** How much of the cover, and of the picture on it, can be seen. */
const strengths = (): number[] => {
  const layers = nodes((node) => (node.type as string) === 'Animated.View' && node.props.testID !== 'seatlayer-loading-venue');
  return layers.length > 0
    ? layers.map((layer) => style(layer).opacity.value)
    : covers.map((id) => (style(find(id)!).backgroundColor === undefined ? 0 : 1));
};

/** Mounts a picker, and has the page answer before it has a map. */
async function open(element: React.ReactElement): Promise<void> {
  await act(async () => { tree = create(element); });
  const layout = tree!.root.findAll((node) => typeof node.type === 'string' && String(node.props.testID).startsWith('seatlayer-adaptive-') && node.props.onLayout)[0];
  await act(async () => { layout?.props.onLayout({ nativeEvent: { layout: { width: state.window.width, height: state.window.height } } }); });
  await wait(1);
  await hello();
}
async function close(): Promise<void> {
  await act(async () => { tree?.unmount(); });
  tree = undefined;
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(state, { dark: false, reduced: false, window: { width: 390, height: 844, fontScale: 1 }, pages: [], fades: [] });
  revision = 0;
  controller = new SeatLayerPickerController();
});
afterEach(async () => {
  await close();
  controller.dispose();
  vi.useRealTimers();
});

describe('what the app asks for', () => {
  it('is its colours, and the places of its controls on a phone', async () => {
    await open(readyMade());
    expect(asked()).toEqual({ ground: '#e9edf4', ink: color.light.text.toLowerCase(), insets: phone, insets3D: phoneBand });
  });

  it('is no place for a control the wide map has beside it', async () => {
    state.window = { width: 1180, height: 820, fontScale: 1 };
    await open(readyMade());
    expect(asked()).toEqual({ ground: '#e9edf4', ink: color.light.text.toLowerCase() });
  });

  it('is no place for a control the app left out', async () => {
    for (const options of [{ enable3D: false }, { chrome: { map3D: false } }]) {
      await open(readyMade({ options }));
      expect(asked()).toEqual({ ground: '#e9edf4', ink: color.light.text.toLowerCase(), insets: phone });
      await close();
    }
    await open(readyMade({ options: { chrome: { mapControls: false } } }));
    expect(Object.keys(asked()!)).toEqual(['ground', 'ink']);
  });

  it('is the colours of the dark side, or the app’s own', async () => {
    state.dark = true;
    await open(readyMade());
    expect(asked()).toMatchObject({ ground: color.dark.mapBackground.toLowerCase(), ink: color.dark.text.toLowerCase() });
    await close();
    await open(readyMade({}, { themeMode: 'light', themeOptions: { theme: { colors: { mapBackground: '#F6F1E6', text: 'rgba(22, 34, 31, 0.9)' } } } }));
    expect(asked()).toMatchObject({ ground: '#f6f1e6', ink: '#16221f' });
  });

  it('is nothing under a loading picture of the app’s own', async () => {
    await open(readyMade({ builders: { loading: () => React.createElement('own-loading') } }));
    expect(asked()).toBeUndefined();
  });

  it('is nothing in a layout of the app’s own, unless it says so', async () => {
    await open(ownMap());
    expect(asked()).toBeUndefined();
    await close();
    await open(ownMap({ showVenueWhileLoading: true }));
    expect(asked()).toEqual({ ground: '#e9edf4', ink: color.light.text.toLowerCase() });
    await close();
    await open(ownMap({ showVenueWhileLoading: true, style: { backgroundColor: '#123456' } }));
    expect(asked()).toMatchObject({ ground: '#123456' });
    await close();
    // The app's own picture shows through a ground like these.
    for (const backgroundColor of ['transparent', '#12345680', 'rgba(0, 0, 0, 0.5)']) {
      await open(ownMap({ showVenueWhileLoading: true, style: [{ flex: 1 }, { backgroundColor }] }));
      expect(asked()).toBeUndefined();
      await close();
    }
  });

  it('can be nothing in the ready-made layout too, where the app draws the map itself', async () => {
    const map = () => React.createElement(SeatLayerPickerChart, { showVenueWhileLoading: false });
    await open(readyMade({ builders: { map } }));
    expect(asked()).toBeUndefined();
  });

  it('is the same for as long as the page lives', async () => {
    await act(async () => { tree = create(readyMade()); });
    // Changed before the page has answered, and again after it.
    state.dark = true;
    await act(async () => { tree!.update(readyMade({ builders: { loading: () => null } })); });
    await wait(1);
    await hello();
    const first = asked();
    expect(first).toEqual({ ground: '#e9edf4', ink: color.light.text.toLowerCase(), insets: phone, insets3D: phoneBand });
    state.window = { width: 1180, height: 820, fontScale: 1 };
    await act(async () => { tree!.update(readyMade({ options: { chrome: { map3D: false } } })); });
    expect(state.pages).toHaveLength(1);
    expect(page().frames.filter((frame) => frame.k === 'init')).toHaveLength(1);
    // A new page starts in the colours of now.
    await act(async () => { await controller.retry(); });
    await wait(1);
    await hello();
    expect(state.pages).toHaveLength(2);
    expect(asked()).toEqual({ ground: color.dark.mapBackground.toLowerCase(), ink: color.dark.text.toLowerCase() });
  });

  it('is written as the page reads it', () => {
    expect(seatLayerVenueSketchConfig({ ground: '#FFF', ink: 'rgb(1, 2, 3)' })).toEqual({ ground: '#ffffff', ink: '#010203' });
    for (const ground of [undefined, 'white', '#0000', 5]) expect(seatLayerVenueSketchConfig({ ground, ink: '#000' })).toBeUndefined();
  });
});

describe('the loading picture', () => {
  it('gives way to the venue, and its words are still said', async () => {
    await open(readyMade());
    await wait(300);
    expect(strengths()).toEqual([1, 1]);
    expect(rings()).toHaveLength(3);
    expect(state.fades).toEqual([]);

    await venueShows();
    expect(strengths()).toEqual([1, 1]);
    await wait(90);
    expect(strengths()).toEqual([.5, .5]);
    await wait(90);
    expect(controller.getVenueShown()).toBe(true);
    expect(strengths()).toEqual([0, 0]);
    for (const fade of state.fades) expect(fade).toMatchObject({ duration: seatLayerPickerTokens.motion.duration.exit, toValue: 0, useNativeDriver: true });
    expect(state.fades).toHaveLength(2);
    // What is left takes the taps, for there is no map to press yet, and says what it waits for.
    for (const id of covers) {
      expect(find(id)!.props.pointerEvents).toBeUndefined();
      expect(style(find(id)!)).not.toHaveProperty('opacity');
      expect(style(find(id)!)).not.toHaveProperty('backgroundColor');
    }
    expect(find('seatlayer-chart-owner')!.props.pointerEvents).toBe('none');
    expect(find('seatlayer-loading-surface')!.props).toMatchObject({ accessibilityLabel: loading, accessibilityRole: 'progressbar' });
    expect(words()).toEqual([]);

    // Ready: the map is the buyer's.
    await ready();
    expect(find('seatlayer-status-cover')).toBeUndefined();
    expect(find('seatlayer-chart-owner')!.props.pointerEvents).toBe('auto');
  });

  it('stays as it was on a page that shows no venue', async () => {
    await open(readyMade());
    await wait(seatLayerPickerSlowOpeningMs);
    expect(strengths()).toEqual([1, 1]);
    expect(rings()).toHaveLength(3);
    expect(words()).toEqual([slow]);
    expect(style(nodes((node) => (node.type as string) === 'Text')[0]!)).toMatchObject({ bottom: 24, position: 'absolute' });
    expect(state.fades).toEqual([]);
  });

  it('says that a load takes long, on a pill over the foot of the map', async () => {
    await open(readyMade());
    await venueShows();
    await wait(200);
    expect(words()).toEqual([]);
    await wait(seatLayerPickerSlowOpeningMs);
    expect(words()).toEqual([slow]);
    expect(find('seatlayer-loading-surface')!.props.accessibilityLabel).toBe(slow);
    const pill = nodes((node) => (node.type as string) === 'Text')[0]!.parent!;
    expect(style(pill)).toMatchObject({
      backgroundColor: color.light.surface, borderColor: color.light.divider, borderRadius: seatLayerPickerTokens.radius.pill,
      borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8,
    });
    expect(style(pill.parent!)).toMatchObject({ bottom: 24, position: 'absolute' });
    expect(strengths()).toEqual([0, 0]);
  });

  it('goes at once for a buyer who asked for no motion', async () => {
    state.reduced = true;
    await open(readyMade());
    await venueShows();
    expect(strengths()).toEqual([0, 0]);
    expect(state.fades).toEqual([]);
  });

  it('is there again on a page that takes another’s place', async () => {
    await open(readyMade());
    await venueShows();
    await wait(200);
    await act(async () => { await controller.retry(); });
    expect(controller.getVenueShown()).toBe(false);
    expect(strengths()).toEqual([1, 1]);
    // The page the system ended, and one that starts with another option.
    await wait(1);
    await hello();
    await venueShows();
    await wait(200);
    expect(strengths()).toEqual([0, 0]);
    await act(async () => { controller.pageLost(); await controller.recoverLostPage(); });
    expect(controller.getVenueShown()).toBe(false);
    await wait(1);
    await hello();
    await venueShows();
    expect(controller.getVenueShown()).toBe(true);
    await act(async () => { tree!.update(readyMade({}, { bridgeConfig: { locale: 'nl' } })); });
    await wait(1);
    expect(state.pages).toHaveLength(4);
    expect(controller.getVenueShown()).toBe(false);
  });

  it('gives way by itself in a layout of the app’s own, which hears of the venue', async () => {
    const heard: boolean[] = [];
    const Own = ({ late }: { readonly late: boolean }) => {
      heard.push(useSeatLayerVenueShown());
      return React.createElement(React.Fragment, null,
        React.createElement(SeatLayerPickerChart, { showVenueWhileLoading: true }),
        React.createElement(SeatLayerPickerLoadingView, { key: String(late) }));
    };
    await open(scoped(React.createElement(Own, { late: false })));
    expect(rings()).toHaveLength(3);
    await venueShows();
    expect(heard).toEqual([false, true]);
    await wait(200);
    expect(strengths()).toEqual([0]);
    // One that is mounted later does not flash over the venue.
    await act(async () => { tree!.update(scoped(React.createElement(Own, { late: true }))); });
    expect(rings()).toHaveLength(0);
    expect(find('seatlayer-loading-surface')!.props.accessibilityLabel).toBe(loading);
  });
});

describe('what stands on the map, which the page waits for before the venue leaves', () => {
  it('is said once the map is ready, also where that is nothing', async () => {
    state.window = { width: 1180, height: 820, fontScale: 1 };
    await open(readyMade());
    await venueShows();
    await wait(100);
    expect(reported()).toEqual([]);
    await ready();
    await wait(20);
    expect(reported()).toEqual([{ top: 0, right: 0, bottom: 0, left: 0 }]);
  });

  it('is said by a phone without controls on its map too', async () => {
    await open(readyMade({ options: { chrome: { mapControls: false } } }));
    await ready();
    await wait(20);
    expect(reported()).toEqual([{ top: 0, right: 0, bottom: 0, left: 0 }]);
  });

  it('is the band the page was told of on a phone, and never nothing first', async () => {
    await open(readyMade());
    await ready();
    await wait(20);
    expect(reported()).toHaveLength(1);
    expect(reported()[0]).toMatchObject({ top: (asked()!.insets3D as typeof phoneBand).top, corner });
  });
});
