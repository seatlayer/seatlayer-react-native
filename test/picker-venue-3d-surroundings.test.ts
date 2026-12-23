import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', () => ({
  I18nManager: { isRTL: false }, Pressable: 'Pressable', StatusBar: 'StatusBar', Text: 'Text', View: 'View',
  StyleSheet: { create: <T,>(value: T) => value, flatten: (value: unknown) => value, hairlineWidth: 1 },
}));
let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({ useSeatLayerPickerScope: () => scope }));

import { SeatLayerPickerViewModeControl } from '../src/picker/SeatLayerPickerMapButtons';
import { SeatLayerPickerSystemStatusBar } from '../src/picker/systemStatusBar';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const layout = {
  minimumHitTarget: seatLayerPickerTokens.size.minimumHitTarget,
  viewModeButtonMinWidth: seatLayerPickerTokens.size.viewModeButtonMinWidth,
  viewModeLabelFontSize: seatLayerPickerTokens.size.viewModeLabelFontSize,
};

function inTheVenue(themeMode: 'light' | 'dark') {
  const snapshot = { capabilities: ['venue3d'], map: { buyerView: 'venue3d' } };
  scope = {
    controller: {
      getSnapshot: () => snapshot,
      mapController: {
        isReady: true, supportsPickerCapability: () => true, supportsPickerCommand: () => true,
      },
      setBuyerView: vi.fn(async () => undefined),
    },
    isBusy: false, reportError: vi.fn(), sessionId: 1, snapshot, styles: {},
    strings: { translate: (key: string) => key },
    resolvedTheme: {
      colors: { ...seatLayerPickerTokens.color[themeMode], accent: '#0066FF', onAccent: '#FFFFFF' },
      fontFamily: 'Brand', layout, radii: {}, roles: {}, themeMode,
    },
  };
}

let tree: ReactTestRenderer | undefined;
afterEach(async () => { await act(async () => { tree?.unmount(); }); tree = undefined; });
async function draw(element: React.ReactElement): Promise<ReactTestRenderer> {
  await act(async () => { tree = create(element); });
  return tree!;
}

describe('what stands around the 3D venue', () => {
  it.each([['light', 'dark-content'], ['dark', 'light-content']] as const)(
    'keeps the system bars of a %s picker', async (mode, ink) => {
      inTheVenue(mode);
      const bar = (await draw(React.createElement(SeatLayerPickerSystemStatusBar)))
        .root.findByType('StatusBar' as never);
      expect(bar.props.barStyle).toBe(ink);
      expect(bar.props.backgroundColor).toBe(seatLayerPickerTokens.color[mode].background);
    });

  it.each(['light', 'dark'] as const)('keeps the Map and 3D switch of a %s picker', async (mode) => {
    inTheVenue(mode);
    const drawn = await draw(React.createElement(SeatLayerPickerViewModeControl));
    const grounds = drawn.root.findAllByType('View' as never)
      .map((node) => Object.assign({}, ...[node.props.style].flat(4)).backgroundColor);
    expect(grounds).toContain(seatLayerPickerTokens.color[mode].chrome);
  });
});
