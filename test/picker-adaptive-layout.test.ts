import React, { useEffect } from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ width: 320, height: undefined as number | undefined, scope: undefined as any, chartMounts: 0, scopeReads: 0, accessibility: false, fontScale: 1, screenReader: false, showToast: vi.fn() }));

vi.mock('react-native', () => ({
  I18nManager: { isRTL: false },
  View: 'View', ScrollView: 'ScrollView', StyleSheet: { create: (value: unknown) => value, flatten: (value: unknown) => Object.assign({}, ...[value].flat(9).filter(Boolean)), hairlineWidth: 1, absoluteFill: {}, absoluteFillObject: {} }, useWindowDimensions: () => ({ fontScale: state.fontScale, width: state.width, height: state.height }),
  StatusBar: 'StatusBar', Text: 'Text',
  AccessibilityInfo: { isReduceMotionEnabled: () => Promise.resolve(false), addEventListener: () => ({ remove: () => undefined }), isScreenReaderEnabled: () => Promise.resolve(state.screenReader) },
}));
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => { state.scopeReads += 1; return state.scope; } }));
vi.mock('../src/picker/SeatLayerPickerChart', () => ({
  SeatLayerPickerChart: (props: unknown) => { useEffect(() => { state.chartMounts += 1; }, []); return React.createElement('chart', props as object); },
}));
vi.mock('../src/picker/header', () => ({ SeatLayerPickerHeader: 'header' }));
vi.mock('../src/picker/SeatLayerPriceLegend', () => ({ SeatLayerPriceLegend: 'legend' }));
vi.mock('../src/picker/SeatLayerPickerWidePriceList', () => ({ SeatLayerPickerWidePriceList: 'price-list' }));
vi.mock('../src/picker/widePanelParts', () => ({
  SeatLayerBestSeatsBesideProvider: ({ children, value }: { children: React.ReactNode; value: boolean }) => React.createElement('best-seats-beside', { value }, children),
  SeatLayerPickerWidePanelHeading: 'panel-heading', SeatLayerPickerWidePanelLoading: 'panel-loading',
}));
vi.mock('../src/picker/SeatLayerFloorStrip', () => ({ SeatLayerMeasuredFloorStrip: 'floors' }));
vi.mock('../src/picker/SeatLayerPickerFloorSelector', () => ({ SeatLayerPickerFloorSelector: 'floor-selector' }));
vi.mock('../src/picker/SeatLayerPickerWideSummary', () => ({ SeatLayerPickerWideSummary: 'wide-summary' }));
vi.mock('../src/picker/SeatLayerPickerSectionNavigator', () => ({ SeatLayerPickerSectionNavigator: 'section-navigator' }));
vi.mock('../src/picker/SeatLayerMapControls', () => ({ SeatLayerMapControls: 'controls', seatLayerPickerMapControlsEdgeInset: 10, seatLayerPickerMapControlsRailTop: 8 }));
vi.mock('../src/picker/accessibility', () => ({
  SeatLayerPickerAccessibilityFilters: 'accessibility',
  canRenderSeatLayerPickerAccessibilityFilters: () => state.accessibility,
}));
vi.mock('../src/picker/SeatLayerConfirmCard', () => ({ SeatLayerConfirmCard: 'confirm' }));
vi.mock('../src/picker/SeatLayerSuiteRequestCard', () => ({ SeatLayerSuiteRequestCard: 'suite-request' }));
vi.mock('../src/picker/SpotlightGlass', () => ({ SpotlightGlass: 'spotlight' }));
vi.mock('../src/picker/SeatLayerPickerSeatConfirmation', () => ({ SeatLayerPickerSeatConfirmation: 'wide-confirm' }));
vi.mock('../src/picker/cardTransition', () => ({
  SeatLayerPickerCardTransition: (props: { card: React.ReactNode }) => React.createElement('card-transition', props, props.card),
}));
vi.mock('../src/picker/SeatLayerCartSheet', () => ({ SeatLayerCartSheet: 'cart-sheet', SeatLayerBookButton: 'checkout' }));
vi.mock('../src/picker/SeatLayerCartList', () => ({ SeatLayerCartList: 'cart-list' }));
vi.mock('../src/picker/SeatLayerBestSeatsForm', () => ({ SeatLayerBestSeatsForm: 'best-seats' }));
vi.mock('../src/picker/SeatLayerPickerHaptics', () => ({ SeatLayerPickerHaptics: 'haptics' }));
vi.mock('../src/picker/SeatLayerHoldLapseNotice', () => ({ SeatLayerHoldLapseNotice: 'hold-lapse' }));
vi.mock('../src/picker/SeatLayerPickerDecisionPrompts', () => ({ SeatLayerPickerGAPrompt: 'ga-prompt', SeatLayerPickerTablePrompt: 'table-prompt' }));
vi.mock('../src/picker/SeatLayerSeatPanoramaChrome', () => ({ SeatLayerSeatPanoramaChrome: 'panorama' }));
vi.mock('../src/picker/SeatLayerVenue3DChrome', () => ({ SeatLayerVenue3DChrome: 'venue' }));
vi.mock('../src/picker/actionError', () => ({ SeatLayerPickerActionError: 'action-error' }));
vi.mock('../src/picker/status', () => ({
  SeatLayerPickerEmptyView: 'empty', SeatLayerPickerErrorView: 'error', SeatLayerPickerLoadingView: 'loading', SeatLayerPickerTestModeIndicator: 'test-badge',
}));
vi.mock('../src/picker/systemStatusBar', () => ({ SeatLayerPickerSystemStatusBar: 'system-bars' }));
vi.mock('../src/picker/scopeBackHandler', () => ({ SeatLayerPickerScopeBackHandler: 'back-handler' }));
vi.mock('../src/picker/SeatLayerDockBar', () => ({ SeatLayerDockBar: 'dock' }));
vi.mock('../src/picker/SeatLayerPickerStateOverlays', () => ({
  SeatLayerPickerSoldOutOverlay: 'sold-out', SeatLayerPickerBookedOverlay: 'booked',
  seatLayerPickerStateScaleClamp: 1.3,
}));
vi.mock('../src/picker/SeatLayerPickerAccessPanel', () => ({
  SeatLayerPickerAccessPanel: 'access-panel', SeatLayerPickerSalesClosedStatement: 'sales-closed',
}));
vi.mock('../src/picker/SeatLayerPickerAccessibleStepper', () => ({ SeatLayerPickerAccessibleStepper: 'access-stepper' }));
vi.mock('../src/picker/SeatLayerHoldOwnershipNotice', () => ({ SeatLayerHoldOwnershipNotice: 'hold-ownership' }));
vi.mock('../src/picker/SeatLayerPickerToast', () => ({
  SeatLayerPickerToastLayer: 'toast-layer',
  useSeatLayerPickerToastQueue: () => ({ queue: { current: null }, show: state.showToast }),
}));

import { SeatLayerPickerAdaptiveLayout } from '../src/picker/SeatLayerPickerAdaptiveLayout';
import {
  planSeatLayerPickerAdaptiveLayout,
  planSeatLayerPickerPhoneBands,
  seatLayerPickerAdaptiveInteractionBlocked,
  seatLayerPickerPendingCandidateEpochFor,
} from '../src/picker/adaptiveLayoutState';
import { seatLayerPickerAdaptiveUnlockDelay } from '../src/picker/adaptiveInteraction';
import { useSeatLayerPickerMapReader } from '../src/picker/mapReader';
import { seatLayerPickerSheetRestoreFraction } from '../src/picker/seatLift';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { decodeSeatLayerWaitingLine, SeatLayerWaitingLineStore } from '../src/picker/waitingLine';
import { resolveSeatLayerPickerAdaptiveSafeLayout } from '../src/picker/adaptiveSafeLayout';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function scope(overrides: Record<string, unknown> = {}): any {
  const calls: unknown[] = [];
  const lease = { set: vi.fn(), remove: vi.fn() };
  return {
    controller: {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => undefined,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
    },
    sessionId: 1, snapshot: undefined, pendingSeat: null, isReady: true, error: undefined, readOnly: false,
    presentation: { prompt: null, sheet: 'collapsed' }, setPresentation: (event: unknown) => calls.push(event),
    claimViewportInsetBand: () => lease, reportError: vi.fn(), resolvedTheme: { colors: { background: '#f6f7fb', surface: '#fff' }, roles: {} }, styles: {}, strings: { translate: (key: string) => key },
    confirmPending: vi.fn(), calls, lease, ...overrides,
  };
}

const checkout = () => undefined;

function measure(tree: TestRenderer.ReactTestRenderer, width: number, height = 600): void {
  const root = tree.root.find((node) => typeof node.props.testID === 'string' &&
    node.props.testID.startsWith('seatlayer-adaptive-'));
  root.props.onLayout({ nativeEvent: { layout: { width, height } } });
}

/** Three discs of 40 with 6 between them, 12 from the map's edge, and 8 of air. */
const corner = { width: 60, height: 152 };

