import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const platform = vi.hoisted(() => ({ OS: 'ios', constants: {} as Record<string, unknown> }));
vi.mock('react-native', () => ({
  AccessibilityInfo: { addEventListener: () => ({ remove: () => undefined }) },
  Platform: platform,
  StyleSheet: { create: <T,>(value: T) => value, hairlineWidth: 1, absoluteFill: { position: 'absolute' } },
  View: 'View',
}));

import {
  SpotlightGlass,
  seatLayerPickerDrawsRoundGradient,
  seatLayerPickerSpotlightBlur,
  seatLayerPickerSpotlightGradient,
  seatLayerPickerSpotlightLayers,
  seatLayerPickerSpotlightVeil,
  setSeatLayerPickerSpotlightBlur,
  type SeatLayerPickerSpotlightLayer,
} from '../src/picker/SpotlightGlass';
import { seatLayerPickerColorAlpha } from '../src/picker/colors';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer;
  act(() => { tree = create(element); });
  return tree!;
}

describe('§3.8.1 the veil', () => {
  it('is the confirmScrim token, and the flat one under reduced transparency', () => {
    expect(seatLayerPickerSpotlightVeil(false)).toBe(seatLayerPickerTokens.opacity.confirmScrim);
    expect(seatLayerPickerSpotlightVeil(true)).toBe(seatLayerPickerTokens.opacity.confirmScrimFlat);
    expect(seatLayerPickerTokens.opacity.confirmScrimFlat).toBeGreaterThan(seatLayerPickerTokens.opacity.confirmScrim);
  });

  it('draws nothing at all where there is no seat to spotlight', () => {
    expect(render(React.createElement(SpotlightGlass, { visible: false, screenPoint: { x: 10, y: 10 } })).toJSON()).toBeNull();
  });
});

describe('§3.8.2 the hole', () => {
  const veil = seatLayerPickerTokens.opacity.confirmScrim;
  const layers = seatLayerPickerSpotlightLayers({ x: 200, y: 300 }, veil);
  const measured = seatLayerPickerSpotlightLayers({ x: 200, y: 300 }, veil, { width: 390, height: 700 });
  const innerOf = (layer: SeatLayerPickerSpotlightLayer) => layer.ring!.radius - layer.ring!.border;
  /** How dark the rings make the map at `radius` from the seat. */
  const strengthAt = (rings: readonly SeatLayerPickerSpotlightLayer[], radius: number) => 1 - rings
    .filter((layer) => layer.ring !== undefined && innerOf(layer) <= radius && radius < layer.ring.radius)
    .reduce((through, layer) => through * (1 - layer.opacity), 1);

  it('is clear at 56 px and at full strength by 88 px', () => {
    expect(seatLayerPickerTokens.size.confirmScrimClearRadius).toBe(56);
    expect(seatLayerPickerTokens.size.confirmScrimFeatherRadius).toBe(88);
    expect(strengthAt(measured, 55.9)).toBe(0);
    expect(strengthAt(measured, 56)).toBeGreaterThan(0);
    expect(strengthAt(measured, 87.9)).toBeLessThan(veil);
    // The farthest corner of a 390×700 surface from (200, 300) is (0, 700).
    for (const radius of [88, 200, Math.hypot(200, 400)]) expect(strengthAt(measured, radius)).toBeCloseTo(veil, 10);
  });

  it('grows with the ramp in steps too small to be seen', () => {
    for (let radius = 56; radius < 88; radius += .5) {
      expect(Math.abs(strengthAt(measured, radius) - veil * (radius - 56) / 32)).toBeLessThan(veil / 20);
    }
    for (const layer of measured) expect(layer.opacity).toBeLessThan(.06);
  });

  it('is made of layers that reach past the farthest corner, so that no two edges meet', () => {
    expect(measured.filter((layer) => layer.rect !== undefined)).toHaveLength(0);
    expect(new Set(measured.map((layer) => layer.ring!.radius))).toEqual(new Set([Math.ceil(Math.hypot(200, 400)) + 1]));
    const inner = measured.map(innerOf);
    expect([inner[0], inner[inner.length - 1]]).toEqual([56, 88]);
    expect(new Set(inner).size).toBe(measured.length);
  });

  it('centres the feather on the seat’s own screen point', () => {
    for (const { ring } of [...layers, ...measured]) {
      if (ring === undefined) continue;
      expect([ring.left + ring.radius, ring.top + ring.radius]).toEqual([200, 300]);
    }
  });

  it('ends the rings with the feather until the surface has a size', () => {
    expect(new Set(layers.filter((layer) => layer.ring !== undefined).map((layer) => layer.ring!.radius))).toEqual(new Set([88]));
    for (const radius of [56, 70, 87.9]) expect(strengthAt(layers, radius)).toBeCloseTo(strengthAt(measured, radius), 10);
  });

  it('veils everything outside the feather at full strength before that', () => {
    const rects = layers.filter((layer) => layer.rect !== undefined);
    expect(rects.map((layer) => layer.key)).toEqual(['above', 'below', 'leading', 'trailing']);
    for (const rect of rects) expect(rect.opacity).toBe(veil);
    expect(rects[0]?.rect).toMatchObject({ height: 300 - 88 });
    expect(rects[1]?.rect).toMatchObject({ top: 300 + 88 });
  });

  it('falls back to one flat wash where the runtime reports no screen point', () => {
    const flat = seatLayerPickerSpotlightLayers(undefined, veil);
    expect(flat).toHaveLength(1);
    expect(flat[0]).toMatchObject({ key: 'flat', opacity: veil });
    expect(seatLayerPickerSpotlightLayers({ x: Number.NaN, y: 4 }, veil)[0]?.key).toBe('flat');
  });
});

