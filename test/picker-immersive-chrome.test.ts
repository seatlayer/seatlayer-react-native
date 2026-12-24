import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

const device = vi.hoisted(() => ({ scale: 1, width: 390 }));

vi.mock('react-native', () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise.resolve(false),
    addEventListener: () => ({ remove() {} }),
  },
  Animated: {
    Value: class { constructor(readonly value: number) {} },
    View: 'AnimatedView',
    timing: () => ({ start: () => undefined, stop: () => undefined }),
  },
  Easing: { bezier: () => 'ease' },
  I18nManager: { isRTL: false },
  StyleSheet: { create: <T>(value: T) => value, flatten: (value: unknown) => value },
  useWindowDimensions: () => ({ fontScale: device.scale, height: 844, scale: 2, width: device.width }),
  View: 'View', Text: 'Text', Pressable: 'Pressable',
}));

import {
  dispatchSeatLayerVenue3DNavigationMode,
  dispatchSeatLayerVenue3DAction,
  dispatchSeatLayerVenue3DBackOverride,
  dispatchSeatLayerVenue3DCameraAction,
  dispatchSeatLayerVenue3DSeatView,
  planSeatLayerVenue3DAction,
  projectSeatLayerPanoramaWording,
  resolveSeatLayerPickerImmersiveTheme,
  seatLayerImmersiveDuration,
  seatLayerImmersiveInsetPlan,
  seatLayerImmersiveRequestIsCurrent,
  seatLayerPanoramaHasContent,
  seatLayerPanoramaIsOwned,
  seatLayerVenue3DIsOwned,
  seatLayerVenue3DHasFocusedView,
  seatLayerVenue3DNavigationIsOwned,
  seatLayerVenue3DCaption,
  seatLayerVenue3DCaptionInRoom,
  seatLayerVenue3DNeighbours,
} from '../src/picker/immersiveChrome';
import { translateSeatLayerPickerString } from '../src/picker/locale';
import { SeatLayerSeatPanoramaChromeView } from '../src/picker/SeatLayerSeatPanoramaChrome';
import { SeatLayerVenue3DChromeView } from '../src/picker/SeatLayerVenue3DChrome';
import { resolveSeatLayerPickerMapChromeTheme } from '../src/picker/mapChromeTheme';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const theme = {
  colors: {
    accent: '#ffcc00', background: '#fafafa', divider: '#dddddd', error: '#cc0000',
    mapBackground: '#ffffff', mapRowLabel: '#333333', mapSelection: '#0000ff', mapText: '#111111',
    mutedText: '#666666', onAccent: '#000000', surface: '#ffffff', text: '#111111',
  },
  fontFamily: undefined,
  layout: { minimumHitTarget: 44 },
  motion: seatLayerPickerTokens.motion,
  radius: 8,
  themeMode: 'light',
} as any;

function snapshot(targetId = 'seat-2'): any {
  const selection = [
    { id: 'seat-1', sectionLabel: 'Stalls', rowLabel: 'A', seatNumber: '1' },
    { id: 'seat-2', sectionLabel: 'Stalls', rowLabel: 'A', seatNumber: '2' },
    { id: 'seat-3', sectionLabel: 'Stalls', rowLabel: 'A', seatNumber: '3' },
  ];
  const index = selection.findIndex((seat) => seat.id === targetId);
  return {
    sessionId: 'runtime-1',
    capabilities: ['venue3d', 'seatView'],
    map: {
      buyerView: 'venue3d', focusedSectionId: 'stalls', rung: 'seats',
      view3DTargetSeatId: targetId, view3DTargetSeat: selection[index],
      view3DPreviousSeatId: index > 0 ? selection[index - 1]!.id : null,
      view3DNextSeatId: index >= 0 && index + 1 < selection.length ? selection[index + 1]!.id : null,
      view3DFocusedSectionId: 'stalls',
    },
    selection,
  };
}