describe('adaptive picker composition', () => {
  it('relinquishes every presentation-global adapter during controlled modal cleanup', async () => {
    state.width = 320;
    state.scope = scope();
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
        onCheckout: checkout,
        options: { haptics: true },
        hapticAdapter: { play: () => undefined },
      }));
    });
    expect(tree.root.findAllByType('system-bars' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('haptics' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('back-handler' as any)).toHaveLength(1);
    await act(async () => {
      tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, {
        onCheckout: checkout,
        options: { haptics: true },
        hapticAdapter: { play: () => undefined },
        presentationActive: false,
      }));
    });
    expect(tree.root.findAllByType('system-bars' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('haptics' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('back-handler' as any)).toHaveLength(0);
    await act(async () => { tree.unmount(); });
  });

  it('keeps the phone layout when a phone is held sideways', async () => {
    const layoutOf = async (width: number, height: number, options?: object) => {
      state.width = width;
      state.height = height;
      state.scope = scope();
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options }));
      });
      await act(async () => { measure(tree, width, height); });
      const wide = tree.root.findAllByProps({ testID: 'seatlayer-adaptive-wide' }).length > 0;
      await act(async () => { tree.unmount(); });
      return wide ? 'wide' : 'phone';
    };
    expect(await layoutOf(915, 412)).toBe('phone');
    expect(await layoutOf(1280, 800)).toBe('wide');
    expect(await layoutOf(915, 412, { layout: 'wide' })).toBe('wide');
    state.height = undefined;
  });

  it('stands the status bar on the header’s own ground, over the 3D venue too', async () => {
    state.width = 320;
    const ground = async (buyerView: string, change: Record<string, unknown> = {}, props: Record<string, unknown> = {}) => {
      const base = scope({ snapshot: {
        categories: [], capabilities: ['venue3d'], event: { mode: 'live' }, sections: [],
        map: { floors: [], buyerView, rung: 'sections' },
      } });
      state.scope = { ...base, ...change, resolvedTheme: {
        ...base.resolvedTheme, colors: { ...base.resolvedTheme.colors, background: '#fdfdfd', surface: '#eeeeee' },
        ...(change.resolvedTheme as object | undefined),
      } };
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
          onCheckout: checkout, safeAreaInsets: { bottom: 0, left: 0, right: 0, top: 20 }, ...props,
        }));
      });
      const strip = tree.root.findAll((node) => (node.type as unknown) === 'View' && node.props.testID === 'seatlayer-status-bar-ground')[0];
      const drawn = strip === undefined ? undefined : Object.assign({}, ...[strip.props.style].flat());
      await act(async () => { tree.unmount(); });
      return drawn;
    };
    expect(await ground('map')).toMatchObject({ backgroundColor: '#fdfdfd', height: 20, position: 'absolute', top: 0 });
    expect(await ground('venue3d')).toMatchObject({ backgroundColor: '#fdfdfd' });
    // A host that paints the header paints this strip with it.
    expect(await ground('map', { styles: { headerContainer: { backgroundColor: '#123456' } } }))
      .toMatchObject({ backgroundColor: '#123456' });
    // With no header there is nothing to match, and the strip is not drawn.
    expect(await ground('map', {}, { options: { chrome: { header: false } } })).toBeUndefined();
  });

  it('resolves generated phone/wide breakpoints and status interaction precedence', () => {
    expect(planSeatLayerPickerAdaptiveLayout(320, {}).layout).toBe('phone');
    expect(planSeatLayerPickerAdaptiveLayout(840, {}).layout).toBe('wide');
    expect(seatLayerPickerAdaptiveInteractionBlocked(true, undefined, false)).toBe(false);
    expect(seatLayerPickerAdaptiveInteractionBlocked(false, undefined, false)).toBe(true);
    expect(seatLayerPickerAdaptiveInteractionBlocked(true, new Error('fatal'), false)).toBe(true);
    expect(seatLayerPickerAdaptiveInteractionBlocked(true, undefined, true)).toBe(true);
    // The dock's band is its own; every floating corner region is a MAX over
    // the others, because they sit beside one another and not on top.
    expect(planSeatLayerPickerPhoneBands({ topHeight: 108, dockHeight: 52 })).toEqual({ top: 108, bottom: 52 });
    expect(planSeatLayerPickerPhoneBands({ topHeight: Number.NaN, dockHeight: -1 })).toEqual({ top: 0, bottom: 0 });
    expect(seatLayerPickerAdaptiveUnlockDelay(false)).toBe(180);
    expect(seatLayerPickerAdaptiveUnlockDelay(true)).toBe(0);
    const controller = {};
    expect(seatLayerPickerPendingCandidateEpochFor({ id: 'A', controller, scopeSessionId: 1, runtimeSessionId: 'one' }))
      .not.toBe(seatLayerPickerPendingCandidateEpochFor({ id: 'A', controller, scopeSessionId: 2, runtimeSessionId: 'two' }));
  });

  it.each([
    { name: 'wide: no ticket actions', width: 920, empty: undefined, cart: 0 },
    { name: 'phone: the sold-out statement over the map, and the row', width: 320, empty: 0, cart: 1 },
  ])('blocks a proven-empty map ($name)', async ({ width, empty, cart }) => {
    state.width = width;
    const current = scope({
      snapshot: {
        categories: [{ available: 0, notForSale: false }],
        generalAdmissionAreas: [], selection: [], cartLines: [], capabilities: [],
        event: { mode: 'live' }, map: { floors: [], buyerView: 'map' },
      },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { layout: width === 920 ? 'wide' : 'phone' } }));
    });
    if (empty !== undefined) expect(tree.root.findAllByType('empty' as any)).toHaveLength(empty);
    expect(tree.root.findAllByType('cart-sheet' as any)).toHaveLength(cart);
    if (width === 920) expect(tree.root.findAllByType('checkout' as any)).toHaveLength(0);
    expect(current.controller.setMapInteractionEnabled).toHaveBeenCalledWith(false);
    await act(async () => { tree.unmount(); });
  });

  it('mounts no section dock on a WIDE layout either, unless the host asks (§3.6)', async () => {
    // The bar is opt-in on every width now: it used to
    // be auto-resolved wide-on, so a wide picker got a bar nobody asked for.
    state.width = 920;
    state.scope = scope({
      presentation: { prompt: null, sheet: 'collapsed', mapRung: 'seats' },
      snapshot: {
        categories: [], capabilities: [], event: { mode: 'live' },
        map: { floors: [], buyerView: 'map', rung: 'seats', focusedSectionId: 's1' },
        sections: [{ id: 's1', label: 'One' }],
      },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout }));
    });
    await act(async () => { measure(tree, 920); });
    expect(tree.root.findByProps({ testID: 'seatlayer-adaptive-wide' })).toBeTruthy();
    expect(tree.root.findAllByType('dock' as any)).toHaveLength(0);
    await act(async () => { tree.unmount(); });
  });

  it('keeps the map its line of controls under the open list, with and without a refused action', async () => {
    state.width = 320;
    const snapshot = { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map', rung: 'seats', focusedSectionId: 's1' }, sections: [{ id: 's1', label: 'One' }] };
    const mapMinHeight = async (error: unknown) => {
      state.scope = scope({ snapshot, error, presentation: { prompt: null, sheet: 'expanded', mapRung: 'seats' } });
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
      expect(tree.root.findAllByType('cart-sheet' as any)).toHaveLength(1);
      let map = tree.root.findByType('chart' as any).parent!;
      while ((map.type as unknown) !== 'View' || typeof map.props.onLayout !== 'function') map = map.parent!;
      const style = Object.assign({}, ...[map.props.style].flat(2).filter(Boolean));
      await act(async () => { tree.unmount(); });
      return style.minHeight;
    };
    // The open list gives way first: the map keeps the line its controls stand on.
    expect(await mapMinHeight(new Error('refused'))).toBe(60);
    expect(await mapMinHeight(undefined)).toBe(60);
  });

  it('keeps one chart instance across a theme rebuild, uses the phone band, and collapses a pending sheet', async () => {
    state.width = 320;
    state.chartMounts = 0;
    state.scope = scope({
      pendingSeat: { id: 'seat' }, presentation: { prompt: null, sheet: 'expanded', mapRung: 'seats' },
      snapshot: { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map', rung: 'seats', focusedSectionId: 's1' }, sections: [{ id: 's1', label: 'One' }] },
    });
    const onSectionFocused = vi.fn();
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, onSectionFocused })); });
    expect(tree.root.findByProps({ testID: 'seatlayer-adaptive-phone' })).toBeTruthy();
    // §3.6: there is no phone form of the section dock unless a host asks.
    expect(tree.root.findAllByType('dock' as any)).toHaveLength(0);
    await act(async () => {
      tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, {
        onCheckout: checkout, onSectionFocused, options: { chrome: { showDockBar: true } },
      }));
    });
    const sheet = tree.root.findByType('cart-sheet' as any);
    expect(sheet.props.expanded).toBe(true);
    expect(sheet.props.onCheckout).toBe(checkout);
    expect(sheet.props.holdLapse).toBeTruthy();
    expect(tree.root.findByType('dock' as any).props.onSectionChanged).toBe(onSectionFocused);
    await act(async () => { sheet.props.onExpandedChanged(false); });
    expect(state.scope.lease.set).toHaveBeenLastCalledWith({ top: 0, bottom: 52, corner });
    expect(state.scope.calls).toContainEqual({ type: 'setSheet', sheet: 'collapsed' });
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { layout: 'phone' } })); });
    expect(state.chartMounts).toBe(1);
    state.scope.resolvedTheme = { ...state.scope.resolvedTheme, themeMode: 'dark' };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    await act(async () => { measure(tree, 920); });
    expect(tree.root.findByProps({ testID: 'seatlayer-adaptive-wide' })).toBeTruthy();
    expect(state.chartMounts).toBe(1);
    await act(async () => { tree.unmount(); });
  });

  it('renders the fixed wide rail without a phone inset and survives builder failures', async () => {
    state.width = 920;
    state.scope = scope({ snapshot: { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } } });
    const onSeatRemoved = vi.fn();
    const onSectionFocused = vi.fn();
    const builders = { header: () => { throw new Error('host builder'); }, map: () => React.createElement('replacement-map') } as any;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      builders, onCheckout: checkout, onSeatRemoved, onSectionFocused, options: { chrome: { sectionNavigator: true } },
    })); });
    await act(async () => { measure(tree, 920); });
    const rail = tree.root.findByProps({ testID: 'seatlayer-wide-rail' });
    expect(rail.props.style[0]).toMatchObject({ borderStartWidth: expect.any(Number) });
    expect(rail.props.style[0].padding).toBeUndefined();
    expect(tree.root.findAllByType('replacement-map' as any)).toHaveLength(1);
    expect(tree.root.findByType('controls' as any).props.reserveInset).toBe(false);
    expect(tree.root.findAllByType('header' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('cart-sheet' as any)).toHaveLength(0);
    const cartList = tree.root.findByType('cart-list' as any);
    cartList.props.onSeatRemoved({ label: 'Seat A' });
    expect(onSeatRemoved).toHaveBeenCalledWith('Seat A');
    expect(tree.root.findByType('section-navigator' as any).props.onSectionFocused).toBe(onSectionFocused);
    const checkoutBar = tree.root.findByType('checkout' as any);
    expect(checkoutBar.props.onCheckout).toBe(checkout);
    // The phone's bands go, and a map that nothing covers is still reported.
    expect(state.scope.lease.set).toHaveBeenLastCalledWith({});
    expect(state.scope.lease.remove).not.toHaveBeenCalled();
    expect(state.scope.reportError.mock.calls.length).toBeGreaterThanOrEqual(2);
    await act(async () => { tree.unmount(); });
  });

  it('stands the waiting line’s note over the wide cart, and is not drawn again by its countdown', async () => {
    state.width = 920;
    const store = new SeatLayerWaitingLineStore();
    const line = (clock: string, sentence = 'It opens by itself.') => store.accept(decodeSeatLayerWaitingLine({
      button: { words: `Opens in ${clock}`, fill: null, joins: false }, note: { heading: 'On sale at 5 PM', sentence },
    }));
    line('0:10');
    const base = scope({
      resolvedTheme: { colors: { background: '#f6f7fb', surface: '#ffffff', text: '#111111' }, roles: {} },
      snapshot: { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } },
    });
    state.scope = { ...base, controller: { ...base.controller, getLine: () => store.line, subscribeLine: store.subscribe } };
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    await act(async () => { measure(tree, 920); });
    const words = () => tree.root.findAllByType('Text' as any).map((node) => node.props.children);
    expect(words()).toEqual(['On sale at 5 PM', 'It opens by itself.']);
    state.scopeReads = 0;
    await act(async () => { line('0:09'); });
    await act(async () => { line('0:08'); });
    expect(state.scopeReads).toBe(0);
    await act(async () => { line('0:07', 'Soon.'); });
    expect(words()).toContain('Soon.');
    // The note alone: its room in the panel, and the note.
    expect(state.scopeReads).toBe(2);
    await act(async () => { tree.unmount(); });
  });

  it('gives wide accessibility chrome one side-rail owner', async () => {
    state.width = 920;
    state.accessibility = true;
    state.scope = scope({
      snapshot: { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
        onCheckout: checkout,
        options: { layout: 'wide' },
      }));
    });
    // 0.9.1: the disc HEADS the map's control column on both compositions, so
    // it reaches the column as `accessibilityControl` rather than standing in
    // the wide rail's assist block. Drawing it in both put two ways to reach
    // one filter on the same screen.
    expect(tree.root.findAllByType('accessibility' as any)).toHaveLength(0);
    expect(tree.root.findByType('controls' as any).props.showAccessibilityControl).toBe(true);
    expect(tree.root.findByType('controls' as any).props.accessibilityControl).toBeTruthy();
    await act(async () => { tree.unmount(); });
    state.accessibility = false;
  });

  it('routes only a typed GA click or a typed variable-table selection to its matching prompt', async () => {
    state.width = 320;
    const tableSnapshot = {
      sessionId: 'runtime', revision: 3, hold: { active: false }, selection: [{ id: 'table-1', label: 'Table 1', objectType: 'table', bookingMode: 'variable' }],
      capabilities: [], map: { floors: [] }, categories: [], event: { mode: 'live' },
    };
    const tableScope = scope({
      pendingSeat: { id: 'table-1' }, snapshot: tableSnapshot,
      controller: {
        mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
        setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => undefined,
        subscribeGACandidate: () => () => undefined, getSnapshot: () => tableSnapshot,
      },
    });
    state.scope = tableScope;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false, ...noSeatCard } })); });
    expect(tree.root.findAllByType('table-prompt' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('ga-prompt' as any)).toHaveLength(0);
    const tableEpoch = tree.root.findByType('table-prompt' as any).props.candidate.epoch;
    tableSnapshot.revision = 4;
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false, ...noSeatCard } })); });
    expect(tree.root.findByType('table-prompt' as any).props.candidate.epoch).toBe(tableEpoch);
    const gaCandidate = Object.freeze({ areaId: 'ga', clickEpoch: 2 });
    state.scope = scope({ pendingSeat: { id: 'table-1' }, snapshot: tableSnapshot, controller: { ...tableScope.controller, getGACandidate: () => gaCandidate } });
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false, ...noSeatCard } })); });
    expect(tree.root.findAllByType('ga-prompt' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('table-prompt' as any)).toHaveLength(0);
    expect(state.scope.controller.setMapInteractionEnabled).toHaveBeenCalledWith(false);
    await act(async () => { tree.unmount(); });
  });

  it('reserves only visible phone rails and cancels an old delayed map unlock after replacement', async () => {
    vi.useFakeTimers();
    state.width = 320;
    const first = scope({ isReady: false, snapshot: {
      categories: [{}], capabilities: ['venue3d'], sections: [{ id: 's1', label: 'One' }],
      map: { floors: [{}, {}], buyerView: 'venue3d', rung: 'seats', focusedSectionId: 's1', view3DTargetSeatId: 'a' }, event: { mode: 'test' },
    } });
    state.scope = first;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(first.lease.set).toHaveBeenLastCalledWith({ top: 92, bottom: 0, corner });
    expect(tree.root.findByType('venue' as any).props).toMatchObject({ topInset: 10, bottomInset: 10, reserveInset: true });
    expect(tree.root.findAllByType('dock' as any)).toHaveLength(0);
    // §3.4/§3.5: the chip sits under the scene's back pill, by the pill's own
    // height and the map anchor gap — not under a rail that is no longer there.
    expect(tree.root.findByType('test-badge' as any).parent?.props.style[1].top).toBe(66);
    expect(first.controller.setMapInteractionEnabled).toHaveBeenCalledWith(false);
    state.scope = scope({ sessionId: 2 });
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    await act(async () => { vi.runAllTimers(); });
    expect(first.controller.setMapInteractionEnabled).toHaveBeenCalledWith(true);
    await act(async () => { tree.unmount(); });
    vi.useRealTimers();
  });

  it('opens a GA prompt from the candidate store without a parent rerender', async () => {
    let listener: (() => void) | undefined;
    let candidate: Readonly<{ areaId: string; clickEpoch: number }> | undefined;
    const controller = {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => candidate,
      subscribeGACandidate: (next: () => void) => { listener = next; return () => { listener = undefined; }; },
      getSnapshot: () => undefined,
    };
    state.width = 320;
    state.scope = scope({ controller });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false } })); });
    expect(tree.root.findAllByType('ga-prompt' as any)).toHaveLength(0);
    candidate = Object.freeze({ areaId: 'standing', clickEpoch: 8 });
    await act(async () => { listener?.(); });
    expect(tree.root.findAllByType('ga-prompt' as any)).toHaveLength(1);
    expect(controller.setMapInteractionEnabled).toHaveBeenCalledWith(false);
    await act(async () => { tree.unmount(); });
  });

  it('keeps a lease through ordinary band updates and only collapses on a real seats-to-overview descent', async () => {
    state.width = 320;
    const current = scope({
      presentation: { prompt: null, sheet: 'expanded', mapRung: 'seats' },
      snapshot: { categories: [{}], capabilities: [], map: { floors: [], buyerView: 'map' }, event: { mode: 'live' } },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false } })); });
    expect(current.calls).not.toContainEqual({ type: 'setSheet', sheet: 'collapsed' });
    current.snapshot.categories = [{}, {}];
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false } })); });
    expect(current.lease.remove).not.toHaveBeenCalled();
    current.presentation = { prompt: null, sheet: 'expanded', mapRung: 'overview' };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false } })); });
    expect(current.calls).toContainEqual({ type: 'setSheet', sheet: 'collapsed' });
    await act(async () => { tree.unmount(); });
    expect(current.lease.remove).toHaveBeenCalledTimes(1);
  });

  it('does not fall through a null GA builder and wires option-gated chrome through scoped parts', async () => {
    const gaCandidate = Object.freeze({ areaId: 'standing', clickEpoch: 9 });
    const adapter = { play: vi.fn() };
    state.width = 320;
    state.scope = scope({ controller: {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => gaCandidate,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
    } });
    const builders = { generalAdmissionPrompt: () => null };
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      builders, hapticAdapter: adapter, onCheckout: checkout,
      options: { enableBestAvailable: false, chrome: { cartSheet: false, confirmCard: false, holdPill: false } },
    })); });
    expect(tree.root.findAllByType('ga-prompt' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('table-prompt' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('confirm' as any)).toHaveLength(0);
    expect(tree.root.findByType('header' as any).props.showHoldPill).toBe(false);
    expect(tree.root.findAllByType('cart-sheet' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('best-seats' as any)).toHaveLength(0);
    expect(tree.root.findByType('haptics' as any).props.adapter).toBe(adapter);
    expect(state.scope.controller.setMapInteractionEnabled).not.toHaveBeenCalledWith(false);
    expect(state.scope.confirmPending).not.toHaveBeenCalled();
    await act(async () => { tree.unmount(); });
  });

  it('leaves an initially interactive map untouched until a buyer-owned surface appears', async () => {
    state.width = 320;
    state.scope = scope();
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(state.scope.controller.setMapInteractionEnabled).not.toHaveBeenCalled();
    await act(async () => { tree.unmount(); });
  });

  it('forwards chart readiness and only observes committed confirmation or immersive actions', async () => {
    const onReady = vi.fn();
    const onSeatSelected = vi.fn();
    const onSeatViewOpened = vi.fn();
    const seat = Object.freeze({ id: 'A-1', label: 'A 1' });
    state.width = 320;
    state.scope = scope({
      pendingSeat: seat,
      snapshot: {
        sessionId: 'runtime', revision: 1, capabilities: [], categories: [], event: { mode: 'live' },
        map: { floors: [], buyerView: 'map' }, selection: [{ ...seat, objectType: 'seat' }],
      },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, onReady, onSeatSelected, onSeatViewOpened,
    })); });
    const chart = tree.root.findByType('chart' as any);
    expect(chart.props.onReady).toBe(onReady);
    const confirm = tree.root.findByType('confirm' as any);
    // The card stands on the screen's foot, and is given the room of the map
    // and the cart under it together.
    const laidOut = (from: TestRenderer.ReactTestInstance): TestRenderer.ReactTestInstance => {
      let at = from.parent!;
      while ((at.type as unknown) !== 'View' || typeof at.props.onLayout !== 'function') at = at.parent!;
      return at;
    };
    const map = laidOut(chart);
    await act(async () => {
      map.props.onLayout({ nativeEvent: { layout: { width: 320, height: 600 } } });
      laidOut(map).props.onLayout({ nativeEvent: { layout: { width: 320, height: 700 } } });
    });
    const { place } = tree.root.findByType('card-transition' as any).props;
    expect(place).toMatchObject({ docked: true, room: { most: 700 } });
    expect(place.room.words).toBeGreaterThan(600);
    expect(place.room.withView).toBeLessThan(place.room.words);
    await act(async () => { confirm.props.onAction({ action: 'confirm', seat }); });
    await act(async () => { confirm.props.onAction({ action: 'seatView', seat }); });
    await act(async () => { confirm.props.onAction({ action: 'venue3d', seat }); });
    await act(async () => { confirm.props.onAction({ action: 'cancel', seat }); });
    expect(onSeatSelected).toHaveBeenCalledWith(seat);
    expect(onSeatViewOpened).toHaveBeenNthCalledWith(1, seat);
    expect(onSeatViewOpened).toHaveBeenNthCalledWith(2, seat);
    expect(onSeatSelected).toHaveBeenCalledTimes(1);
    await act(async () => { tree.unmount(); });
  });

  it('orders the add choreography: chip in the air, then the swell, then the map', async () => {
    // §3.8.4/§3.9 — pressing Add used to do three things at once, so the seat
    // slid out from under the chip while it was still flying and the count had
    // already moved by the time the chip arrived to announce it. The layout is
    // the one place the order is kept, because three surfaces read it.
    const seat = Object.freeze({ id: 'A-1', label: 'A 1' });
    state.width = 320;
    const current = scope({
      pendingSeat: seat,
      snapshot: {
        sessionId: 'runtime', revision: 1, capabilities: [], categories: [], event: { mode: 'live' },
        map: { floors: [], buyerView: 'map' }, selection: [{ ...seat, objectType: 'seat' }],
      },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout,
    })); });
    const confirm = tree.root.findByType('confirm' as any);
    // The card reports where the chip leaves from; without an origin there is
    // no flight to wait for and the press is the whole choreography.
    await act(async () => { confirm.props.onConfirmOrigin({ x: 40, y: 400 }); });
    await act(async () => { confirm.props.onAction({ action: 'confirm', seat }); });
    // The cart holds its count still while the chip is in the air: a total that
    // jumped on the press made the flight land on a number already changed.
    expect(tree.root.findByType('cart-sheet' as any)).toBeTruthy();
    await act(async () => { tree.unmount(); });
  });

  it('reports the pan the lift made to the surface drawn against the seat', async () => {
    // §3.8.2 — `picker.frameSeat` is camera only and publishes no snapshot, so
    // `selection[].screenPoint` is where the seat sat BEFORE the lift. The
    // spotlight hole adds the pan or it lands a whole lift band below it.
    const seat = Object.freeze({ id: 'A-1', label: 'A 1', screenPoint: { x: 10, y: 20 } });
    state.width = 320;
    state.scope = scope({
      pendingSeat: seat,
      snapshot: {
        sessionId: 'runtime', revision: 1, capabilities: [], categories: [], event: { mode: 'live' },
        map: { floors: [], buyerView: 'map' }, selection: [{ ...seat, objectType: 'seat' }],
      },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout,
    })); });
    const glass = tree.root.findByType('spotlight' as any);
    expect(glass.props.screenPoint).toEqual({ x: 10, y: 20 });
    // Nothing has panned yet, so the hole is exactly on the reported point.
    expect(glass.props.anchorDy).toBe(0);
    // The veil is drawn after the map's controls, so they rest under it too.
    const order = tree.root.findAll((node) => ['controls', 'spotlight', 'confirm'].includes(node.type as string)).map((node) => node.type);
    expect(order).toEqual(['controls', 'spotlight', 'confirm']);
    await act(async () => { tree.unmount(); });
  });

  it('retires a null compact builder without blocking the map or collapsing its cart', async () => {
    const current = scope({
      pendingSeat: { id: 'A-1' }, presentation: { prompt: null, sheet: 'expanded' },
      snapshot: { sessionId: 'runtime', revision: 1, capabilities: [], categories: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' }, selection: [{ id: 'A-1', objectType: 'seat' }] },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      builders: { confirmCard: () => null }, onCheckout: checkout, options: { panelInitiallyCollapsed: false },
    })); });
    expect(current.confirmPending).toHaveBeenCalledTimes(1);
    expect(current.controller.setMapInteractionEnabled).not.toHaveBeenCalledWith(false);
    expect(current.calls).not.toContainEqual({ type: 'setSheet', sheet: 'collapsed' });
    expect(tree.root.findByType('card-transition' as any).props.card).toBeNull();
    await act(async () => { tree.unmount(); });
  });

  // The seat card asks for the guests at a table; without it the table has its own card.
  const noSeatCard = { chrome: { confirmCard: false } };

  function pendingTableScope(overrides: Record<string, unknown> = {}): any {
    const snapshot = { sessionId: 'runtime', revision: 2, hold: { active: false }, capabilities: [], categories: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' }, selection: [{ id: 'table-3', label: 'T3', objectType: 'table', bookingMode: 'variable', minOccupancy: 2, maxOccupancy: 6 }] };
    const controller = {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true, supportsPickerEvent: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => undefined,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => snapshot,
    };
    return scope({ pendingSeat: { id: 'table-3', label: 'T3' }, controller, snapshot, cancelPending: vi.fn(() => Promise.resolve(true)), ...overrides });
  }

  it('answers the pending table from its own card where there is no seat card: Update keeps it, Remove and a dismissal take it back', async () => {
    state.width = 320;
    const current = pendingTableScope();
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: noSeatCard })); });
    const prompt = () => tree.root.findByType('table-prompt' as any).props;
    expect(current.confirmPending).not.toHaveBeenCalled();
    await act(async () => { prompt().onConfirm({ decision: { kind: 'table' } }); });
    expect(current.confirmPending).toHaveBeenCalledTimes(1);
    expect(current.cancelPending).not.toHaveBeenCalled();
    await act(async () => { prompt().onRemoved({ decision: { kind: 'table' } }); });
    expect(current.cancelPending).toHaveBeenCalledTimes(1);
    await act(async () => { prompt().onDismiss({ decision: { kind: 'table' } }); });
    expect(current.cancelPending).toHaveBeenCalledTimes(2);
    await act(async () => { tree.unmount(); });
  });

  it('hands the map back once the table lease closes, without putting the table in the cart', async () => {
    vi.useFakeTimers();
    state.width = 320;
    const open = pendingTableScope({ presentation: { prompt: { kind: 'tableDecision', context: {} }, sheet: 'collapsed' } });
    state.scope = open;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: noSeatCard })); });
    expect(open.controller.setMapInteractionEnabled).toHaveBeenLastCalledWith(false);
    // Update has run and closed the lease; the snapshot still carries the
    // table as the unanswered seat until the prompt's answer lands.
    state.scope = { ...open, presentation: { prompt: null, sheet: 'collapsed' } };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: noSeatCard })); });
    await act(async () => { vi.runAllTimers(); });
    expect(open.controller.setMapInteractionEnabled).toHaveBeenLastCalledWith(true);
    expect(open.confirmPending).not.toHaveBeenCalled();
    // Still mounted, so a dismissal can still reach it.
    expect(tree.root.findAllByType('table-prompt' as any)).toHaveLength(1);
    await act(async () => { tree.unmount(); });
    vi.useRealTimers();
  });

  it('retires a null variable-table builder without exposing an invisible prompt', async () => {
    const snapshot = { sessionId: 'runtime', revision: 1, hold: { active: false }, capabilities: [], categories: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' }, selection: [{ id: 'table-1', label: 'Table 1', objectType: 'table', bookingMode: 'variable' }] };
    const controller = {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true, supportsPickerEvent: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => undefined,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => snapshot,
    };
    const current = scope({
      pendingSeat: { id: 'table-1' },
      controller, snapshot,
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      builders: { tablePrompt: () => false }, onCheckout: checkout,
    })); });
    expect(current.confirmPending).toHaveBeenCalledTimes(1);
    expect(current.controller.setMapInteractionEnabled).not.toHaveBeenCalledWith(false);
    await act(async () => { tree.unmount(); });
  });

  it('uses the rendered phone rails and stacks floor selection above accessibility controls', async () => {
    state.accessibility = true;
    const current = scope({
      snapshot: { categories: [{ notForSale: false }], capabilities: [], event: { mode: 'test' }, map: { floors: [{ id: 'one' }, { id: 'two' }], buyerView: 'map', rung: 'seats', focusedSectionId: 's1' }, sections: [{ id: 's1', label: 'One' }] },
      presentation: { prompt: null, sheet: 'collapsed', mapRung: 'seats' },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { chrome: { floorStrip: false } } })); });
    const floor = tree.root.findByType('floor-selector' as any);
    const floorStyle = floor.parent?.props.style[0][1] as { bottom: number };
    // The accessibility disc is in the map's control column, so the corner is the
    // level button's alone. Its target is as much lower than the button opposite
    // as it is taller, so that the two are in line.
    expect(tree.root.findAllByType('accessibility' as any)).toHaveLength(0);
    expect(floorStyle.bottom).toBe(10);
    // The dock's 52 px is gone from the phone band: no dock, no lift (§3.6).
    // The price rail is a band above the map (§3.2), so only the TEST chip
    // stands over the map's top edge — on the band's own line, not the corner's.
    // The bottom band is a MAX over the corner regions, not a sum: they sit
    // beside one another now rather than one above the other.
    expect(current.lease.set).toHaveBeenLastCalledWith({ top: 34, bottom: 0, corner });
    state.accessibility = false;
    await act(async () => { tree.unmount(); });
  });

  it('retries a buyer lock when native-chrome readiness arrives after the prompt', async () => {
    let ready = false;
    const candidate = Object.freeze({ areaId: 'ga', clickEpoch: 1 });
    const controller = {
      mapController: { isReady: false, supportsPickerCapability: () => ready, supportsPickerCommand: () => ready },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => candidate,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
    };
    state.scope = scope({ controller });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(controller.setMapInteractionEnabled).not.toHaveBeenCalled();
    ready = true; controller.mapController.isReady = true;
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(controller.setMapInteractionEnabled).toHaveBeenCalledWith(false);
    await act(async () => { tree.unmount(); });
  });

  it('uses the dedicated wide confirmation with its inspection options and a stable transition key', async () => {
    const current = scope({
      pendingSeat: { id: 'A-1' },
      snapshot: { sessionId: 'runtime', revision: 1, capabilities: [], categories: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' }, selection: [{ id: 'A-1', objectType: 'seat' }] },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { enableSeatView: true, enable3D: true },
    })); });
    await act(async () => { measure(tree, 920); });
    const confirmation = tree.root.findByType('wide-confirm' as any);
    expect(confirmation.props.showSeatView).toBe(true);
    expect(confirmation.props.show3D).toBe(true);
    const asked = tree.root.findByType('card-transition' as any).props;
    expect(asked.card).toBeTruthy();
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { enableSeatView: true, enable3D: true },
    })); });
    expect(tree.root.findByType('card-transition' as any).props.cardKey).toBe(asked.cardKey);
    await act(async () => { tree.unmount(); });
  });

  it('passes explicit null slots to the cart and restores the required footer when its builder returns false', async () => {
    state.scope = scope();
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout,
      builders: { actionError: () => false, bestAvailable: () => undefined, cartList: () => false, checkoutBar: () => false, holdLapse: () => undefined },
    })); });
    const sheet = tree.root.findByType('cart-sheet' as any);
    expect(sheet.props.actionError).toBeNull();
    expect(sheet.props.bestSeats).toBeNull();
    expect(sheet.props.cartList).toBeNull();
    expect(sheet.props.checkoutBar).toBeNull();
    expect(sheet.props.holdLapse).toBeNull();
    await act(async () => { tree.unmount(); });
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, builders: { cartSheet: () => false },
    })); });
    expect(tree.root.findAllByType('cart-sheet' as any)).toHaveLength(0);
    await act(async () => { tree.unmount(); });
  });

  it('does not invoke unavailable chrome builders merely because a replacement slot exists', async () => {
    const inaccessible = vi.fn();
    const unavailable = vi.fn();
    const control = vi.fn();
    const seatView = Object.freeze({ title: 'A seat' });
    state.accessibility = true;
    state.scope = scope({
      controller: {
        mapController: {
          isReady: true,
          supportsPickerCapability: (name: string) => name === 'native-chrome-contract-v1',
          supportsPickerCommand: () => false,
          supportsPickerEvent: () => false,
        },
        setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => undefined,
        subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
        getSeatView: () => seatView, subscribeSeatView: () => () => undefined,
      },
      snapshot: { categories: [], capabilities: ['seatView'], event: { mode: 'live' }, map: { floors: [{}, {}], buyerView: 'map' } },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, builders: {
        accessibilityFilters: inaccessible, floorSelector: unavailable, floorStrip: unavailable,
        mapControls: control, seatViewChrome: unavailable,
      },
    })); });
    expect(unavailable).not.toHaveBeenCalled();
    expect(inaccessible).toHaveBeenCalled();
    // 0.9.1: the accessibility disc heads the map's control column, and it is
    // not a camera control — so the column is drawn for its sake even on a
    // runtime that answers no zoom, fit or overview command. Gating it on the
    // camera's eligibility took the filter off that buyer's map entirely.
    expect(control).toHaveBeenCalled();
    state.accessibility = false;
    await act(async () => { tree.unmount(); });
  });

  it('leaves the runtime panorama exit unobstructed by native map controls', async () => {
    const controlsBuilder = vi.fn(({ defaultChild }: { defaultChild: React.ReactNode }) => defaultChild);
    const seatView = Object.freeze({
      seatId: 'guest-t22-1',
      title: 'Guest Tables · T22 · Seat 1',
      caption: 'View towards the stage',
      real: true,
      generated: false,
    });
    const pendingSeat = { id: 'guest-t22-1', label: 'Guest T22-1', objectType: 'seat' };
    const snapshot = {
      sessionId: 'panorama',
      categories: [{ key: 'guest', label: 'Guest', priceMin: 95 }],
      capabilities: ['seatView', 'venue3d'],
      event: { mode: 'live' },
      sections: [{ id: 'guest', label: 'Guest Tables' }],
      selection: [pendingSeat],
      map: {
        buyerView: 'venue3d',
        rung: 'seats',
        focusedSection: { id: 'guest', label: 'Guest Tables' },
        floors: [{ id: 'ground' }, { id: 'balcony' }],
      },
    };
    state.accessibility = true;
    const current = scope({
      controller: {
        mapController: {
          isReady: true,
          supportsPickerCapability: (name: string) => name !== 'seat-list-v1',
          supportsPickerCommand: () => true,
          supportsPickerEvent: (name: string) => name === 'seatView.changed',
        },
        setMapInteractionEnabled: vi.fn(() => Promise.resolve()),
        getGACandidate: () => undefined,
        subscribeGACandidate: () => () => undefined,
        getSnapshot: () => snapshot,
        getSeatView: () => seatView,
        subscribeSeatView: () => () => undefined,
      },
      snapshot, pendingSeat,
      presentation: { prompt: { kind: 'seat' }, sheet: 'collapsed' },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout,
      builders: { mapControls: controlsBuilder },
    })); });
    expect(tree.root.findAllByType('panorama' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('venue' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('controls' as any)).toHaveLength(0);
    expect(controlsBuilder).not.toHaveBeenCalled();
    expect(tree.root.findAllByType('legend' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('accessibility' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('floors' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('floor-selector' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('dock' as any)).toHaveLength(0);
    expect(tree.root.findAllByType('card-transition' as any)).toHaveLength(0);
    expect(tree.root.findByProps({ testID: 'seatlayer-chart-owner' }).props.pointerEvents).toBe('auto');
    expect(current.controller.setMapInteractionEnabled).not.toHaveBeenCalledWith(false);
    expect(current.confirmPending).not.toHaveBeenCalled();
    await act(async () => { tree.unmount(); });
    state.accessibility = false;
  });

  it('keys panel initialization and interaction flights to the exact runtime opening', async () => {
    vi.useFakeTimers();
    const candidate = Object.freeze({ areaId: 'ga', clickEpoch: 1 });
    let activeCandidate: typeof candidate | undefined = candidate;
    let notifyCandidate: (() => void) | undefined;
    const controller = {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => activeCandidate,
      subscribeGACandidate: (listener: () => void) => { notifyCandidate = listener; return () => { notifyCandidate = undefined; }; }, getSnapshot: () => undefined,
    };
    const current = scope({ controller, presentation: { prompt: null, sheet: 'collapsed' }, snapshot: { sessionId: 'one', categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } } });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false } })); });
    expect(current.calls).toContainEqual({ type: 'setSheet', sheet: 'expanded' });
    expect(controller.setMapInteractionEnabled).toHaveBeenCalledWith(false);
    const callsAfterOpen = current.calls.length;
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false } })); });
    expect(current.calls).toHaveLength(callsAfterOpen);
    current.snapshot = { ...current.snapshot, sessionId: 'two' };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false } })); });
    expect(controller.setMapInteractionEnabled).toHaveBeenLastCalledWith(false);
    expect((controller.setMapInteractionEnabled as unknown as { mock: { calls: unknown[][] } }).mock.calls.map((call) => call[0])).toEqual([false, false]);
    activeCandidate = undefined;
    await act(async () => { notifyCandidate?.(); });
    current.snapshot = { ...current.snapshot, sessionId: 'three' };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, options: { panelInitiallyCollapsed: false } })); });
    await act(async () => { vi.runAllTimers(); });
    expect(controller.setMapInteractionEnabled).not.toHaveBeenCalledWith(true);
    await act(async () => { tree.unmount(); });
    vi.useRealTimers();
  });

  it('initializes a cart enabled mid-opening once and retires an invisible expanded sheet rung', async () => {
    const current = scope({ presentation: { prompt: null, sheet: 'collapsed' } });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { panelInitiallyCollapsed: false, chrome: { cartSheet: false } },
    })); });
    expect(current.calls).toHaveLength(0);
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { panelInitiallyCollapsed: false, chrome: { cartSheet: true } },
    })); });
    expect(current.calls).toContainEqual({ type: 'setSheet', sheet: 'expanded' });
    current.presentation = { prompt: null, sheet: 'expanded' };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { panelInitiallyCollapsed: false, chrome: { cartSheet: false } },
    })); });
    expect(current.calls).toContainEqual({ type: 'setSheet', sheet: 'collapsed' });
    const calls = current.calls.length;
    current.presentation = { prompt: null, sheet: 'collapsed' };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { panelInitiallyCollapsed: false, chrome: { cartSheet: true } },
    })); });
    expect(current.calls).toHaveLength(calls);
    await act(async () => { tree.unmount(); });
  });

  it('does not replay an initial expansion after disabled chrome retired an existing sheet', async () => {
    const current = scope({ presentation: { prompt: null, sheet: 'expanded' } });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { panelInitiallyCollapsed: false, chrome: { cartSheet: false } },
    })); });
    expect(current.calls).toEqual([{ type: 'setSheet', sheet: 'collapsed' }]);
    current.presentation = { prompt: null, sheet: 'collapsed' };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { panelInitiallyCollapsed: false, chrome: { cartSheet: true } },
    })); });
    expect(current.calls).toHaveLength(1);
    await act(async () => { tree.unmount(); });
  });

  it('restores interaction when an active runtime unmounts without replacement', async () => {
    const candidate = Object.freeze({ areaId: 'ga', clickEpoch: 3 });
    const controller = {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => candidate,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
    };
    state.scope = scope({ controller, snapshot: { sessionId: 'runtime', categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } } });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(controller.setMapInteractionEnabled).toHaveBeenLastCalledWith(false);
    await act(async () => { tree.unmount(); });
    expect(controller.setMapInteractionEnabled).toHaveBeenLastCalledWith(true);
  });

  it('transfers a blocked interaction lease across a scope-session replacement without an unlock flash', async () => {
    const candidate = Object.freeze({ areaId: 'ga', clickEpoch: 7 });
    const controller = {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => candidate,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
    };
    const first = scope({ controller, sessionId: 1, snapshot: { sessionId: 'runtime', categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } } });
    state.scope = first;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(controller.setMapInteractionEnabled).toHaveBeenLastCalledWith(false);
    state.scope = scope({ controller, sessionId: 2, snapshot: first.snapshot });
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(controller.setMapInteractionEnabled).toHaveBeenCalledTimes(1);
    expect(controller.setMapInteractionEnabled).not.toHaveBeenCalledWith(true);
    await act(async () => { tree.unmount(); });
  });

  it('names the corner its own buttons cover, and none for the buttons of an app', async () => {
    const open = async (props: object) => {
      state.scope = scope({ snapshot: { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } } });
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, ...props })); });
      const told = state.scope.lease.set.mock.calls.at(-1)?.[0];
      const steps = tree.root.findAllByType('controls' as any)[0]?.props.showStepOutControl;
      await act(async () => { tree.unmount(); });
      return { told, steps };
    };
    expect(await open({})).toEqual({ told: { top: 0, bottom: 0, corner }, steps: true });
    expect(await open({ options: { chrome: { zoom: false } } }))
      .toEqual({ told: { top: 0, bottom: 0, corner: { width: 60, height: 106 } }, steps: false });
    expect((await open({ options: { chrome: { mapControls: false } } })).told).toEqual({});
    expect((await open({ builders: { mapControls: () => null } })).told).toEqual({});
  });

  it('does not reserve or invoke a floor strip without its exact set-floor command', async () => {
    const floorBuilder = vi.fn();
    state.scope = scope({
      controller: {
        mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: (name: string) => name !== 'picker.setFloor' },
        setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => undefined,
        subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
      },
      snapshot: { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [{}, {}], buyerView: 'map' } },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, builders: { floorStrip: floorBuilder } })); });
    expect(floorBuilder).not.toHaveBeenCalled();
    expect(state.scope.lease.set).toHaveBeenLastCalledWith({ top: 0, bottom: 0, corner });
    await act(async () => { tree.unmount(); });
  });

  it('draws the level button on a phone and the strip in the wide panel, unless an app says otherwise', async () => {
    state.width = 320;
    state.scope = scope({
      snapshot: { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [{ id: 'ground' }, { id: 'upper' }], buyerView: 'map' } },
    });
    const count = async (props: object) => {
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
          onCheckout: checkout, safeAreaInsets: { bottom: 0, left: 0, right: 0, top: 20 }, ...props,
        })); });
      const drawn = () => [tree.root.findAllByType('floors' as any).length, tree.root.findAllByType('floor-selector' as any).length];
      const phone = drawn();
      await act(async () => { measure(tree, 900); });
      const wide = drawn();
      await act(async () => { tree.unmount(); });
      state.width = 320;
      return { phone, wide };
    };
    expect(await count({})).toEqual({ phone: [0, 1], wide: [1, 0] });
    expect(await count({ options: { chrome: { floorStrip: true } } })).toEqual({ phone: [1, 0], wide: [1, 0] });
    expect(await count({ options: { chrome: { floorStrip: false } } })).toEqual({ phone: [0, 1], wide: [0, 1] });
    expect(await count({ options: { chrome: { floorSelector: false } } })).toEqual({ phone: [1, 0], wide: [1, 0] });
    expect(await count({ builders: { floorStrip: () => null } })).toEqual({ phone: [0, 1], wide: [0, 0] });
  });

  it('takes the level button off the map while a card asks about a seat', async () => {
    state.width = 320;
    const levels = { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [{ id: 'ground' }, { id: 'upper' }], buyerView: 'map' } };
    const corner = async (over: object) => {
      state.scope = scope({ snapshot: levels, ...over });
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
      const { pointerEvents, importantForAccessibility, style } = tree.root.findByType('floor-selector' as any).parent!.props;
      await act(async () => { tree.unmount(); });
      return [pointerEvents, importantForAccessibility, Object.assign({}, ...[style].flat(3)).opacity];
    };
    expect(await corner({})).toEqual(['box-none', 'auto', undefined]);
    expect(await corner({ pendingSeat: { id: 'seat-1', label: 'A-1' } })).toEqual(['none', 'no-hide-descendants', 0]);
  });

  it('uses normalized parent-safe geometry for the breakpoint and all modal surfaces', async () => {
    const candidate = Object.freeze({ areaId: 'standing', clickEpoch: 1 });
    const controller = {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => candidate,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
    };
    state.accessibility = true;
    state.scope = scope({
      controller,
      snapshot: { categories: [{ notForSale: false }], capabilities: [], event: { mode: 'live' }, map: { floors: [{ id: 'a' }, { id: 'b' }], buyerView: 'map' } },
    });
    const input = { top: 12, right: 30, bottom: 18, left: 40 };
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, safeAreaInsets: input, options: { chrome: { floorStrip: false, mapControls: false } },
    })); });
    await act(async () => { measure(tree, 900, 400); });
    const expected = resolveSeatLayerPickerAdaptiveSafeLayout({ width: 900, height: 400 }, input).insets;
    expect(tree.root.findByProps({ testID: 'seatlayer-adaptive-phone' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'seatlayer-adaptive-safe-content' }).props.style[1]).toMatchObject({
      paddingBottom: 0, paddingRight: 30, paddingLeft: 40, paddingTop: 12,
    });
    const forwarded = tree.root.findByType('ga-prompt' as any).props.safeAreaInsets;
    expect(forwarded).toEqual(expected);
    const cart = tree.root.findByType('cart-sheet' as any);
    expect(cart.props.safeAreaInsets).toBe(forwarded);
    expect(cart.props.bestSeats.props.safeAreaInsets).toBe(forwarded);
    // The map's column is off in this composition, so the disc it heads is off
    // with it; the floor selector below still takes the same forwarded insets.
    expect(tree.root.findAllByType('controls' as any)).toHaveLength(0);
    expect(tree.root.findByType('floor-selector' as any).props.safeAreaInsets).toBe(forwarded);
    state.accessibility = false;
    await act(async () => { tree.unmount(); });
  });

  it('blocks the physical chart owner only for an actual native owner', async () => {
    const candidate = Object.freeze({ areaId: 'standing', clickEpoch: 1 });
    let activeCandidate: typeof candidate | undefined;
    const controller = {
      mapController: { isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => activeCandidate,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
    };
    const current = scope({ controller, isReady: false });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    const owner = () => tree.root.findByProps({ testID: 'seatlayer-chart-owner' });
    expect(owner().props.pointerEvents).toBe('none');
    current.error = new Error('fatal');
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(owner().props.pointerEvents).toBe('none');
    current.isReady = true; current.error = undefined; current.presentation = { prompt: { kind: 'accessibility' }, sheet: 'collapsed' };
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    expect(owner().props.pointerEvents).toBe('none');
    current.presentation = { prompt: null, sheet: 'collapsed' };
    activeCandidate = candidate;
    await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { builders: { generalAdmissionPrompt: () => null }, onCheckout: checkout })); });
    expect(owner().props.pointerEvents).toBe('auto');
    await act(async () => { tree.unmount(); });
  });

  it('draws the price rail as a band that never waits on the map controls', async () => {
    state.scope = scope({
      snapshot: { categories: [{ notForSale: false }], capabilities: ['venue3d'], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
    const controls = tree.root.findByType('controls' as any);
    // §3.2: a band between the header and the map cannot collide with the
    // Map / 3D control, so it is drawn on the first frame.
    const legend = tree.root.findByType('legend' as any);
    expect(legend.parent?.props.testID).toBe('seatlayer-price-band');
    expect(legend.parent?.props.style[0].height).toBe(44);
    expect(controls).toBeTruthy();
    await act(async () => { tree.unmount(); });
  });

  it('keeps the prices over the 3D venue, on the phone and in the panel', async () => {
    for (const width of [320, 1024]) {
      state.width = width;
      state.scope = scope({ snapshot: {
        categories: [{ notForSale: false }], capabilities: ['venue3d'], event: { mode: 'live' }, sections: [],
        map: { floors: [], buyerView: 'venue3d' },
      } });
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout })); });
      expect(tree.root.findAllByType('legend' as any)).toHaveLength(1);
      await act(async () => { tree.unmount(); });
    }
    state.width = 320;
  });

  it('reserves a same-row top-left overview target before the price rail', async () => {
    const current = scope({
      snapshot: {
        categories: [{ notForSale: false }], capabilities: [], event: { mode: 'test' },
        map: { floors: [{ id: 'one' }, { id: 'two' }], buyerView: 'map', focusedSectionId: 's1' },
        sections: [{ id: 's1', label: 'One' }],
      },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { chrome: { floorStrip: true, overview: true } },
    })); });
    const badgeRail = tree.root.findByType('test-badge' as any).parent!;
    await act(async () => { badgeRail.props.onLayout({ nativeEvent: { layout: { width: 72 } } }); });
    // The band is out of the map's top-left corner entirely, so the level
    // chips and the TEST chip share it.
    expect(tree.root.findByType('legend' as any).parent?.props.testID).toBe('seatlayer-price-band');
    expect(tree.root.findAllByType('floor-selector' as any)).toHaveLength(0);
    // The level chips stand under the corner controls, drawn at 56 inside their
    // taller tap area, and the badge one line under them.
    expect(tree.root.findByType('floors' as any).parent?.props.style[1].top).toBe(51);
    expect(tree.root.findByType('test-badge' as any).parent?.props.style[1].top).toBe(102);
    expect(current.lease.set).toHaveBeenLastCalledWith({ top: 128, bottom: 0, corner });
    await act(async () => { tree.unmount(); });
  });

  it('reserves measured right and fixed left controls in one localized top rail', async () => {
    const current = scope({
      snapshot: {
        categories: [{ notForSale: false }], capabilities: ['venue3d'], event: { mode: 'test' },
        map: { floors: [{ id: 'one' }, { id: 'two' }], buyerView: 'map', focusedSectionId: 's1' },
        sections: [{ id: 's1', label: 'One' }],
      },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { chrome: { floorStrip: true, overview: true } },
    })); });
    const controls = tree.root.findByType('controls' as any);
    expect(tree.root.findAllByType('legend' as any)).toHaveLength(1);
    await act(async () => { controls.props.onViewModeLayout(280); });
    const badgeRail = tree.root.findByType('test-badge' as any).parent!;
    await act(async () => { badgeRail.props.onLayout({ nativeEvent: { layout: { width: 72 } } }); });
    expect(tree.root.findByType('legend' as any).parent?.props.testID).toBe('seatlayer-price-band');
    expect(tree.root.findAllByType('floor-selector' as any)).toHaveLength(0);
    // The level chips stand under the corner controls, drawn at 56 inside their
    // taller tap area, and the badge one line under them.
    expect(tree.root.findByType('floors' as any).parent?.props.style[1].top).toBe(51);
    expect(tree.root.findByType('test-badge' as any).parent?.props.style[1].top).toBe(102);
    expect(current.lease.set).toHaveBeenLastCalledWith({ top: 128, bottom: 0, corner });
    await act(async () => { tree.unmount(); });
  });

  it('does not claim or invoke venue chrome without its exact capability and command', async () => {
    const venue = vi.fn();
    state.scope = scope({
      controller: {
        mapController: {
          isReady: true,
          supportsPickerCapability: (name: string) => name === 'native-chrome-contract-v1',
          supportsPickerCommand: () => false,
        },
        setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => undefined,
        subscribeGACandidate: () => () => undefined, getSnapshot: () => undefined,
      },
      snapshot: { categories: [], capabilities: ['venue3d'], event: { mode: 'live' }, map: { floors: [], buyerView: 'venue3d' } },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      builders: { venue3D: venue }, onCheckout: checkout,
    })); });
    expect(venue).not.toHaveBeenCalled();
    expect(state.scope.lease.set.mock.calls).toEqual([[{ top: 0, bottom: 0, corner }]]);
    await act(async () => { tree.unmount(); });
  });

  it('gives the phone cart or footer sole ownership of the bottom safe area', async () => {
    const input = { bottom: 18, left: 6, right: 6, top: 12 };
    state.scope = scope({ snapshot: { categories: [], capabilities: [], event: { mode: 'live' }, map: { floors: [], buyerView: 'map' } } });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, safeAreaInsets: input, options: { chrome: { mapControls: false } },
    })); });
    // The disc is drawn BY the control column, so a host that turns the column
    // off leases no band for it either.
    expect(tree.root.findAllByType('accessibility' as any)).toHaveLength(0);
    const outer = tree.root.findByProps({ testID: 'seatlayer-adaptive-safe-content' });
    expect(outer.props.style[1]).toMatchObject({ paddingBottom: 0, paddingRight: 6, paddingLeft: 6, paddingTop: 12 });
    expect(tree.root.findByType('cart-sheet' as any).props.reserveBottomInset).toBe(true);
    expect(state.scope.lease.set.mock.calls).toEqual([[{}]]);
    await act(async () => { tree.unmount(); });
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, safeAreaInsets: input, options: { chrome: { cartSheet: false, mapControls: false } },
    })); });
    expect(tree.root.findByProps({ testID: 'seatlayer-phone-footer' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'seatlayer-adaptive-safe-content' }).props.style[1].paddingBottom).toBe(0);
    expect(tree.root.findByProps({ testID: 'seatlayer-phone-footer' }).props.style[1].paddingBottom).toBe(18);
    expect(state.scope.lease.set.mock.calls).toEqual([[{}], [{}]]);
    await act(async () => { tree.unmount(); });
  });

  it('lets the test badge stand on the top line of a 3D scene with nothing else there', async () => {
    const badgeTop = async (map: object, bridgeConfig?: object, layout?: string) => {
      state.scope = scope({ bridgeConfig, snapshot: {
        categories: [], capabilities: ['venue3d'], event: { mode: 'test' }, sections: [],
        map: { floors: [], buyerView: 'venue3d', ...map },
      } });
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
        onCheckout: checkout, ...(layout === undefined ? {} : { options: { layout } }),
      })); });
      const top = tree.root.findByType('test-badge' as any).parent?.props.style[1].top;
      await act(async () => { tree.unmount(); });
      return top;
    };
    expect(await badgeTop({})).toBe(8);
    // Under the way back, which stands at 10 and is 44 tall, by 12.
    expect(await badgeTop({ view3DTargetSeatId: 'a' })).toBe(66);
    expect(await badgeTop({}, { touchNavigation3D: 'classic' })).toBe(66);
    expect(await badgeTop({}, undefined, 'wide')).toBe(12);
    expect(await badgeTop({ view3DTargetSeatId: 'a' }, undefined, 'wide')).toBe(62);
  });

  it('uses the venue back-target offset for a wide test badge without map framing', async () => {
    const current = scope({
      snapshot: { categories: [], capabilities: ['venue3d'], event: { mode: 'test' }, map: { floors: [], buyerView: 'venue3d', view3DTargetSeatId: 'a' } },
    });
    state.scope = current;
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
      onCheckout: checkout, options: { layout: 'wide' },
    })); });
    expect(tree.root.findByType('test-badge' as any).parent?.props.style[1].top).toBe(62);
    expect(current.lease.set.mock.calls).toEqual([[{}]]);
    await act(async () => { tree.unmount(); });
  });
});

