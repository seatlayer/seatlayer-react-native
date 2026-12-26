import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  View: 'View',
  StyleSheet: { create: <T>(value: T) => value },
}));
vi.mock('react-native-webview', () => ({ WebView: 'WebView' }));

import {
  SeatLayerPickerPrewarm,
  resetSeatLayerPickerPrewarm,
} from '../src/picker/SeatLayerPickerPrewarm';
import { seatLayerMobilePageUrl } from '../src/types';

let shown: TestRenderer.ReactTestRenderer | undefined;

function show(): TestRenderer.ReactTestRenderer {
  act(() => {
    shown = TestRenderer.create(React.createElement(SeatLayerPickerPrewarm));
  });
  return shown!;
}

const page = (): TestRenderer.ReactTestInstance | undefined =>
  shown!.root.findAll((node) => (node.type as unknown) === 'WebView')[0];

const tell = (event: string, value?: unknown): void => {
  act(() => {
    (page()!.props as Record<string, (value?: unknown) => void>)[event]!(value);
  });
};

const wait = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe('the picker prepared on the screen before it', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSeatLayerPickerPrewarm();
  });

  afterEach(() => {
    act(() => shown?.unmount());
    shown = undefined;
    vi.useRealTimers();
  });

  it('opens the map page where nobody sees, touches or hears it, and tells it nothing', () => {
    const tree = show().toJSON() as TestRenderer.ReactTestRendererJSON;
    expect(tree.props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
      pointerEvents: 'none',
      style: { height: 1, opacity: 0, position: 'absolute', width: 1 },
    });
    expect(page()!.props).toMatchObject({ source: { uri: seatLayerMobilePageUrl } });
    expect(page()!.props).not.toHaveProperty('onMessage');
    expect(page()!.props).not.toHaveProperty('injectedJavaScript');
    const allows = page()!.props.onShouldStartLoadWithRequest as (request: { url: string }) => boolean;
    expect(allows({ url: seatLayerMobilePageUrl })).toBe(true);
    expect(allows({ url: 'https://example.com/' })).toBe(false);
  });

  it('lets the web view go once the page has run, and does nothing for the next hour', () => {
    show();
    tell('onLoad');
    wait(1_900);
    expect(page()).toBeDefined();
    wait(200);
    expect(page()).toBeUndefined();

    act(() => shown!.unmount());
    show();
    expect(page()).toBeUndefined();

    act(() => shown!.unmount());
    vi.advanceTimersByTime(60 * 60_000);
    show();
    expect(page()).toBeDefined();
  });

  it.each(['onError', 'onHttpError', 'onContentProcessDidTerminate', 'onRenderProcessGone'])(
    'goes on %s, and the next screen tries again',
    (event) => {
      show();
      if (event === 'onHttpError') tell('onLoad');
      tell(event);
      expect(page()).toBeUndefined();
      act(() => shown!.unmount());
      show();
      expect(page()).toBeDefined();
    },
  );

  it('does not wait for a page that never comes', () => {
    show();
    wait(30_000);
    expect(page()).toBeUndefined();
  });
});
