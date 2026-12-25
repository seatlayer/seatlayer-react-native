import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());

import { ConfidenceTeaser, seatLayerPickerConfidenceDetail } from '../src/picker/confidenceTeaser';
import { seatLayerPickerContrastRatio } from '../src/picker/confirmCardIdentity';
import type { SeatLayerPickerSeatConfidence } from '../src/picker/models';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const theme = {
  accent: '#5B4B8A', surface: '#F6F7FB', divider: '#17203329', text: '#172033', mutedText: '#667085', fontFamily: 'Brand',
};

const confidence = (overrides: Partial<SeatLayerPickerSeatConfidence> = {}): SeatLayerPickerSeatConfidence => ({
  headline: 'Real photo from this seat',
  model: 'Exact seat', reality: 'Photographed on 12 May', coverage: 'Exact seat', provenance: 'Organizer',
  freshness: 'Assessed 2026-08-01', limitations: [], ...overrides,
});

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer;
  act(() => { tree = create(element); });
  return tree!;
}

const teaser = (props: Partial<Parameters<typeof ConfidenceTeaser>[0]> = {}) =>
  render(React.createElement(ConfidenceTeaser, {
    confidence: confidence(), theme, passportLabel: 'Passport', ...props,
  }));

const flat = (node: ReactTestInstance) => Object.assign({}, ...[node.props.style].flat(9).filter(Boolean)) as Record<string, any>;
const words = (tree: ReactTestRenderer) => tree.root.findAllByType('Text' as never);
const box = (tree: ReactTestRenderer) =>
  tree.root.findAll((node) => typeof node.type === 'string' && node.props.testID === 'seatLayerConfidenceTeaser')[0]!;

describe('the passport on the seat card', () => {
  it('prints the headline over the detail', () => {
    expect(words(teaser()).map((node) => node.props.children)).toEqual(['Real photo from this seat', 'Photographed on 12 May']);
  });

  it('prefers what was modelled over what is real for the second line', () => {
    expect(seatLayerPickerConfidenceDetail(confidence({ modeledTarget: 'Modelled from row N' })))
      .toBe('Modelled from row N');
    expect(seatLayerPickerConfidenceDetail(confidence({ modeledTarget: '   ' })))
      .toBe('Photographed on 12 May');
  });

  it('cuts none of its two lines, and grows with the text size', () => {
    for (const node of words(teaser())) {
      expect(node.props.numberOfLines).toBeUndefined();
      expect(node.props.maxFontSizeMultiplier).toBe(seatLayerPickerTokens.type.scaleClamp.card);
    }
  });

  it('prints every word in an ink that clears 4.5:1 on its box, in a dark theme too', () => {
    const dark = { accent: '#9B8AFB', surface: '#1A2234', divider: '#A5AEC23D', text: '#EEF1F8', mutedText: '#A5AEC2' };
    for (const colors of [theme, dark]) {
      const tree = teaser({ onOpen: () => undefined, theme: colors });
      const ground = flat(box(tree)).backgroundColor;
      expect(ground).not.toBe(colors.surface);
      for (const node of words(tree)) expect(seatLayerPickerContrastRatio(flat(node).color, ground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('it is a button only where the app can open it', () => {
  it('is plain text, read whole, where nothing can be opened', () => {
    const tree = teaser();
    expect(tree.root.findAllByType('Pressable' as never)).toHaveLength(0);
    expect(box(tree).props).toMatchObject({ accessibilityLabel: 'Real photo from this seat. Photographed on 12 May', accessible: true });
  });

  it('becomes a button that names what it opens, a whole target high', () => {
    const opened: number[] = [];
    const tree = teaser({ onOpen: () => opened.push(1) });
    expect(words(tree).map((node) => node.props.children)).toContain('Passport');
    const button = box(tree);
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessibilityLabel).toBe('Real photo from this seat. Photographed on 12 May. Passport');
    expect(flat(button).minHeight).toBeGreaterThanOrEqual(seatLayerPickerTokens.size.minimumHitTarget);
    act(() => { button.props.onPress(); });
    expect(opened).toEqual([1]);
  });

  it('draws nothing at all where the runtime resolved no headline', () => {
    expect(teaser({ confidence: confidence({ headline: '  ' }) }).toJSON()).toBeNull();
  });
});
