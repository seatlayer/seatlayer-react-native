import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', () => ({
  AccessibilityInfo: { addEventListener: () => ({ remove: () => {} }), isReduceMotionEnabled: async () => false },
  Animated: {
    View: 'Animated.View',
    // A turn that has started stays where it is until the test ends it.
    Value: class {
      constructor(public now: number) {}
      setValue(value: number) { this.now = value; }
      interpolate() { return this; }
    },
    timing: (value: { now: number }, { toValue }: { toValue: number }) => ({ start: () => { turns.push(() => { value.now = toValue; }); }, stop: () => {} }),
  },
  Easing: { bezier: () => 'easing' }, PixelRatio: { get: () => 3 }, Pressable: 'Pressable',
  StyleSheet: { create: <T,>(value: T) => value, hairlineWidth: 1 }, View: 'View',
}));

import { SeatLayerSheetHandle } from '../src/picker/sheetHandle';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';

let turns: Array<() => void> = [];
let tree: ReactTestRenderer;
const theme = resolveSeatLayerPickerTheme({ mode: 'light' } as never) as never;
const handle = (expanded: boolean, hidden = false) => React.createElement(
  SeatLayerSheetHandle, { expanded, hidden, label: 'cart', onPress: () => {}, theme },
);
const angle = (): number => tree.root.findByProps({ testID: 'seatlayer-cart-handle-arrow' }).props.style.transform[0].rotate.now;

beforeEach(() => { turns = []; });
afterEach(() => act(() => tree.unmount()));

describe('the arrow of the cart', () => {
  it('turns with the list', () => {
    act(() => { tree = create(handle(false)); });
    expect(angle()).toBe(0);
    act(() => tree.update(handle(true)));
    expect(turns).toHaveLength(1);
    turns[0]!();
    expect(angle()).toBe(1);
  });

  it('stands as the list does after a seat card took the circle away', () => {
    act(() => { tree = create(handle(true)); });
    expect(angle()).toBe(1);
    act(() => tree.update(handle(false, true)));
    act(() => tree.update(handle(false)));
    expect(angle()).toBe(0);
    expect(turns).toHaveLength(0);
  });
});
