import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('react-native', () => ({
  I18nManager: { isRTL: false }, View: 'View', useWindowDimensions: () => ({ height: 820, width: 1180 }), StyleSheet: { create: <T,>(value: T) => value, absoluteFill: { position: 'absolute' } },
}));

import {
  SeatLayerPickerBesideSeat, seatLayerPickerBesideSeat, seatLayerPickerBesideSeatRoom, useSeatLayerPickerBesideSeat, useSeatLayerPickerBesideSeatRoom,
} from '../src/picker/besideSeat';
import { SeatLayerPickerFocusPoints } from '../src/picker/focusPoint';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const { confirmCardTopInset: edge, confirmCardWideMaxWidth: widest, confirmCardWideMinHeight: least, confirmCardWideSeatGap: gap } = seatLayerPickerTokens.size;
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

  it('is as tall as the larger room at most, and then stands in it', () => {
    const at = { x: 400, y: 420 };
    const room = seatLayerPickerBesideSeatRoom(at, map);
    expect(room).toBe(420 - gap - edge);
    expect(seatLayerPickerBesideSeat({ at, card: { width: 372, height: room! }, map }).top).toBe(edge);
    expect(seatLayerPickerBesideSeatRoom({ x: 400, y: 100 }, map)).toBe(600 - gap - edge);
    // A room too low to scroll in caps nothing.
    const low = { width: 820, height: 2 * (least + gap + edge) - 2 };
    expect(seatLayerPickerBesideSeatRoom({ x: 400, y: low.height / 2 }, low)).toBeUndefined();
  });

  it('stands at the side with more room where it is too tall for over and under', () => {
    const tall = { width: 372, height: 280 };
    const low = { width: 820, height: 400 };
    expect(seatLayerPickerBesideSeat({ at: { x: 200, y: 200 }, card: tall, map: low })).toEqual({ left: 200 + gap, top: 60 });
    expect(seatLayerPickerBesideSeat({ at: { x: 700, y: 330 }, card: tall, map: low })).toEqual({ left: 700 - gap - 372, top: 400 - 280 - edge });
  });

  it('leaves the chairs of a table free, at its side where over and under have no room', () => {
    const table = { width: 228, height: 228 };
    const tableGap = 114 + edge;
    expect(seatLayerPickerBesideSeat({ at: { x: 400, y: 400 }, card, map, table })).toEqual({ left: 214, top: 400 - tableGap - 112 });
    const party = { width: widest, height: 312 };
    expect(seatLayerPickerBesideSeat({ at: { x: 226, y: 400 }, card: party, map, table })).toEqual({ left: 226 + tableGap, top: 244 });
    // The card may be as tall as the map there.
    expect(seatLayerPickerBesideSeatRoom({ x: 226, y: 400 }, map, table)).toBe(map.height - 2 * edge);
    // A little nearer where the map has no more room, to the map's edge too.
    expect(seatLayerPickerBesideSeat({ at: { x: 410, y: 350 }, card, map, table: { width: 620, height: 460 } }))
      .toEqual({ left: 224, top: edge / 3 });
    // A table that fills the map: its card stands as beside a seat.
    const hall = { width: 800, height: 690 };
    expect(seatLayerPickerBesideSeat({ at: { x: 400, y: 400 }, card, map, table: hall })).toEqual({ left: 214, top: 400 - gap - 112 });
    expect(seatLayerPickerBesideSeatRoom({ x: 400, y: 400 }, map, hall)).toBe(400 - gap - edge);
  });

  it('stands in the middle where the map has room on no side', () => {
    expect(seatLayerPickerBesideSeat({ at: { x: 250, y: 150 }, card: { width: 372, height: 240 }, map: { width: 500, height: 300 } }))
      .toEqual({ left: 64, top: 30 });
  });

  it('has read a size before React takes its event back', async () => {
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(React.createElement(SeatLayerPickerBesideSeat, { at: { x: 400, y: 400 }, children: null }));
    });
    const outer = tree.root.findByProps({ testID: 'seatLayerBesideSeat' }).props;
    const inner = tree.root.findByProps({ testID: 'seatLayerBesideSeatCard' }).props;
    // Two in one go: the second is worked out later, in the render.
    const events = [outer, outer, inner, inner].map((view, index) => {
      const event: { nativeEvent: unknown } = { nativeEvent: { layout: index < 2 ? map : card } };
      return { event, view };
    });
    await act(async () => { for (const { event, view } of events) { view.onLayout(event); event.nativeEvent = null; } });
    const place = Object.assign({}, ...[tree.root.findByProps({ testID: 'seatLayerBesideSeatCard' }).props.style].flat(3));
    expect(place).toMatchObject({ left: 214, opacity: 1 });
  });

  it('follows the seat as the page reports it, and says where it is before it is drawn', async () => {
    const points = new SeatLayerPickerFocusPoints({ supportsPickerCapability: () => true });
    let told: boolean | undefined;
    let room: number | undefined;
    const Card = () => { told = useSeatLayerPickerBesideSeat(); room = useSeatLayerPickerBesideSeatRoom(); return null; };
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
    expect(room).toBe(400 - gap - edge);
    await act(async () => { points.heard('picker.focusPoint', { seatId: 'seat-a', x: 500, y: 450 }); });
    expect(place()).toMatchObject({ left: 314, top: 282 });
    await act(async () => { points.heard('picker.focusPoint', { seatId: 'seat-b', x: 10, y: 10 }); });
    expect(outer().props.pointerEvents).toBe('box-none');
  });
});