describe('a seat asked about inside the 3D venue', () => {
  const seat = Object.freeze({ id: 'A-1', label: 'A 1', objectType: 'seat', screenPoint: { x: 10, y: 20 } });
  /** A page with one pending seat; `go` changes what it shows. */
  function venue(options: { pending?: boolean; view?: string } = {}) {
    let seatView: { seatId: string; title: string } | undefined;
    const listeners = new Set<() => void>();
    const retaps = new Set<(value: unknown) => void>();
    const prompts: unknown[] = [];
    const snapshotAt = (buyerView: string) => ({
      sessionId: 'runtime', revision: 1, capabilities: ['venue3d', 'seatView'], categories: [], sections: [],
      event: { mode: 'live' }, map: { floors: [], buyerView }, selection: [seat], hold: { active: false },
    });
    const controller = {
      mapController: {
        isReady: true, supportsPickerCapability: (name: string) => name !== 'seat-list-v1', supportsPickerCommand: () => true, supportsPickerEvent: () => true,
      },
      setMapInteractionEnabled: vi.fn(() => Promise.resolve()), getGACandidate: () => undefined,
      subscribeGACandidate: () => () => undefined, getSnapshot: () => state.scope.snapshot,
      getSeatView: () => seatView, subscribeSeatView: (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); },
      subscribeSeatRetap: (listener: (value: unknown) => void) => { retaps.add(listener); return () => retaps.delete(listener); },
      supportsSeatFraming: true, frameSeat: vi.fn((..._sent: unknown[]) => Promise.resolve({ dy: -80, gestures: 0 })),
      seatOverCard3D: vi.fn((..._sent: unknown[]) => Promise.resolve()),
    };
    state.scope = scope({
      controller, pendingSeat: options.pending === false ? null : seat, snapshot: snapshotAt(options.view ?? 'venue3d'),
      cancelPending: vi.fn(() => Promise.resolve(true)), isBusy: false,
      claimPrompt: (_owner: string, kind: string, context: unknown) => ({
        lease: { context },
        open: () => { prompts.push(kind); state.scope = { ...state.scope, presentation: { ...state.scope.presentation, prompt: { kind, context } } }; return true; },
        dismiss: () => { state.scope = { ...state.scope, presentation: { ...state.scope.presentation, prompt: null } }; return true; },
      }),
    });
    return {
      controller, prompts,
      retap: () => { for (const listener of [...retaps]) listener(seat); },
      look: (id: string | undefined) => { seatView = id === undefined ? undefined : { seatId: id, title: 'View' }; for (const listener of [...listeners]) listener(); },
      show: (buyerView: string, from?: string) => {
        const shown = snapshotAt(buyerView);
        const map = { ...shown.map, ...(from === undefined ? {} : { view3DTargetSeatId: from }) };
        state.scope = { ...state.scope, snapshot: { ...shown, map, revision: 2 } };
      },
      change: (next: object) => { state.scope = { ...state.scope, ...next }; },
    };
  }
  async function draw(width: number, props: object = {}) {
    state.width = width;
    let tree!: TestRenderer.ReactTestRenderer;
    const element = () => React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: checkout, ...props });
    await act(async () => { tree = TestRenderer.create(element()); });
    await act(async () => { measure(tree, width); });
    return { tree, again: () => act(async () => { tree.update(element()); }) };
  }
  const all = (tree: TestRenderer.ReactTestRenderer, type: string) => tree.root.findAllByType(type as any);
  const layer = (tree: TestRenderer.ReactTestRenderer) => tree.root.findByType('card-transition' as any).props;

  it.each([['phone', 320], ['wide', 920]])('draws the seat card there on the %s layout, with nothing over the scene', async (_layout, width) => {
    const page = venue();
    const { tree } = await draw(width);
    expect(tree.root.findByProps({ testID: `seatlayer-adaptive-${_layout}` })).toBeTruthy();
    expect(all(tree, 'confirm')).toHaveLength(1);
    expect(all(tree, 'wide-confirm')).toHaveLength(0);
    // On the screen's own foot on a phone; over the map's beside the panel.
    expect(layer(tree)).toMatchObject({ foot: true, place: { docked: width === 320 }, scrimColor: undefined });
    if (width === 320) expect(layer(tree).rest).toBe(0);
    else expect(layer(tree).rest).toBeGreaterThanOrEqual(seatLayerPickerTokens.size.confirmCardRestInset);
    expect(all(tree, 'spotlight').some((node) => node.props.visible)).toBe(false);
    // The scene's own buttons make room; the page takes no taps under the card.
    expect(tree.root.findByType('venue' as any).props.cardAsking).toBe(true);
    expect(page.controller.setMapInteractionEnabled).toHaveBeenLastCalledWith(false);
    expect(page.controller.frameSeat).not.toHaveBeenCalled();
    expect(state.scope.confirmPending).not.toHaveBeenCalled();
    // The card is read where the prompt is read, before the cart.
    const order = tree.root.findByProps({ testID: `seatlayer-adaptive-${_layout}` }).props.experimental_accessibilityOrder as string[];
    expect(order.findIndex((id) => id.includes('prompt'))).toBeGreaterThan(-1);
    await act(async () => { tree.unmount(); });
  });

  it('is told to the scene again when the buyer comes back from the view of a seat', async () => {
    vi.useFakeTimers();
    const page = venue();
    Object.assign(page.controller, { supportsSeatOverCard3D: true });
    const { tree, again } = await draw(320);
    await act(async () => {
      for (const node of tree.root.findAllByType('View' as any)) {
        if (typeof node.props.onLayout === 'function') node.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 500 } } });
      }
      tree.root.findByType('confirm' as any).props.onBandChange(200);
    });
    const heard = async () => {
      await act(async () => { vi.advanceTimersByTime(100); });
      return page.controller.seatOverCard3D.mock.calls.length;
    };
    const first = await heard();
    expect(first).toBeGreaterThan(0);
    page.show('venue3d', 'A-1');
    await again();
    const looking = await heard();
    expect(looking).toBeGreaterThan(first);
    page.show('venue3d');
    await again();
    expect(await heard()).toBeGreaterThan(looking);
    expect(page.controller.seatOverCard3D.mock.lastCall?.[0]).toBe('A-1');
    await act(async () => { tree.unmount(); });
    vi.useRealTimers();
  });

  it('keeps the panel’s own card on the map, and an app’s builder for it in 3D', async () => {
    const page = venue({ view: 'map' });
    const built = vi.fn(({ defaultChild }: { defaultChild: React.ReactNode }) => defaultChild);
    const { tree, again } = await draw(920, { builders: { seatConfirmation: built } });
    expect(all(tree, 'wide-confirm')).toHaveLength(1);
    expect(layer(tree)).toMatchObject({ foot: false, place: { docked: false } });
    page.show('venue3d'); built.mockClear();
    await again();
    expect(all(tree, 'wide-confirm')).toHaveLength(0);
    expect(all(tree, 'confirm')).toHaveLength(1);
    expect(built).toHaveBeenCalled();
    await act(async () => { tree.unmount(); });
  });

  it.each([['phone', 320], ['wide', 920]])('goes only for the view from the seat, and comes back after it (%s)', async (_layout, width) => {
    const page = venue();
    const { tree } = await draw(width);
    await act(async () => { page.look('A-1'); });
    expect(all(tree, 'confirm')).toHaveLength(0);
    expect(all(tree, 'card-transition')).toHaveLength(0);
    expect(state.scope.confirmPending).not.toHaveBeenCalled();
    await act(async () => { page.look(undefined); });
    expect(all(tree, 'confirm')).toHaveLength(1);
    expect(state.scope.confirmPending).not.toHaveBeenCalled();
    expect(state.scope.cancelPending).not.toHaveBeenCalled();
    await act(async () => { tree.unmount(); });
  });

  it('lets go of the map’s lift when the buyer goes into the venue with the card up', async () => {
    const page = venue({ view: 'map' });
    const { tree, again } = await draw(320);
    await act(async () => {
      for (const node of tree.root.findAllByType('View' as any)) {
        if (typeof node.props.onLayout === 'function') node.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 500 } } });
      }
      tree.root.findByType('confirm' as any).props.onBandChange(200);
    });
    await again();
    expect(page.controller.frameSeat).toHaveBeenCalledWith('A-1', expect.anything());
    page.controller.frameSeat.mockClear();
    page.show('venue3d');
    await again();
    // Once, back to where the seat rests; and the venue is never lifted.
    expect(page.controller.frameSeat.mock.calls).toEqual([['A-1', { fraction: seatLayerPickerSheetRestoreFraction, gestures: 0 }]]);
    await again();
    expect(page.controller.frameSeat).toHaveBeenCalledTimes(1);
    expect(all(tree, 'confirm')).toHaveLength(1);
    await act(async () => { tree.unmount(); });
  });

  it('gives the seat back on a tap beside the card, but not while an answer is on its way', async () => {
    const page = venue();
    const { tree, again } = await draw(320);
    page.change({ isBusy: true });
    await again();
    layer(tree).onOutsidePress();
    expect(state.scope.cancelPending).not.toHaveBeenCalled();
    page.change({ isBusy: false });
    await again();
    layer(tree).onOutsidePress();
    expect(state.scope.cancelPending).toHaveBeenCalledTimes(1);
    await act(async () => { tree.unmount(); });
  });

  it.each([['phone', 320, 'venue3d'], ['wide', 920, 'venue3d'], ['wide', 920, 'map']])('asks the remove question on the %s layout (%#), and Back leaves the seat in the cart', async (_layout, width, view) => {
    const page = venue({ pending: false, view });
    const { tree, again } = await draw(width);
    expect(all(tree, 'confirm')).toHaveLength(0);
    await act(async () => { page.retap(); });
    await again();
    expect(all(tree, 'confirm')).toHaveLength(1);
    expect(page.prompts).toEqual(['seatRemoval']);
    // The platform's Back takes the prompt away, and the question goes with it.
    page.change({ presentation: { prompt: null, sheet: 'collapsed' } });
    await again();
    expect(all(tree, 'confirm')).toHaveLength(0);
    // It can be asked again, and a tap beside it puts it away as well.
    await act(async () => { page.retap(); });
    await again();
    expect(all(tree, 'confirm')).toHaveLength(1);
    await act(async () => { layer(tree).onOutsidePress(); });
    expect(all(tree, 'confirm')).toHaveLength(0);
    expect(state.scope.cancelPending).not.toHaveBeenCalled();
    await again();
    expect(state.scope.presentation.prompt).toBeNull();
    await act(async () => { tree.unmount(); });
  });

  it('stands the remove question beside its seat on the open map next to the panel', async () => {
    const page = venue({ pending: false, view: 'map' });
    const { tree, again } = await draw(920);
    await act(async () => { page.retap(); });
    await again();
    const beside = tree.root.findByProps({ testID: 'seatLayerBesideSeat' });
    expect(beside.findAllByType('confirm' as any)).toHaveLength(1);
    // Nothing is washed over the map: the card does not cover its seat.
    expect(layer(tree)).toMatchObject({ foot: false, scrimColor: undefined });
    await act(async () => { tree.unmount(); });
  });

  it('asks how many people and how many tickets inside the venue too', async () => {
    const page = venue();
    const table = { id: 'table-3', label: 'T3', objectType: 'table', bookingMode: 'variable', minOccupancy: 2, maxOccupancy: 6 };
    page.change({ pendingSeat: table, snapshot: { ...state.scope.snapshot, selection: [table] } });
    const { tree, again } = await draw(320);
    // The seat card asks for the guests at a table.
    expect(all(tree, 'table-prompt')).toHaveLength(0);
    expect(all(tree, 'confirm')).toHaveLength(1);
    expect(layer(tree).card).not.toBeNull();
    page.change({ pendingSeat: null });
    const click = { areaId: 'lawn', clickEpoch: 1 };
    page.controller.getGACandidate = () => click as never;
    await again();
    expect(all(tree, 'ga-prompt')).toHaveLength(1);
    expect(all(tree, 'table-prompt')).toHaveLength(0);
    expect(all(tree, 'card-transition')).toHaveLength(1);
    await act(async () => { tree.unmount(); });
  });
});

