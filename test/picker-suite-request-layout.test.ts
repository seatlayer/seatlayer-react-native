import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const state = vi.hoisted(() => ({ asks: undefined as boolean | undefined, place: undefined as any, scope: undefined as any, window: { width: 390, height: 844, fontScale: 1 } }));

vi.mock('react-native', () => {
  const still = { start: (done?: (result: { finished: boolean }) => void) => done?.({ finished: true }), stop: () => {} };
  return {
    AccessibilityInfo: { addEventListener: () => ({ remove: () => {} }), isReduceMotionEnabled: async () => false, isScreenReaderEnabled: async () => false },
    Animated: { View: 'Animated.View', Value: class { interpolate() { return 1; } setValue() {} }, timing: () => still },
    Easing: { bezier: () => 'easing' }, I18nManager: { isRTL: false }, PixelRatio: { getFontScale: () => 1 }, Pressable: 'Pressable', ScrollView: 'ScrollView',
    StyleSheet: { create: <T,>(value: T) => value, flatten: (value: unknown) => Object.assign({}, ...[value].flat(9)), hairlineWidth: 1, absoluteFill: {} },
    StatusBar: 'StatusBar', Text: 'Text', View: 'View', useWindowDimensions: () => state.window,
  };
});
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => state.scope }));
vi.mock('../src/picker/SeatLayerPickerChart', async () => {
  const { useContext } = await import('react');
  const { SeatLayerSuiteAskingContext } = await import('../src/picker/suiteAsking');
  return { SeatLayerPickerChart: () => { state.asks = useContext(SeatLayerSuiteAskingContext); return null; } };
});
vi.mock('../src/picker/SeatLayerSuiteRequestCard', async () => {
  const { createElement, useContext } = await import('react');
  const { SeatLayerPickerCardPlaceContext } = await import('../src/picker/confirmCardRoom');
  return { SeatLayerSuiteRequestCard: (props: object) => { state.place = useContext(SeatLayerPickerCardPlaceContext); return createElement('suite-request', props); } };
});
vi.mock('../src/picker/SeatLayerConfirmCard', () => ({ SeatLayerConfirmCard: 'confirm' }));
vi.mock('../src/picker/SeatLayerPickerSeatConfirmation', () => ({ SeatLayerPickerSeatConfirmation: 'wide-confirm' }));
vi.mock('../src/picker/SpotlightGlass', () => ({ SpotlightGlass: 'spotlight' }));
vi.mock('../src/picker/SeatLayerPickerDecisionPrompts', () => ({ SeatLayerPickerGAPrompt: 'ga-prompt', SeatLayerPickerTablePrompt: 'table-prompt' }));
vi.mock('../src/picker/SeatLayerMapControls', () => ({ SeatLayerMapControls: 'controls', seatLayerPickerMapControlsEdgeInset: 12, seatLayerPickerMapControlsRailTop: 8 }));
vi.mock('../src/picker/accessibility', () => ({ SeatLayerPickerAccessibilityFilters: 'accessibility', canRenderSeatLayerPickerAccessibilityFilters: () => false }));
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
vi.mock('../src/picker/status', () => ({
  SeatLayerPickerEmptyView: 'empty', SeatLayerPickerErrorView: 'error', SeatLayerPickerLoadingView: 'loading', SeatLayerPickerTestModeIndicator: 'test-badge',
}));
vi.mock('../src/picker/systemStatusBar', () => ({ SeatLayerPickerSystemStatusBar: 'system-bars' }));
vi.mock('../src/picker/scopeBackHandler', () => ({ SeatLayerPickerScopeBackHandler: 'back-handler' }));
vi.mock('../src/picker/SeatLayerDockBar', () => ({ SeatLayerDockBar: 'dock' }));
vi.mock('../src/picker/SeatLayerPickerStateOverlays', () => ({ SeatLayerPickerSoldOutOverlay: 'sold-out', SeatLayerPickerBookedOverlay: 'booked' }));
vi.mock('../src/picker/SeatLayerPickerAccessPanel', () => ({ SeatLayerPickerAccessPanel: 'access-panel', SeatLayerPickerSalesClosedStatement: 'sales-closed' }));
vi.mock('../src/picker/SeatLayerHoldOwnershipNotice', () => ({ SeatLayerHoldOwnershipNotice: 'hold-ownership' }));
vi.mock('../src/picker/SeatLayerPickerToast', () => ({
  SeatLayerPickerToastLayer: 'toast-layer', useSeatLayerPickerToastQueue: () => ({ queue: { current: null }, show: () => {} }),
}));

import { SeatLayerPickerAdaptiveLayout, type SeatLayerPickerAdaptiveLayoutProps } from '../src/picker/SeatLayerPickerAdaptiveLayout';
import { SeatLayerPickerPromptOwnership } from '../src/picker/promptOwnership';
import { seatLayerSuiteFormOf } from '../src/picker/suiteRequestFormState';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { settle, suitePage } from './fixtures/suiteRequest';