describe('the hole as one gradient', () => {
  const at = (major: number, minor: number) => ({ OS: 'android', constants: { reactNativeVersion: { major, minor, patch: 0 } } });

  it('is drawn from React Native 0.82 on, and on the web', () => {
    expect([at(0, 81), at(0, 82), at(0, 86), at(1, 0)].map(seatLayerPickerDrawsRoundGradient)).toEqual([false, true, true, true]);
    expect(seatLayerPickerDrawsRoundGradient({ OS: 'web' })).toBe(true);
    expect(seatLayerPickerDrawsRoundGradient({ OS: 'ios' })).toBe(false);
  });

  it('is clear at 56 px, whole by 88 px and round the seat’s own point', () => {
    expect(seatLayerPickerSpotlightGradient({ x: 200.123, y: -4 }, .4))
      .toBe('radial-gradient(circle 88px at 200.12px -4px, rgba(0, 0, 0, 0) 56px, rgba(0, 0, 0, 0.4) 88px)');
    expect(seatLayerPickerSpotlightGradient(undefined, .4)).toBeUndefined();
    expect(seatLayerPickerSpotlightGradient({ x: Number.NaN, y: 4 }, .4)).toBeUndefined();
  });

  it('is one layer over the whole map, and the flat wash without a point', () => {
    platform.constants = at(0, 86).constants;
    try {
      const lit = render(React.createElement(SpotlightGlass, { visible: true, screenPoint: { x: 100, y: 100 } }));
      const [, ...drawn] = lit.root.findAllByType('View' as never);
      expect(drawn).toHaveLength(1);
      expect(drawn[0]?.props.pointerEvents).toBe('none');
      expect(Object.assign({}, ...drawn[0]!.props.style)).toMatchObject({
        position: 'absolute',
        experimental_backgroundImage: seatLayerPickerSpotlightGradient({ x: 100, y: 100 }, seatLayerPickerTokens.opacity.confirmScrimFlat),
      });
      const flat = render(React.createElement(SpotlightGlass, { visible: true }));
      expect(flat.root.findAllByType('View' as never)[1]?.props.style.backgroundColor)
        .toBe(seatLayerPickerColorAlpha('#000000', seatLayerPickerTokens.opacity.confirmScrimFlat));
    } finally {
      platform.constants = {};
    }
  });
});

describe('§3.8.1 the glass never takes a pointer event', () => {
  it('passes every press through to the map beneath it', () => {
    const tree = render(React.createElement(SpotlightGlass, { visible: true, screenPoint: { x: 100, y: 100 } }));
    const root = tree.root.findByProps({ testID: 'seatLayerSpotlightGlass' });
    expect(root.props.pointerEvents).toBe('none');
    expect(root.props.accessibilityElementsHidden).toBe(true);
    for (const child of tree.root.findAllByType('View' as never)) {
      expect(child.props.pointerEvents).toBe('none');
    }
  });
});

describe('the veil is the deeper one wherever nothing blurs behind it', () => {
  const outside = (tree: ReactTestRenderer) => tree.root.findAllByType('View' as never)
    .find((view) => view.props.style?.backgroundColor !== undefined)?.props.style.backgroundColor as string;
  const alpha = (veil: number) => seatLayerPickerColorAlpha('#000000', veil);

  it('draws confirmScrimFlat with no blur installed', () => {
    const plain = render(React.createElement(SpotlightGlass, { visible: true, screenPoint: { x: 10, y: 10 } }));
    expect(outside(plain)).toBe(alpha(seatLayerPickerTokens.opacity.confirmScrimFlat));
  });

  it('keeps confirmScrim over a blur the host installed, and the deeper veil under reduced transparency', () => {
    setSeatLayerPickerSpotlightBlur((props: { blurAmount: number }) => React.createElement('Blur', props));
    try {
      const blurred = render(React.createElement(SpotlightGlass, { visible: true, screenPoint: { x: 10, y: 10 } }));
      expect(outside(blurred)).toBe(alpha(seatLayerPickerTokens.opacity.confirmScrim));
      const reduced = render(React.createElement(SpotlightGlass, { visible: true, reducedTransparency: true, screenPoint: { x: 10, y: 10 } }));
      expect(outside(reduced)).toBe(alpha(seatLayerPickerTokens.opacity.confirmScrimFlat));
    } finally {
      setSeatLayerPickerSpotlightBlur(undefined);
    }
  });
});

describe('the blur is optional and never a hard dependency', () => {
  it('draws the plain veil with nothing installed, and the blur with one', () => {
    expect(seatLayerPickerSpotlightBlur()).toBeUndefined();
    const plain = render(React.createElement(SpotlightGlass, { visible: true, screenPoint: { x: 10, y: 10 } }));
    expect(plain.root.findAllByType('Blur' as never)).toHaveLength(0);
    const Blur = (props: { blurAmount: number }) => React.createElement('Blur', props);
    setSeatLayerPickerSpotlightBlur(Blur);
    try {
      const blurred = render(React.createElement(SpotlightGlass, { visible: true, screenPoint: { x: 10, y: 10 } }));
      const found = blurred.root.findAllByType('Blur' as never);
      expect(found).toHaveLength(1);
      expect(found[0]?.props.blurAmount).toBe(seatLayerPickerTokens.size.confirmScrimBlur);
      // Reduced transparency drops the blur and deepens the veil instead.
      const legible = render(React.createElement(SpotlightGlass, { visible: true, reducedTransparency: true, screenPoint: { x: 10, y: 10 } }));
      expect(legible.root.findAllByType('Blur' as never)).toHaveLength(0);
    } finally {
      setSeatLayerPickerSpotlightBlur(undefined);
    }
  });
});
