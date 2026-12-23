import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('react-native', () => ({
  I18nManager: { isRTL: false }, View: 'View', StyleSheet: { create: <T,>(value: T) => value, absoluteFill: { position: 'absolute' } },
}));

import { SeatLayerPickerBesideSeat, seatLayerPickerBesideSeat, useSeatLayerPickerBesideSeat } from '../src/picker/besideSeat';
import { SeatLayerPickerFocusPoints } from '../src/picker/focusPoint';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const { confirmCardTopInset: edge, confirmCardWideMaxWidth: widest, confirmCardWideSeatGap: gap } = seatLayerPickerTokens.size;
const map = { width: 820, height: 700 };
const card = { width: 372, height: 112 };

describe('where the tablet’s seat card stands', () => {
  it('stands over its seat, in the middle of it, and never on it', () => {
    expect(seatLayerPickerBesideSeat({ at: { x: 400, y: 400 }, card, map })).toEqual({ left: 400 - 186, top: 400 - gap - 112 });
  });

  it('stands under a seat with no room above it', () => {
    expect(seatLayerPickerBesideSeat({ at: { x: 400, y: 170 }, card, map })).toEqual({ left: 214, top: 170 + gap });
  });

  it('keeps to the map at its sides', () => {
    expect(seatLayerPickerBesideSeat({ at: { x: 30, y: 400 }, card, map }).left).toBe(edge);
    expect(seatLayerPickerBesideSeat({ at: { x: 800, y: 400 }, card, map }).left).toBe(820 - edge - 372);
  });

  it('stands in the middle where the map has room neither above nor below', () => {
    expect(seatLayerPickerBesideSeat({ at: { x: 400, y: 150 }, card: { width: 372, height: 240 }, map: { width: 820, height: 300 } }))
      .toEqual({ left: 224, top: 30 });
  });

  it('follows the seat as the page reports it, and says where it is before it is drawn', async () => {
    const points = new SeatLayerPickerFocusPoints({ supportsPickerCapability: () => true });
    let told: boolean | undefined;
    const Card = () => { told = useSeatLayerPickerBesideSeat(); return null; };
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(React.createElement(SeatLayerPickerBesideSeat, {
        at: { x: 400, y: 400 }, children: React.createElement(Card), focusPoints: points, seatId: 'seat-a',
      }));
    });
    const outer = () => tree.root.findByProps({ testID: 'seatLayerBesideSeat' });
    const inner = () => tree.root.findByProps({ testID: 'seatLayerBesideSeatCard' });
    const place = () => Object.assign({}, ...[inner().props.style].flat(3));
    expect(told).toBe(true);
    // Nothing is shown in a wrong place before both sizes are known.
    expect(place().opacity).toBe(0);
    await act(async () => { outer().props.onLayout({ nativeEvent: { layout: map } }); });
    await act(async () => { inner().props.onLayout({ nativeEvent: { layout: card } }); });
    expect(place()).toMatchObject({ left: 214, opacity: 1, top: 232, width: widest });
    await act(async () => { points.heard('picker.focusPoint', { seatId: 'seat-a', x: 500, y: 450 }); });
    expect(place()).toMatchObject({ left: 314, top: 282 });
    await act(async () => { points.heard('picker.focusPoint', { seatId: 'seat-b', x: 10, y: 10 }); });
    expect(outer().props.pointerEvents).toBe('box-none');
  });
});