type Page = Awaited<ReturnType<typeof suitePage>>;
let page: Page;
let tree: ReactTestRenderer;
let back: () => void;
let cues: string[];
let extra: Record<string, unknown>;

const lease = { set: () => {}, remove: () => {} };

function Picker(props: Partial<SeatLayerPickerAdaptiveLayoutProps>): React.ReactElement {
  const snapshot = React.useSyncExternalStore(page.controller.subscribe, page.controller.getSnapshot);
  const [presentation, setState] = React.useState({ prompt: null as unknown, sheet: 'expanded' });
  const prompts = React.useRef(new SeatLayerPickerPromptOwnership()).current;
  const show = React.useCallback((prompt: unknown) => setState((now) => ({ ...now, prompt })), []);
  back = () => { if (prompts.dismissActive()) show(null); };
  const claimPrompt = React.useCallback((owner: string, kind: string, context: unknown) => {
    const claimed = prompts.claim(owner, kind, context);
    return claimed && {
      dismiss: () => { if (prompts.dismiss(claimed)) show(null); return true; }, lease: claimed,
      open: () => { show(prompts.asPresentation(claimed)); return true; },
    };
  }, [prompts, show]);
  const setPresentation = React.useCallback((event: { type: string; sheet?: string }) => {
    if (event.type === 'setSheet') setState((now) => ({ ...now, sheet: event.sheet! }));
  }, []);
  state.scope = {
    ...state.scope, claimPrompt, controller: page.controller, presentation, setPresentation, snapshot,
    pendingSeat: snapshot?.selection[0] ?? null, ...extra,
  };
  return React.createElement(SeatLayerPickerAdaptiveLayout, { onCheckout: () => undefined, ...props });
}

const find = (id: string): ReactTestInstance => tree.root.findAll((node) => node.props.testID === id && typeof node.type === 'string')[0]!;
const all = (type: string): ReactTestInstance[] => tree.root.findAll((node) => (node.type as unknown) === type);
const layout = (width: number, height: number) => ({ nativeEvent: { layout: { height, width, x: 0, y: 0 } } });
const touch = (x: number, y: number, fingers = 1) => ({ nativeEvent: { pageX: x, pageY: y, touches: Array.from({ length: fingers }, () => ({})) } });
const style = (node: ReactTestInstance): Record<string, unknown> => Object.assign({}, ...[node.props.style].flat(9));
/** The box of the map itself, whose height the lift reads. */
const map = () => find('seatlayer-chart-owner').parent!;

async function open(props: Partial<SeatLayerPickerAdaptiveLayoutProps> = {}): Promise<void> {
  page = await suitePage();
  await act(async () => { tree = create(React.createElement(Picker, props)); });
  await act(async () => {
    find('seatlayer-still-room').props.onLayout(layout(state.window.width, state.window.height));
    tree.root.findAll((node) => typeof node.type === 'string' && String(node.props.testID).startsWith('seatlayer-adaptive-') && node.props.onLayout)[0]!
      .props.onLayout(layout(state.window.width, state.window.height));
    map().props.onLayout(layout(state.window.width, 600));
    map().parent!.props.onLayout(layout(state.window.width, 740));
  });
  await act(async () => { page.ask(); });
}

beforeEach(() => {
  cues = []; extra = {};
  state.window = { width: 390, height: 844, fontScale: 1 };
  state.scope = {
    claimViewportInsetBand: () => lease, clearError: () => {}, confirmPending: () => {}, cancelPending: async () => true, emitHaptic: (cue: string) => { cues.push(cue); },
    isBusy: false, isReady: true, readOnly: false, reportError: () => {}, sessionId: 1, styles: {},
    resolvedTheme: resolveSeatLayerPickerTheme({ mode: 'light' } as never), strings: { locale: 'en', translate: (key: string) => key },
  };
});
afterEach(() => { vi.useRealTimers(); act(() => tree.unmount()); page.controller.dispose(); });

