import React from 'react';
import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', () => ({
  AccessibilityInfo: { addEventListener: () => ({ remove() {} }), isReduceMotionEnabled: () => Promise.resolve(false) },
  Animated: {
    Value: class { constructor(readonly value: number) {} },
    View: 'AnimatedView',
    timing: () => ({ start: () => undefined, stop: () => undefined }),
  },
  Easing: { bezier: () => 'ease' },
  I18nManager: { isRTL: false }, Pressable: 'Pressable', Text: 'Text', View: 'View',
  StyleSheet: { create: <T,>(value: T) => value, flatten: (value: unknown) => value },
  useWindowDimensions: () => ({ fontScale: 1, height: 844, scale: 2, width: 390 }),
}));
let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => scope }));

import { SeatLayerVenue3DChrome } from '../src/picker/SeatLayerVenue3DChrome';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';

const places = { floors: [{ id: 'ground', name: 'Ground' }, { id: 'upper', name: 'Upper' }], areas: [] };

/** The buttons in the row at the foot of the scene, and the room it asks of the map. */
async function row(showSceneControls: boolean | undefined, map: object) {
  const plans: unknown[] = [];
  const snapshot = {
    capabilities: ['venue3d'], sections: [], selection: [], sessionId: 'runtime',
    map: { buyerView: 'venue3d', view3DNavigationMode: 'orbit', ...map },
  };
  scope = {
    bridgeConfig: {}, isBusy: false, reportError: vi.fn(), sessionId: 1, snapshot, styles: {},
    claimViewportInsetBand: () => ({ remove: () => undefined, set: (plan: unknown) => { plans.push(plan); } }),
    controller: {
      getSnapshot: () => snapshot,
      mapController: { isReady: true, supportsPickerCapability: () => true, supportsPickerCommand: () => true },
    },
    strings: { translate: (key: string) => key },
    resolvedTheme: resolveSeatLayerPickerTheme({ mode: 'light' } as never),
  };
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(React.createElement(SeatLayerVenue3DChrome, { bottomInset: 12, reserveInset: true, showSceneControls, topInset: 12 }));
  });
  const labels = tree.root.findAllByType('Pressable' as never).map((node) => node.props.accessibilityLabel as string);
  await act(async () => { tree.unmount(); });
  return { labels, plan: plans[0] };
}

describe('the row of zoom buttons in the 3D view', () => {
  it('leaves for the map’s own buttons only where those stand over the scene', async () => {
    const own = await row(undefined, { view3DPlaces: places });
    expect(own.labels).toEqual(expect.arrayContaining(['zoomIn', 'zoomOut']));
    const left = await row(false, { view3DPlaces: places });
    expect(left.labels).not.toContain('zoomIn');
    expect(left.plan).toMatchObject({ bottom: 0 });
    // An older page names no places: its scene has no other zoom buttons.
    const older = await row(false, {});
    expect(older.labels).toEqual(own.labels);
    expect(older.plan).toEqual(own.plan);
  });
});
