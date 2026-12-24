import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('react-native', () => ({
  Animated: { View: 'Animated.View' }, I18nManager: { isRTL: false }, Pressable: 'Pressable', Text: 'Text', View: 'View',
  AccessibilityInfo: { addEventListener: () => ({ remove: () => undefined }) }, Platform: { OS: 'ios' },
  StyleSheet: {
    absoluteFill: {}, create: <T,>(value: T) => value, hairlineWidth: 1,
    flatten: (value: unknown) => Object.assign({}, ...[value].flat(9).filter(Boolean)),
  },
}));

import { seatLayerPickerDestructiveInk } from '../src/picker/confirmCardAnswers';
import { seatLayerPickerContrastRatio } from '../src/picker/confirmCardIdentity';
import { seatLayerPickerMapPlate, seatLayerPickerMapPlateMark } from '../src/picker/mapPlate';
import { SeatLayerPickerTierRow } from '../src/picker/tierRow';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const flat = (style: unknown): Record<string, any> => Object.assign({}, ...[style].flat(9).filter(Boolean));
const { light, dark } = seatLayerPickerTokens.color;
const brands = [['light', '#FFE86B'], ['dark', '#0B1A4A'], ['light', '#5B4B8A']] as const;

describe('what a brand colour marks', () => {
  it.each(brands)('marks the chosen ticket type on a %s card in %s', async (themeMode, accent) => {
    const theme = resolveSeatLayerPickerTheme({ themeMode, theme: { colors: { accent } } });
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(React.createElement(SeatLayerPickerTierRow, {
        compact: true, disabled: false, name: 'Adult', onPress: () => undefined, price: '$40', selected: true, theme,
      }));
    });
    const row = tree.root.findByType('Pressable' as never);
    const paint = flat(row.findAllByType('View' as never)[0]!.props.style);
    const rail = row.findAllByType('View' as never).map((node) => flat(node.props.style)).find((style) => style.width === 3)!;
    expect(seatLayerPickerContrastRatio(paint.borderColor, paint.backgroundColor)).toBeGreaterThanOrEqual(3);
    expect(rail.backgroundColor).toBe(paint.borderColor);
    // Said once: a value beside the same label is read out again.
    expect(row.props.accessibilityLabel).toBe('Adult · $40');
    expect(row.props.accessibilityValue).toBeUndefined();
  });

  it.each(brands)('marks a map button that is on over a %s map in %s', (themeMode, accent) => {
    const theme = resolveSeatLayerPickerTheme({ themeMode, theme: { colors: { accent } } });
    const ground = String(seatLayerPickerMapPlate(theme, false, { active: true }).backgroundColor);
    expect(seatLayerPickerContrastRatio(seatLayerPickerMapPlateMark(theme), ground)).toBeGreaterThanOrEqual(3);
  });

  it('keeps a brand colour that is already in sight as it is', () => {
    const theme = resolveSeatLayerPickerTheme({ themeMode: 'light', theme: { colors: { accent: '#5B4B8A' } } });
    expect(seatLayerPickerMapPlateMark(theme)).toBe(theme.colors.accent);
  });

  it('writes on the remove button in white where white is readable, else in the darker ink', () => {
    expect(seatLayerPickerDestructiveInk({ error: light.error, surface: light.surface, text: light.text })).toBe('#FFFFFF');
    const ink = seatLayerPickerDestructiveInk({ error: dark.error, surface: dark.surface, text: dark.text });
    expect(ink).toBe(dark.surface);
    expect(seatLayerPickerContrastRatio(ink, dark.error)).toBeGreaterThanOrEqual(4.5);
  });
});
