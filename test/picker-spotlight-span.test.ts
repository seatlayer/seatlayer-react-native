import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const motion = vi.hoisted(() => ({
  reduced: false,
  /** Every movement that was started, and how to bring it to a part of its way. */
  runs: [] as { config: Record<string, unknown>; stopped: boolean; to: (part: number) => void }[],
}));
vi.mock('react-native', () => {
  class Value {
    readonly heard = new Map<string, (event: { value: number }) => void>();
    addListener(listener: (event: { value: number }) => void): string { this.heard.set('1', listener); return '1'; }
    removeListener(id: string): void { this.heard.delete(id); }
  }
  return {
    AccessibilityInfo: { addEventListener: () => ({ remove: () => undefined }) },
    Animated: { Value, timing: (value: Value, config: Record<string, unknown>) => {
      const run = { config, stopped: false, to: (part: number) => value.heard.forEach((listener) => listener({ value: part })) };
      return { start: () => { motion.runs.push(run); }, stop: () => { run.stopped = true; } };
    } },
    Easing: { bezier: () => (value: number) => value },
    Platform: { OS: 'ios' },
    StyleSheet: { absoluteFill: { position: 'absolute' } },
    View: 'View',
  };
});
vi.mock('../src/picker/reducedMotion', () => ({ useSeatLayerPickerReducedMotion: () => motion.reduced }));

import {
  SpotlightGlass, seatLayerPickerSpotlightGradient, seatLayerPickerSpotlightLayers, type SpotlightGlassProps,
} from '../src/picker/SpotlightGlass';
import { seatLayerPickerSpotlightSpan } from '../src/picker/spotlightSpan';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const none = { dx: 0, dy: 0, spread: 0 };

describe('the span of the light', () => {
  it('is that of one seat for one seat, and where a point is missing', () => {
    const seat = { x: 40, y: 60 };
    expect(seatLayerPickerSpotlightSpan(seat, [seat])).toEqual(none);
    expect(seatLayerPickerSpotlightSpan(seat, [])).toEqual(none);
    expect(seatLayerPickerSpotlightSpan(seat, [seat, undefined])).toEqual(none);
    expect(seatLayerPickerSpotlightSpan(seat, [seat, { x: Number.NaN, y: 60 }])).toEqual(none);
    expect(seatLayerPickerSpotlightSpan(undefined, [undefined, { x: 90, y: 60 }])).toEqual(none);
  });

  it('goes from the pressed seat to the middle of the box around all of them', () => {
    const row = [100, 120, 140, 80].map((x) => ({ x, y: 50 }));
    expect(seatLayerPickerSpotlightSpan(row[0], row)).toEqual({ dx: 10, dy: 0, spread: 30 });
    // The pressed seat at the end of the row: the light goes to the other side.
    expect(seatLayerPickerSpotlightSpan(row[2], row)).toEqual({ dx: -30, dy: 0, spread: 30 });
  });

  it('reaches the seat farthest from there, also where the row is a curve', () => {
    const curve = [{ x: 0, y: 0 }, { x: 30, y: 12 }, { x: 60, y: 0 }];
    const { dx, dy, spread } = seatLayerPickerSpotlightSpan(curve[0], curve);
    expect([dx, dy]).toEqual([30, 6]);
    expect(spread).toBeCloseTo(Math.hypot(30, 6), 10);
  });
});

describe('the layers of a wider light', () => {
  it('are clear and at full strength farther out, over a feather as wide as before', () => {
    const inner = seatLayerPickerSpotlightLayers({ x: 100, y: 100 }, .4, { width: 390, height: 500 }, 30)
      .map(({ ring }) => ring!.radius - ring!.border);
    expect([inner[0], inner[inner.length - 1]]).toEqual([56 + 30, 88 + 30]);
  });

  it('is the same where the light is one gradient', () => {
    expect(seatLayerPickerSpotlightGradient({ x: 100, y: 100 }, .4, 30))
      .toBe('radial-gradient(circle 118px at 100px 100px, rgba(0, 0, 0, 0) 86px, rgba(0, 0, 0, 0.4) 118px)');
  });
});

/** The middle of the hole and its clear radius, as drawn. */
function hole(tree: ReactTestRenderer): { x: number; y: number; clear: number } {
  const rings = tree.root.findAll((node) => String(node.type) === 'View' && node.props.style?.borderWidth !== undefined)
    .map((node) => node.props.style as { borderWidth: number; left: number; top: number; width: number });
  const { borderWidth, left, top, width } = rings.reduce((a, b) => (a.borderWidth >= b.borderWidth ? a : b));
  return { x: left + width / 2, y: top + width / 2, clear: width / 2 - borderWidth };
}

describe('the light over several seats', () => {
  beforeEach(() => { motion.reduced = false; motion.runs.length = 0; });
  let tree: ReactTestRenderer;
  const show = (props: Partial<SpotlightGlassProps>) => act(() => {
    const glass = React.createElement(SpotlightGlass, { visible: true, seatId: 's3', screenPoint: { x: 100, y: 200 }, ...props });
    if (props.span === undefined) tree = create(glass);
    else tree.update(glass);
  });
  const span = { dx: 20, dy: -4, spread: 24 };

  it('moves from the pressed seat to all of them, and back', () => {
    show({});
    expect([hole(tree), motion.runs]).toEqual([{ x: 100, y: 200, clear: 56 }, []]);
    show({ span });
    expect(hole(tree)).toEqual({ x: 100, y: 200, clear: 56 });
    expect(motion.runs[0]!.config).toMatchObject({ duration: seatLayerPickerTokens.motion.duration.bump, toValue: 1 });
    act(() => motion.runs[0]!.to(.5));
    expect(hole(tree)).toEqual({ x: 110, y: 198, clear: 68 });
    // Another number on the way: from where the light is now.
    show({ span: none });
    expect(motion.runs.map((run) => run.stopped)).toEqual([true, false]);
    act(() => motion.runs[0]!.to(1));
    expect(hole(tree)).toEqual({ x: 110, y: 198, clear: 68 });
    act(() => motion.runs[1]!.to(1));
    expect(hole(tree)).toEqual({ x: 100, y: 200, clear: 56 });
  });

  it('follows the pressed seat while the map pans, with the same span', () => {
    show({});
    show({ span });
    act(() => motion.runs[0]!.to(1));
    show({ span: { ...span }, anchorDy: -50 });
    expect(hole(tree)).toEqual({ x: 120, y: 146, clear: 80 });
    expect(motion.runs).toHaveLength(1);
  });

  it('is there at once under reduced motion, and for the card of another seat', () => {
    motion.reduced = true;
    show({});
    show({ span });
    expect(hole(tree)).toEqual({ x: 120, y: 196, clear: 80 });
    motion.reduced = false;
    show({ seatId: 's9', screenPoint: { x: 300, y: 200 }, span: none });
    expect([hole(tree), motion.runs]).toEqual([{ x: 300, y: 200, clear: 56 }, []]);
  });
});
