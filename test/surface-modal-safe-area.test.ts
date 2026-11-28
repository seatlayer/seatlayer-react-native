import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const { platform, statusBar, device } = vi.hoisted(() => ({
  platform: { OS: 'android' as 'android' | 'ios' },
  statusBar: { currentHeight: 24 as number | undefined },
  device: { screen: { width: 412, height: 915 } },
}));
vi.mock('react-native', () => ({
  Dimensions: { get: () => device.screen },
  Modal: 'Modal',
  Platform: platform,
  Pressable: 'Pressable',
  SafeAreaView: 'SafeAreaView',
  StatusBar: statusBar,
  View: 'View',
  useWindowDimensions: () => device.screen,
}));

import {
  installSeatLayerSafeAreaContext,
  seatLayerModalReachesUnderStatusBar,
} from '../src/surface/modalSafeArea';
import { SeatLayerSurfaceModal } from '../src/surface/SurfaceModal';

afterEach(() => {
  installSeatLayerSafeAreaContext(undefined);
  platform.OS = 'android';
  statusBar.currentHeight = 24;
  device.screen = { width: 412, height: 915 };
});

async function render(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer!: ReactTestRenderer;
  await act(async () => { renderer = create(element); });
  return renderer;
}

function modal(usesHostInsets = false): React.ReactElement {
  return React.createElement(SeatLayerSurfaceModal, {
    visible: true,
    surfaceColor: '#fafafa',
    cardRadius: 18,
    closeLabel: 'Close',
    usesHostInsets,
    onRequestClose: () => undefined,
  }, React.createElement('page'));
}

/** The view that holds the page, and what it pads by. */
function frame(renderer: ReactTestRenderer) {
  const page = renderer.root.findByType('page' as never);
  return page.parent!;
}

function flat(style: unknown): Record<string, unknown> {
  return (Array.isArray(style) ? style.flat(3) : [style])
    .reduce<Record<string, unknown>>((all, part) => (part ? { ...all, ...(part as object) } : all), {});
}

function layout(renderer: ReactTestRenderer, height: number): Promise<void> {
  return act(async () => {
    frame(renderer).props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: device.screen.width, height } } });
  });
}

const library = {
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('safe-area-provider', undefined, children),
  useSafeAreaInsets: () => ({ top: 47, right: 0, bottom: 34, left: 8 }),
};

describe('the safe area a SeatLayer modal adds by itself', () => {
  it('pads every edge by what the app\'s safe-area library measures, from a provider inside the modal', async () => {
    installSeatLayerSafeAreaContext(library);
    const renderer = await render(modal());
    const provider = renderer.root.findByType('safe-area-provider' as never);
    expect(renderer.root.findByType('Modal' as never).findByType('safe-area-provider' as never)).toBe(provider);
    expect(flat(frame(renderer).props.style)).toMatchObject({
      flex: 1,
      backgroundColor: '#fafafa',
      paddingTop: 47,
      paddingRight: 0,
      paddingBottom: 34,
      paddingLeft: 8,
    });
    expect(renderer.root.findAllByType('SafeAreaView' as never)).toHaveLength(0);
  });

  it('adds nothing when the app hands the page its own insets, library or not', async () => {
    installSeatLayerSafeAreaContext(library);
    const renderer = await render(modal(true));
    expect(renderer.root.findAllByType('safe-area-provider' as never)).toHaveLength(0);
    expect(renderer.root.findAllByType('SafeAreaView' as never)).toHaveLength(0);
    expect(flat(frame(renderer).props.style)).not.toHaveProperty('paddingTop');
    expect(renderer.root.findByType('Modal' as never).props.statusBarTranslucent).toBe(true);
  });

  it('without the library on Android, pads the top by the status bar only when the window reaches under it', async () => {
    const renderer = await render(modal());
    expect(flat(frame(renderer).props.style)).not.toHaveProperty('paddingTop');

    await layout(renderer, 915); // edge to edge: the whole screen
    expect(flat(frame(renderer).props.style)).toMatchObject({ paddingTop: 24, backgroundColor: '#fafafa' });

    await layout(renderer, 915 - 24); // the window stops below the status bar
    expect(flat(frame(renderer).props.style)).not.toHaveProperty('paddingTop');
    expect(renderer.root.findAllByType('SafeAreaView' as never)).toHaveLength(0);
  });

  it('held sideways, compares with the screen as it is held', async () => {
    device.screen = { width: 915, height: 412 };
    const renderer = await render(modal());
    await layout(renderer, 412);
    expect(flat(frame(renderer).props.style)).toMatchObject({ paddingTop: 24 });
  });

  it('keeps React Native\'s own SafeAreaView on iOS without the library', async () => {
    platform.OS = 'ios';
    const renderer = await render(modal());
    expect(renderer.root.findByType('SafeAreaView' as never).props.style)
      .toEqual([{ flex: 1 }, { backgroundColor: '#fafafa' }]);
  });

  it('keeps the frame a modal opened with, so a later install does not remount the page', async () => {
    const renderer = await render(modal());
    const page = renderer.root.findByType('page' as never);
    installSeatLayerSafeAreaContext(library);
    await act(async () => { renderer.update(modal()); });
    expect(renderer.root.findAllByType('safe-area-provider' as never)).toHaveLength(0);
    expect(renderer.root.findByType('page' as never)).toBe(page);
  });
});

describe('seatLayerModalReachesUnderStatusBar', () => {
  it('needs a status bar and a window taller than the screen below it', () => {
    expect(seatLayerModalReachesUnderStatusBar(915, 915, 24)).toBe(true);
    expect(seatLayerModalReachesUnderStatusBar(891, 915, 24)).toBe(false);
    expect(seatLayerModalReachesUnderStatusBar(891.5, 915, 24)).toBe(false);
    expect(seatLayerModalReachesUnderStatusBar(915, 915, 0)).toBe(false);
  });
});