describe('a suite without a price in the ready-made layout', () => {
  it('asks the page for such suites, unless the app says otherwise', async () => {
    await open();
    expect(state.asks).toBe(true);
    for (const [options, asks] of [[{ suiteRequests: false }, false], [{ chrome: { confirmCard: false } }, false], [{ chrome: { confirmCard: false }, suiteRequests: true }, true]] as const) {
      await act(async () => { tree.update(React.createElement(Picker, { options })); });
      expect(state.asks).toBe(asks);
    }
  });

  it.each([['phone', 390, 844], ['wide', 1180, 820]])('stands at the foot (%s), over a map that keeps its colours and its touches', async (layoutName, width, height) => {
    state.window = { width, height, fontScale: 1 };
    await open();
    const card = all('suite-request')[0]!;
    expect(card.props).toMatchObject({ show3D: true, showSeatView: true });
    // The screen's own foot on a phone, the map's beside the panel; and never more than there is.
    expect(state.place.docked).toBe(layoutName === 'phone');
    expect(state.place.room.words).toBeGreaterThan(300);
    expect(state.place.room.words).toBeLessThan(layoutName === 'phone' ? 740 : 600);
    const surface = all('Animated.View').find((node) => node.findAll((child) => child === card).length > 0)!;
    expect(style(surface)).toMatchObject({ justifyContent: 'flex-end' });
    expect(find('seatlayer-chart-owner').props.pointerEvents).toBe('auto');
    expect(all('spotlight').some((glass) => glass.props.visible === true)).toBe(false);
    expect(find('seatlayer-prompt-outside')).toBeUndefined();
    expect(all('controls')[0]!.props.cardAsking).toBe(true);
    expect(page.commands.some(({ type }) => type === 'picker.setInteractionEnabled')).toBe(false);
    // The map is panned clear of it.
    await act(async () => { card.props.onBandChange(220); });
    await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 60); }); });
    expect(page.commands.filter(({ type }) => type === 'picker.frameSeat')[0]?.payload).toMatchObject({ seatId: 's4-2' });
  });

  it('closes an open list of tickets, which would leave it no room', async () => {
    await open();
    expect(state.scope.presentation.sheet).toBe('collapsed');
  });

  it('leaves by a press on the map, not by a finger that moves it', async () => {
    await open();
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 1_000);
    const chart = () => find('seatlayer-chart-owner').props;
    act(() => { chart().onTouchStart(touch(50, 50)); chart().onTouchMove(touch(50, 90)); chart().onTouchEnd(touch(50, 50)); });
    act(() => { chart().onTouchStart(touch(50, 50, 2)); chart().onTouchEnd(touch(50, 50)); });
    expect(all('suite-request')).toHaveLength(1);
    act(() => { chart().onTouchStart(touch(50, 50)); chart().onTouchEnd(touch(53, 50)); });
    expect(all('suite-request')).toHaveLength(0);
    expect(cues).toEqual(['cardCancelled']);
    expect(chart().onTouchStart).toBeUndefined();
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(page.givenBack()).toEqual(['s4-2']);
  });

  it('is not answered by the second tap of a double tap', async () => {
    await open();
    const { onTouchEnd, onTouchStart } = find('seatlayer-chart-owner').props;
    act(() => { onTouchStart(touch(50, 50)); onTouchEnd(touch(50, 50)); });
    expect(all('suite-request')).toHaveLength(1);
  });

  it('makes room for the card of a seat that is pressed beside it', async () => {
    await open();
    await act(async () => { page.select('a-1'); await settle(); });
    expect(all('suite-request')).toHaveLength(0);
    expect(all('confirm')).toHaveLength(1);
    expect(page.givenBack()).toEqual(['s4-2']);
    // The seat's card takes the map its touches again.
    expect(find('seatlayer-chart-owner').props.pointerEvents).toBe('none');
  });

  it('draws the app’s own card, and Back leaves that one too', async () => {
    await open({ builders: { suiteRequest: () => React.createElement('own-card') } });
    expect(all('own-card')).toHaveLength(1);
    expect(state.scope.presentation.prompt).toMatchObject({ kind: 'suiteRequest' });
    await act(async () => { back(); });
    expect(all('own-card')).toHaveLength(0);
    expect(cues).toEqual(['cardCancelled']);
    expect(page.givenBack()).toEqual(['s4-2']);
    expect(page.commands.some(({ type }) => type === 'picker.setInteractionEnabled')).toBe(false);
  });

  it('is not drawn in a picker to look at only', async () => {
    extra = { readOnly: true };
    await open();
    expect(state.asks).toBe(false);
    expect(all('suite-request')).toHaveLength(0);
  });
});

describe('the picker behind the form', () => {
  const room = () => find('seatlayer-still-room');
  const inner = () => style(room().children[0] as ReactTestInstance);
  const resize = (width: number, height: number) => act(() => { room().props.onLayout(layout(width, height)); });

  it('keeps its size while the keyboard takes room from the app’s screen', async () => {
    await open();
    expect(inner()).toEqual({ flex: 1 });
    vi.useFakeTimers();
    const form = seatLayerSuiteFormOf(page.controller)!;
    act(() => form.open());
    expect(inner()).toEqual({ height: 844, width: 390 });
    resize(390, 500);
    expect(inner()).toEqual({ height: 844, width: 390 });
    act(() => form.close());
    expect(inner()).toEqual({ height: 844, width: 390 });
    resize(390, 844);
    act(() => { vi.advanceTimersByTime(700); });
    expect(inner()).toEqual({ flex: 1 });
  });

  it('takes a new size when the phone is turned on its side', async () => {
    await open();
    act(() => seatLayerSuiteFormOf(page.controller)!.open());
    resize(390, 500);
    resize(844, 390);
    expect(inner()).toEqual({ height: 390, width: 844 });
  });
});
