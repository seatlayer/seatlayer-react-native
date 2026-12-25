import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', () => ({
  AccessibilityInfo: {}, Animated: { View: 'Animated.View' }, Easing: {}, I18nManager: { isRTL: false },
  Image: 'Image', PixelRatio: { get: () => 1, roundToNearestPixel: (value: number) => value }, Platform: { OS: 'ios' },
  Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', View: 'View',
  StyleSheet: { create: <T,>(value: T) => value, flatten: (value: unknown) => value, hairlineWidth: 1, absoluteFill: {} },
  useWindowDimensions: () => ({ fontScale: 1, height: 844, width: 390 }),
}));

import { ConfirmPrimaryFill } from '../src/picker/confirmCardAnswers';

/** An animated value that answers what stands on the screen at this moment. */
class Moment {
  constructor(readonly at: number) {}
  interpolate({ inputRange, outputRange }: { inputRange: number[]; outputRange: (number | string)[] }): number | string {
    if (typeof outputRange[0] === 'string') return outputRange[0];
    const out = outputRange as number[];
    const end = Math.max(1, inputRange.findIndex((edge) => this.at <= edge));
    const share = (this.at - inputRange[end - 1]!) / (inputRange[end]! - inputRange[end - 1]!);
    return out[end - 1]! + share * (out[end]! - out[end - 1]!);
  }
}

const theme = { accent: '#EF4056', error: '#B3261E', onAccent: '#172033', surface: '#FFFFFF' };

/** Where the band's two edges stand in a button of this width, and how much of it is drawn. */
function band(width: number, at: number): { left: number; right: number; opacity: number } {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(React.createElement(ConfirmPrimaryFill, {
      destructive: false, invite: new Moment(at), sweep: new Moment(0), theme,
    } as never));
  });
  const root = renderer.root;
  const track = root.find((node) => (node.type as unknown) === 'View' && node.props.onLayout !== undefined);
  act(() => { track.props.onLayout({ nativeEvent: { layout: { width } } }); });
  const style = Object.assign({}, ...track.find((node) => (node.type as unknown) === 'Animated.View').props.style);
  const middle = width / 2 + style.transform[0].translateX;
  return { left: middle - style.width / 2, right: middle + style.width / 2, opacity: style.opacity };
}

describe('the band of light on the primary answer', () => {
  it.each([96, 134, 268, 420])('is not drawn at rest, before or after, in a button %i wide', (width) => {
    expect(band(width, 0).opacity).toBe(0);
    expect(band(width, 1).opacity).toBe(0);
  });

  it.each([96, 134, 268, 420])('comes in from one end and goes out at the other in a button %i wide', (width) => {
    expect(band(width, 0).right).toBeCloseTo(0);
    expect(band(width, 1).left).toBeCloseTo(width);
    const middle = band(width, 0.5);
    expect(middle.opacity).toBe(1);
    expect((middle.left + middle.right) / 2).toBeCloseTo(width / 2);
  });
});