describe('immersive venue and panorama chrome', () => {
  it('gates venue and panorama ownership on their exact data and bridge legs', () => {
    expect(seatLayerVenue3DIsOwned({ buyerView: 'venue3d', hasSnapshotFeature: true, nativeContract: true, setBuyerView: true })).toBe(true);
    expect(seatLayerVenue3DIsOwned({ buyerView: 'map', hasSnapshotFeature: true, nativeContract: true, setBuyerView: true })).toBe(false);
    expect(seatLayerVenue3DIsOwned({ buyerView: 'venue3d', hasSnapshotFeature: false, nativeContract: true, setBuyerView: true })).toBe(false);
    expect(seatLayerVenue3DNavigationIsOwned({ buyerView: 'venue3d', hasSnapshotFeature: true, nativeContract: true, setBuyerView: true, navigationCapability: true, setNavigationMode: true })).toBe(true);
    expect(seatLayerVenue3DNavigationIsOwned({ buyerView: 'venue3d', hasSnapshotFeature: true, nativeContract: true, setBuyerView: true, navigationCapability: false, setNavigationMode: true })).toBe(false);
    expect(seatLayerVenue3DNavigationIsOwned({ buyerView: 'venue3d', hasSnapshotFeature: true, nativeContract: true, setBuyerView: true, navigationCapability: true, setNavigationMode: false })).toBe(false);
    const view = { title: 'View from A2', real: true, generated: false, dragHint: 'Drag' };
    expect(seatLayerPanoramaHasContent(view)).toBe(true);
    expect(seatLayerPanoramaHasContent({ real: false, generated: true })).toBe(false);
    expect(projectSeatLayerPanoramaWording({ title: '  ', caption: '\n Details ', badge: ' ', dragHint: ' \t ', real: false, generated: false }))
      .toEqual({ title: undefined, caption: 'Details', badge: undefined, dragHint: undefined, summary: 'Details' });
    expect(seatLayerPanoramaIsOwned({ hasContent: true, hasSnapshotFeature: true, nativeContract: true, nativeSeatViewCapability: true, seatViewEvent: true })).toBe(true);
    expect(seatLayerPanoramaIsOwned({ hasContent: true, hasSnapshotFeature: true, nativeContract: true, nativeSeatViewCapability: true, seatViewEvent: false })).toBe(false);
    expect(seatLayerPanoramaIsOwned({ hasContent: true, hasSnapshotFeature: false, nativeContract: true, nativeSeatViewCapability: true, seatViewEvent: true })).toBe(false);
  });

  it('uses exact buyer-view payloads and has no adjacent action beyond the selected boundaries', async () => {
    const state = snapshot();
    const venueOverview = snapshot();
    venueOverview.map.view3DTargetSeatId = undefined;
    venueOverview.map.view3DTargetSeat = undefined;
    venueOverview.map.view3DPreviousSeatId = null;
    venueOverview.map.view3DNextSeatId = null;
    venueOverview.map.view3DFocusedSectionId = null;
    venueOverview.map.focusedSectionId = undefined;
    venueOverview.map.rung = 'overview';
    const focusedSection = snapshot();
    focusedSection.map.view3DTargetSeatId = undefined;
    focusedSection.map.view3DTargetSeat = undefined;
    expect(seatLayerVenue3DNeighbours(state)).toMatchObject({ previousSeatId: 'seat-1', target: { id: 'seat-2' }, targetSeatId: 'seat-2', nextSeatId: 'seat-3' });
    expect(planSeatLayerVenue3DAction('back', state)).toEqual({ view: 'venue3d', options: { resetView: true } });
    expect(seatLayerVenue3DHasFocusedView(focusedSection)).toBe(true);
    expect(planSeatLayerVenue3DAction('back', focusedSection)).toEqual({ view: 'venue3d', options: { resetView: true } });
    expect(planSeatLayerVenue3DAction('back', venueOverview)).toEqual({ view: 'map' });
    expect(planSeatLayerVenue3DAction('reset', state)).toEqual({ view: 'venue3d', options: { resetView: true } });
    expect(planSeatLayerVenue3DAction('previous', state)).toEqual({ view: 'venue3d', options: { flyToSeatId: 'seat-1' } });
    expect(planSeatLayerVenue3DAction('next', state)).toEqual({ view: 'venue3d', options: { flyToSeatId: 'seat-3' } });
    const recentre = planSeatLayerVenue3DAction('recentre', state)!;
    const setBuyerView = vi.fn().mockResolvedValue(undefined);
    await dispatchSeatLayerVenue3DAction({ setBuyerView }, recentre);
    expect(setBuyerView).toHaveBeenCalledWith('venue3d', { flyToSeatId: 'seat-2', resetView: true });
    const setVenue3DNavigationMode = vi.fn().mockResolvedValue(undefined);
    await dispatchSeatLayerVenue3DNavigationMode({ setVenue3DNavigationMode }, 'pan');
    expect(setVenue3DNavigationMode).toHaveBeenCalledWith('pan');
    const openSeatView = vi.fn().mockResolvedValue(undefined);
    await dispatchSeatLayerVenue3DSeatView({ openSeatView }, 'seat-2');
    expect(openSeatView).toHaveBeenCalledWith('seat-2');
    const camera = { zoomIn: vi.fn(), zoomOut: vi.fn(), zoomToFit: vi.fn() };
    await dispatchSeatLayerVenue3DCameraAction(camera, 'fit');
    expect(camera.zoomToFit).toHaveBeenCalledOnce();
    const override = vi.fn().mockResolvedValue(undefined);
    await dispatchSeatLayerVenue3DBackOverride(override);
    expect(override).toHaveBeenCalledOnce();
    expect(planSeatLayerVenue3DAction('previous', snapshot('seat-1'))).toBeUndefined();
    expect(planSeatLayerVenue3DAction('next', snapshot('seat-3'))).toBeUndefined();
  });

  it('uses generated identity templates for the caption rather than raw row and seat fragments', () => {
    const translate = vi.fn((key: string, options?: { values?: Record<string, string> }) => {
      if (key === 'rowIdentity') return `ROW(${options?.values?.row})`;
      if (key === 'seatNumberIdentity') return `SEAT(${options?.values?.seat})`;
      return options?.values?.parts ?? key;
    });
    expect(seatLayerVenue3DCaption(snapshot().selection[1], undefined, translate, 'VIEW')).toBe('Stalls · ROW(A) · SEAT(2) · VIEW');
    expect(translate).toHaveBeenCalledWith('rowIdentity', { values: { row: 'A' } });
    expect(translate).toHaveBeenCalledWith('seatNumberIdentity', { values: { seat: '2' } });
  });

  it('reads the caption in the order of the buyer\'s language when the section is named in Latin letters', () => {
    const words = (locale: string) => (key: string, options?: { values?: Record<string, string> }) =>
      translateSeatLayerPickerString(key, { locale, ...options });
    const caption = (locale: string) => seatLayerVenue3DCaption(
      snapshot().selection[1], undefined, words(locale), words(locale)('viewFromYourSeat'),
    );
    expect(caption('en')).toBe('Stalls · Row A · Seat 2 · view from your seat');
    expect(caption('ar')).toMatch(/^\u200fStalls · الصف A · المقعد 2 · /);
    expect(caption('he')).toMatch(/^\u200fStalls · שורה A · מושב 2 · /);
    expect(caption('ku')).toMatch(/^Stalls · Rêza A · Cihê 2 · /);
  });

  it('never cuts the section, the row or the seat out of the caption: only the view’s words go', () => {
    const view = 'view from your seat';
    const fit = (section: string, width: number, scale: number) => seatLayerVenue3DCaptionInRoom(
      `${section} · Row T22 · Seat 2 · ${view}`, view, width, scale,
    );
    expect(fit('Stalls', 325, 1)).toBe('Stalls · Row T22 · Seat 2 · view from your seat');
    // At 320 and text 2 the name stands in two lines, and the view's words do not: none of them.
    expect(fit('Guest Tables', 262, 2)).toBe('Guest Tables · Row T22 · Seat 2');
    for (const section of ['North Stand Upper Tier Hospitality Boxes', 'Haupttribünenobergeschoss', '二階席中央特別指定席エリア北側']) {
      expect(fit(section, 262, 2)).toBe(`${section} · Row T22 · Seat 2`);
    }
    const arabic = '\u200fالمدرج الشمالي العلوي الكبير · الصف T22 · المقعد 2 · المنظر من مقعدك';
    expect(seatLayerVenue3DCaptionInRoom(arabic, 'المنظر من مقعدك', 262, 2))
      .toBe('\u200fالمدرج الشمالي العلوي الكبير · الصف T22 · المقعد 2');
  });

  it('quarantines retained immersive work across controller, scope, and runtime-session replacement', () => {
    const origin = { controller: {}, scopeSessionId: 7, runtimeSessionId: 'one' };
    expect(seatLayerImmersiveRequestIsCurrent(origin, { ...origin })).toBe(true);
    expect(seatLayerImmersiveRequestIsCurrent(origin, { ...origin, scopeSessionId: 8 })).toBe(false);
    expect(seatLayerImmersiveRequestIsCurrent(origin, { ...origin, runtimeSessionId: 'two' })).toBe(false);
    expect(seatLayerImmersiveRequestIsCurrent(origin, { ...origin, controller: {} })).toBe(false);
  });

  it('renders a dark, fixed-target venue overlay despite hostile local geometry styles', () => {
    const immersive = resolveSeatLayerPickerImmersiveTheme(theme);
    const mapChrome = resolveSeatLayerPickerMapChromeTheme(resolveSeatLayerPickerTheme({
      themeMode: 'light',
      theme: { colors: { accent: '#ffcc00' } },
    }), snapshot());
    expect(immersive.themeMode).toBe('dark');
    expect(immersive.colors.accent).toBe('#ffcc00');
    expect(mapChrome.colors.mapBackground).toBe(seatLayerPickerTokens.color.dark.mapBackground);
    expect(mapChrome.colors.accent).toBe('#ffcc00');
    const onNavigation = vi.fn();
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SeatLayerVenue3DChromeView, {
        backVisible: true, backLabel: 'Back', bottomInset: 12, caption: 'Stalls · A · 2 · view from your seat',
        disabled: false, navigationEnabled: true, navigationLabel: 'Drag to rotate venue',
        nextEnabled: true, nextLabel: 'Next', onBack: vi.fn(), onNavigation,
        onNext: vi.fn(), onPrevious: vi.fn(), onPrimary: vi.fn(), onRecentre: vi.fn(),
        onZoomIn: vi.fn(), onZoomOut: vi.fn(), primaryLabel: 'View from here', primaryVisible: true,
        previousEnabled: true, previousLabel: 'Previous', recentreEnabled: true,
        recentreLabel: 'Recentre', targeted: true, zoomInLabel: 'Zoom in', zoomOutLabel: 'Zoom out',
        style: { height: 1, position: 'relative', backgroundColor: '#123456' } as any,
        theme: immersive, topInset: 12,
      }));
    });
    const buttons = renderer!.root.findAllByType('Pressable' as any);
    expect(buttons).toHaveLength(6);
    for (const button of buttons) {
      expect(button.props.style({ pressed: false })).toMatchObject({ minHeight: 44, minWidth: 44 });
    }
    const rootStyle = renderer!.root.findByType('View' as any).props.style as readonly unknown[];
    expect(rootStyle).toContainEqual({ backgroundColor: '#123456' });
    expect(rootStyle).toContainEqual({ bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 });
    act(() => buttons[1]!.props.onPress());
    expect(onNavigation).toHaveBeenCalledOnce();
    act(() => renderer!.unmount());
  });

  it.each([
    [390, 2, ['Previous', 'View from here', 'Next', 'Recentre']],
    [320, 1, ['Previous', 'View from here', 'Next', 'Recentre']],
    [320, 2, ['View from here', 'Previous', 'Next', 'Recentre']],
  ])('keeps every control on a screen of %s at text size %s, and the caption whole', (width, scale, order) => {
    Object.assign(device, { scale, width });
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SeatLayerVenue3DChromeView, {
        backVisible: false, backLabel: 'Back', bottomInset: 12, caption: 'Stalls · A · 2', disabled: false,
        nextEnabled: true, nextLabel: 'Next', onBack: vi.fn(), onNext: vi.fn(), onPrevious: vi.fn(),
        onPrimary: vi.fn(), onRecentre: vi.fn(), onZoomIn: vi.fn(), onZoomOut: vi.fn(),
        previousEnabled: true, previousLabel: 'Previous', primaryLabel: 'View from here', primaryVisible: true,
        recentreEnabled: true, recentreLabel: 'Recentre', targeted: true, zoomInLabel: 'Zoom in',
        zoomOutLabel: 'Zoom out', theme: resolveSeatLayerPickerImmersiveTheme(theme), topInset: 12,
      }));
    });
    Object.assign(device, { scale: 1, width: 390 });
    expect(renderer!.root.findAllByType('Pressable' as any).map((node) => node.props.accessibilityLabel)).toEqual(order);
    const caption = renderer!.root.findAllByType('Text' as any).find((node) => node.children[0] === 'Stalls · A · 2');
    expect(caption?.props.accessibilityLabel).toBe('Stalls · A · 2');
    expect(caption?.props.numberOfLines).toBeUndefined();
    // The worded button grows as far as the map's own controls do.
    const worded = renderer!.root.findAllByType('Text' as any).find((node) => node.children[0] === 'View from here');
    expect(worded?.props.maxFontSizeMultiplier).toBe(seatLayerPickerTokens.type.scaleClamp.rail);
    act(() => renderer!.unmount());
  });

  it('stands its caption and buttons down while a card asks inside the venue, and keeps the way back', () => {
    const labels = (cardAsking: boolean) => {
      let renderer: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(React.createElement(SeatLayerVenue3DChromeView, {
          backVisible: true, backLabel: 'Back', bottomInset: 12, caption: 'Stalls · A · 2', cardAsking, disabled: false,
          nextEnabled: true, nextLabel: 'Next', onBack: vi.fn(), onNext: vi.fn(), onPrevious: vi.fn(),
          onPrimary: vi.fn(), onRecentre: vi.fn(), onZoomIn: vi.fn(), onZoomOut: vi.fn(),
          previousEnabled: true, previousLabel: 'Previous', primaryLabel: 'View from here', primaryVisible: true,
          recentreEnabled: true, recentreLabel: 'Recentre', targeted: true, zoomInLabel: 'Zoom in',
          zoomOutLabel: 'Zoom out', theme: resolveSeatLayerPickerImmersiveTheme(theme), topInset: 12,
        }));
      });
      const found = renderer!.root.findAll((node) => typeof node.type === 'string' && node.props.accessibilityLabel !== undefined)
        .map((node) => node.props.accessibilityLabel);
      act(() => renderer!.unmount());
      return found;
    };
    expect(labels(false)).toEqual(['Back', 'Stalls · A · 2', 'Previous', 'View from here', 'Next', 'Recentre']);
    expect(labels(true)).toEqual(['Back']);
  });

  it('uses camera controls without a duplicate back control at the 3D overview', () => {
    const immersive = resolveSeatLayerPickerImmersiveTheme(theme);
    const onFit = vi.fn();
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SeatLayerVenue3DChromeView, {
        backVisible: false, backLabel: 'Back', bottomInset: 12, disabled: false,
        navigationEnabled: false, nextEnabled: false, nextLabel: 'Next',
        onBack: vi.fn(), onNext: vi.fn(), onPrevious: vi.fn(), onPrimary: onFit,
        onRecentre: vi.fn(), onZoomIn: vi.fn(), onZoomOut: vi.fn(),
        previousEnabled: false, previousLabel: 'Previous', primaryLabel: 'Fit to screen',
        primaryVisible: true, recentreEnabled: false, recentreLabel: 'Recentre',
        targeted: false, theme: immersive, topInset: 12,
        zoomInLabel: 'Zoom in', zoomOutLabel: 'Zoom out',
      }));
    });
    const labels = renderer!.root.findAllByType('Text' as any).map((node) => node.children.join(''));
    expect(labels).not.toContain('Back');
    expect(labels).toContain('Fit to screen');
    expect(renderer!.root.findAllByType('Pressable' as any)).toHaveLength(3);
    act(() => renderer!.root.findByProps({ accessibilityLabel: 'Fit to screen' }).props.onPress());
    expect(onFit).toHaveBeenCalledOnce();
    // Where the map's own buttons stand over the scene, this row would be a second one.
    const shown = renderer!.root.findByType(SeatLayerVenue3DChromeView).props;
    act(() => renderer!.update(React.createElement(SeatLayerVenue3DChromeView, { ...shown, showSceneControls: false } as never)));
    expect(renderer!.root.findAllByType('Pressable' as any)).toHaveLength(0);
    act(() => renderer!.unmount());
  });

  it('keeps panorama wording pointer-transparent and media-free while honoring its dark theme and insets', () => {
    const immersive = resolveSeatLayerPickerImmersiveTheme(theme);
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SeatLayerSeatPanoramaChromeView, {
        bottomInset: 20, theme: immersive, topInset: 18,
        view: { badge: 'Preview', caption: 'About 18m from stage', dragHint: 'Drag to look around', generated: true, real: false, title: 'View from Stalls A2' },
      }));
    });
    expect(renderer!.root.findByType('View' as any).props.pointerEvents).toBe('none');
    expect(renderer!.root.findAllByType('Pressable' as any)).toHaveLength(0);
    expect(renderer!.root.findAllByType('Image' as any)).toHaveLength(0);
    expect(renderer!.root.findAllByType('Text' as any).map((node) => node.children.join(''))).not.toContain('Drag to look around');
    expect(renderer!.root.findAllByProps({ accessible: true })[0]?.props.accessibilityLabel).toBe('View from Stalls A2');
    const strip = renderer!.root.findAllByType('View' as any).find((node) =>
      Array.isArray(node.props.style) && node.props.style.some((style: unknown) =>
        typeof style === 'object' && style !== null && (style as { columnGap?: number }).columnGap === 10,
      ),
    );
    expect(strip?.props.style).toEqual(expect.arrayContaining([
      expect.objectContaining({ alignSelf: 'stretch', columnGap: 10, flexWrap: 'wrap' }),
    ]));
    expect(seatLayerImmersiveInsetPlan(true, 18, 20)).toEqual({ top: 62, bottom: 108 });
    expect(seatLayerImmersiveInsetPlan(false, 18, 20)).toBeUndefined();
    expect(seatLayerImmersiveDuration(true)).toBe(0);
    expect(seatLayerImmersiveDuration(false)).toBe(seatLayerPickerTokens.motion.duration.immersive);
    act(() => renderer!.unmount());
  });

  it.each([[0.8, 90], [1, 90], [2, 180]])('keeps the whole title and room for it beside the badge at text size %s', (scale, room) => {
    device.scale = scale;
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SeatLayerSeatPanoramaChromeView, {
        bottomInset: 0, theme: resolveSeatLayerPickerImmersiveTheme(theme), topInset: 0,
        view: { badge: 'Real view', generated: false, real: true, title: 'Guest Tables · T22 · Seat 1' },
      }));
    });
    device.scale = 1;
    const title = renderer!.root.findAllByType('Text' as any)[0]!;
    expect(title.props.numberOfLines).toBeUndefined();
    expect(title.parent!.props.style).toEqual(expect.arrayContaining([{ flexBasis: room }]));
    act(() => renderer!.unmount());
  });

  it('prints the runtime drag wording only through an explicit opt-in, never a native close control', () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SeatLayerSeatPanoramaChromeView, {
        bottomInset: 0, showDragHint: true, theme: resolveSeatLayerPickerImmersiveTheme(theme),
        topInset: 0,
        view: { dragHint: 'Drag to look around', generated: false, real: true, title: 'View from A2' },
      }));
    });
    expect(renderer!.root.findAllByType('Text' as any).map((node) => node.children.join(''))).toContain('Drag to look around');
    expect(renderer!.root.findAllByType('Pressable' as any)).toHaveLength(0);
    act(() => renderer!.unmount());
  });

  it('trims runtime wording and gives the passive panorama one accessible fallback summary', () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(SeatLayerSeatPanoramaChromeView, {
        bottomInset: 0, showDragHint: true, theme: resolveSeatLayerPickerImmersiveTheme(theme),
        topInset: 0,
        view: { badge: '  ', caption: '  About 18m  ', dragHint: '  ', generated: true, real: false, title: '  ' },
      }));
    });
    expect(renderer!.root.findAllByType('Text' as any).map((node) => node.children.join(''))).toEqual(['About 18m']);
    expect(renderer!.root.findAllByProps({ accessible: true })[0]?.props.accessibilityLabel).toBe('About 18m');
    act(() => renderer!.unmount());
  });
});
