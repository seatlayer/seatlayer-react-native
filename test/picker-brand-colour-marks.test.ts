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

import { seatLayerPickerContrastRatio } from '../src/picker/confirmCardIdentity';
import { seatLayerPickerConfirmCardTheme } from '../src/picker/confirmCardTheme';
import { seatLayerPickerMapPlate, seatLayerPickerMapPlateMark } from '../src/picker/mapPlate';
import { SeatLayerPickerTierRow } from '../src/picker/tierRow';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const flat = (style: unknown): Record<string, any> => Object.assign({}, ...[style].flat(9).filter(Boolean));
const brands = [['light', '#FFE86B'], ['dark', '#0B1A4A'], ['light', '#5B4B8A']] as const;

describe('what a brand colour marks', () => {
  it.each(brands)('marks the chosen ticket type on a %s card in %s', async (themeMode, accent) => {
    const theme = resolveSeatLayerPickerTheme({ themeMode, theme: { colors: { accent } } });
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(React.createElement(SeatLayerPickerTierRow, {
        disabled: false, name: 'Adult', onPress: () => undefined, price: '$40', selected: true, theme,
      }));
    });
    const row = tree.root.findByType('Pressable' as never);
    const paint = flat(row.findAllByType('View' as never)[0]!.props.style);
    const mark = row.findAllByType('View' as never).map((node) => flat(node.props.style)).find((style) => style.width === seatLayerPickerTokens.size.confirmTierMark)!;
    expect(paint.borderColor).not.toBe(paint.backgroundColor);
    expect(seatLayerPickerContrastRatio(paint.borderColor, paint.backgroundColor)).toBeGreaterThanOrEqual(3);
    // The ring round the row and the mark in it are one colour, and the mark is filled.
    expect(mark.borderColor).toBe(paint.borderColor);
    expect(mark.borderWidth).toBeGreaterThan(2);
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

  it('writes the words of the card in the brand colour only where they are readable on their box', () => {
    for (const [themeMode, accent] of brands) {
      const theme = resolveSeatLayerPickerTheme({ themeMode, theme: { colors: { accent } } });
      const { accentOnQuiet, quiet } = seatLayerPickerConfirmCardTheme({ resolvedTheme: theme });
      expect(seatLayerPickerContrastRatio(accentOnQuiet, quiet), accent).toBeGreaterThanOrEqual(4.5);
    }
  });
});