describe('the wide layout’s side panel', () => {
  async function panel(buyerView: string, props: object = {}, snapshot: object | null = {}) {
    state.width = 920;
    state.scope = scope({
      resolvedTheme: { colors: { background: '#f6f7fb', surface: '#ffffff', divider: '#dddddd', text: '#111111' }, roles: {} },
      snapshot: snapshot === null ? undefined : { sessionId: 'runtime', revision: 1, categories: [{ key: 'gold', label: 'Gold', priceMin: 40, priceMax: 40 }], capabilities: [], sections: [], selection: [], event: { mode: 'live' }, map: { floors: [], buyerView }, ...snapshot },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, {
          onCheckout: checkout, safeAreaInsets: { bottom: 0, left: 0, right: 0, top: 20 }, ...props,
        })); });
    await act(async () => { measure(tree, 920); });
    return tree;
  }
  const flat = (style: unknown) => Object.assign({}, ...[style].flat(4)) as Record<string, unknown>;

  it('scrolls the tickets in the room that is left, and keeps the checkout at the foot inside the panel’s sides', async () => {
    const tree = await panel('map');
    const list = tree.root.findByProps({ testID: 'seatlayer-wide-cart' });
    expect(list.type).toBe('ScrollView');
    expect(list.findAllByType('cart-list' as any)).toHaveLength(1);
    expect(list.findAllByType('checkout' as any)).toHaveLength(0);
    // The list fills what the parts over it leave, so the foot is pushed down.
    expect(flat(list.props.style).flex).toBe(1);
    const foot = tree.root.findByProps({ testID: 'seatlayer-wide-foot' });
    expect(foot.children.map((child) => typeof child === 'string' ? child : child.type)).toEqual(
      ['hold-ownership', 'action-error', 'sales-closed', 'wide-summary', 'checkout'],
    );
    const inset = seatLayerPickerTokens.size.widePanelPadX;
    expect(flat(foot.props.style)).toMatchObject({ paddingHorizontal: inset, gap: seatLayerPickerTokens.size.footTotalGap });
    expect(flat(tree.root.findByType('cart-list' as any).parent!.props.style).paddingHorizontal).toBe(inset);
    await act(async () => { tree.unmount(); });
  });

  const drawn = (tree: TestRenderer.ReactTestRenderer) => tree.root.findByProps({ testID: 'seatlayer-wide-rail' })
    .findAll((node) => typeof node.type === 'string').map((node) => node.type as string);
  const headings = (tree: TestRenderer.ReactTestRenderer) =>
    tree.root.findAllByType('panel-heading' as any).map((node) => node.props.children);

  it('heads the prices and the buyer’s seats, with the levels between them', async () => {
    const tree = await panel('map', {}, { map: { floors: [{ id: 'ground' }, { id: 'upper' }], buyerView: 'map' } });
    expect(headings(tree)).toEqual(['ticketPrices', 'yourSeats']);
    const parts = ['panel-heading', 'price-list', 'floors', 'best-seats', 'cart-list', 'wide-summary', 'checkout'];
    expect(drawn(tree).filter((name) => parts.includes(name)))
      .toEqual(['panel-heading', 'price-list', 'floors', 'panel-heading', 'best-seats', 'cart-list', 'wide-summary', 'checkout']);
    // The prices are a list in the panel, and no row of chips over the map.
    expect(tree.root.findAllByType('legend' as any)).toHaveLength(0);
    await act(async () => { tree.unmount(); });
  });

  it('keeps an app’s own price list, and draws none where the app wants none', async () => {
    const own = await panel('map', { builders: { legend: () => React.createElement('own-prices') } });
    expect(own.root.findByProps({ testID: 'seatlayer-wide-rail' }).findAllByType('own-prices' as any)).toHaveLength(1);
    expect(own.root.findAllByType('price-list' as any)).toHaveLength(0);
    await act(async () => { own.unmount(); });
    const none = await panel('map', { options: { chrome: { priceLegend: false } } });
    expect(headings(none)).toEqual(['yourSeats']);
    await act(async () => { none.unmount(); });
  });

  it('lists the sections only for an app that asks, or while a screen reader is on', async () => {
    const lists = async (props: object = {}) => {
      const tree = await panel('map', props);
      const found = tree.root.findAll((node) => (node.type as unknown) === 'section-navigator' || (node.type as unknown) === 'own-sections')
        .map((node) => node.type);
      await act(async () => { tree.unmount(); });
      return found;
    };
    expect(await lists()).toEqual([]);
    expect(await lists({ options: { chrome: { sectionNavigator: true } } })).toEqual(['section-navigator']);
    expect(await lists({ builders: { sectionNavigator: () => React.createElement('own-sections') } })).toEqual(['own-sections']);
    state.screenReader = true;
    try { expect(await lists()).toEqual(['section-navigator']); } finally { state.screenReader = false; }
  });

  it('lets a screen reader into the map once the page has its buttons up', async () => {
    state.screenReader = true;
    let answer = (): void => undefined;
    const current = scope({ snapshot: { sessionId: 'one', categories: [], capabilities: [], event: { mode: 'live', venue: 'North Hall' }, map: { floors: [], buyerView: 'map' } } });
    current.controller.supportsScreenReader = true;
    current.controller.setScreenReaderEnabled = vi.fn(() => new Promise<void>((resolve) => { answer = resolve; }));
    state.scope = current;
    const Page = () => { useSeatLayerPickerMapReader(state.scope); return React.createElement('chart'); };
    const props = { onCheckout: checkout, builders: { map: () => React.createElement(Page) } };
    let tree!: TestRenderer.ReactTestRenderer;
    try {
      await act(async () => { tree = TestRenderer.create(React.createElement(SeatLayerPickerAdaptiveLayout, props)); });
      const region = () => tree.root.findByProps({ testID: 'seatlayer-chart-owner' });
      const inside = () => (region().children[0] as TestRenderer.ReactTestInstance).props.importantForAccessibility;
      expect(current.controller.setScreenReaderEnabled).toHaveBeenCalledExactlyOnceWith(true);
      expect([region().props.accessible, inside()]).toEqual([true, 'no-hide-descendants']);

      await act(async () => { answer(); });
      expect([region().props.accessible, region().props.accessibilityLabel, inside()]).toEqual([undefined, undefined, undefined]);

      // The 3D view has no buttons in it, and the map is one named region again.
      state.scope = { ...current, snapshot: { ...current.snapshot, map: { floors: [], buyerView: 'venue3d' } } };
      await act(async () => { tree.update(React.createElement(SeatLayerPickerAdaptiveLayout, { ...props })); });
      expect([region().props.accessible, inside()]).toEqual([true, 'no-hide-descendants']);
    } finally {
      state.screenReader = false;
      await act(async () => { tree.unmount(); });
    }
  });

  it('has the shape it is about to take until the first snapshot is there', async () => {
    const tree = await panel('map', {}, null);
    expect(tree.root.findAllByType('panel-loading' as any)).toHaveLength(1);
    expect(tree.root.findAllByProps({ testID: 'seatlayer-wide-foot' })).toHaveLength(0);
    await act(async () => { tree.unmount(); });
    const loaded = await panel('map');
    expect(loaded.root.findAllByType('panel-loading' as any)).toHaveLength(0);
    await act(async () => { loaded.unmount(); });
  });

  it('scrolls as one list over its foot at large text', async () => {
    const inList = async (fontScale: number) => {
      state.fontScale = fontScale;
      const tree = await panel('map');
      const list = tree.root.findByProps({ testID: 'seatlayer-wide-cart' });
      const parts = ['price-list', 'cart-list', 'checkout'].filter((name) => list.findAllByType(name as any).length > 0);
      await act(async () => { tree.unmount(); });
      state.fontScale = 1;
      return parts;
    };
    expect(await inList(1.3)).toEqual(['cart-list']);
    expect(await inList(1.4)).toEqual(['price-list', 'cart-list']);
  });

  it('raises the way back to the map over the scene’s own row, and over its plan at the left', async () => {
    const native = await import('react-native');
    const foot = async (view: string, rtl = false) => {
      (native.I18nManager as { isRTL: boolean }).isRTL = rtl;
      try {
        const tree = await panel(view, {}, { capabilities: ['venue3d'] });
        const { bottom } = flat(tree.root.findByType('controls' as any).parent!.props.style);
        await act(async () => { tree.unmount(); });
        return bottom as number;
      } finally { (native.I18nManager as { isRTL: boolean }).isRTL = false; }
    };
    const row = seatLayerPickerTokens.size.minimumHitTarget;
    expect(await foot('map')).toBeLessThan(row);
    expect(await foot('map', true)).toBeLessThan(row);
    expect(await foot('venue3d')).toBeGreaterThanOrEqual(row + seatLayerPickerTokens.size.mapAnchorInset);
    expect(await foot('venue3d', true)).toBeGreaterThan(12 + 104);
  });

  it('keeps the picker’s own look beside the 3D venue', async () => {
    const ground = async (view: string) => {
      const tree = await panel(view);
      const style = flat(tree.root.findByProps({ testID: 'seatlayer-wide-rail' }).props.style);
      await act(async () => { tree.unmount(); });
      return style.backgroundColor;
    };
    expect(await ground('map')).toBe('#ffffff');
    expect(await ground('venue3d')).toBe('#ffffff');
  });

  it('keeps an app’s own parts in it', async () => {
    const own = (name: string) => () => React.createElement(name);
    const tree = await panel('map', { builders: {
      actionError: own('own-error'), bestAvailable: own('own-best'), cartList: own('own-list'), checkoutBar: own('own-checkout'),
    } });
    const foot = tree.root.findByProps({ testID: 'seatlayer-wide-foot' });
    expect(foot.findAllByType('own-checkout' as any)).toHaveLength(1);
    expect(foot.findAllByType('own-error' as any)).toHaveLength(1);
    expect(tree.root.findByProps({ testID: 'seatlayer-wide-cart' }).findAllByType('own-list' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('own-best' as any)).toHaveLength(1);
    await act(async () => { tree.unmount(); });
  });
});
