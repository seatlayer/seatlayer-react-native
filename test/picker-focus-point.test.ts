import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', () => ({
  AccessibilityInfo: { addEventListener: () => ({ remove: () => undefined }) },
  Platform: { OS: 'ios' },
  StyleSheet: { create: <T,>(value: T) => value, hairlineWidth: 1, absoluteFill: { position: 'absolute' } },
  View: 'View',
}));

import type { BridgeTransport } from '../src/bridge/client';
import type { Envelope } from '../src/bridge/envelope';
import { pickerBridgeProfile } from '../src/bridge/profile';
import { seatLayerFocusPointEvent, seatLayerSeatFocusPointCapability } from '../src/bridge/protocol';
import { SeatLayerPickerController } from '../src/picker/controller';
import { decodeSeatLayerPickerFocusPoint, SeatLayerPickerFocusPoints } from '../src/picker/focusPoint';
import { seatLayerPickerSnapshotSchema } from '../src/picker/models';
import { SpotlightGlass } from '../src/picker/SpotlightGlass';

/*
 * `seat-focus-point-v1`: the page reports where the card's seat is after every
 * camera move, so the hole follows moves the shell never made (a resize under
 * the card, new insets, a glide still under way). Without the capability the
 * hole keeps today's rule: the snapshot's screenPoint plus the lift's anchorDy.
 */

class Transport implements BridgeTransport {
  readonly frames: Envelope[] = [];
  send(frame: Envelope): void {
    this.frames.push(frame);
  }
}

const baseConfig = { enable3D: false, enableSeatView: false };
const profile = pickerBridgeProfile({ config: baseConfig });

async function readyPicker(capabilities: readonly string[]): Promise<SeatLayerPickerController> {
  const picker = new SeatLayerPickerController();
  const started = picker.beginHandshake(new Transport(), { event: 'ev' }, { config: baseConfig });
  picker.mapController.ingestRaw({
    sl: 1, k: 'hello', t: 'hello',
    p: {
      protocol: { min: 2, max: 2 },
      capabilities: [...profile.requiredCapabilities, ...capabilities],
      commands: [...profile.requiredCommands],
      events: ['sys.ready', 'picker.snapshot', seatLayerFocusPointEvent],
    },
  });
  picker.mapController.ingestRaw({
    sl: 1, k: 'evt', t: 'sys.ready', n: 1,
    p: {
      protocol: 2,
      snapshot: {
        schema: seatLayerPickerSnapshotSchema, sessionId: 'session', revision: 1,
        event: { key: 'ev', currency: 'USD' }, branding: {}, catalog: {}, map: {},
        selection: { seats: [] }, cart: { items: [] }, hold: {}, access: {},
      },
    },
  });
  await started;
  return picker;
}

let sequence = 10;
function focusPoint(picker: SeatLayerPickerController, p: unknown): void {
  sequence += 1;
  picker.mapController.ingestRaw({ sl: 1, k: 'evt', t: seatLayerFocusPointEvent, n: sequence, p });
}

/** A store fed by hand, with or without the capability. */
function store(supported = true): SeatLayerPickerFocusPoints {
  return new SeatLayerPickerFocusPoints({ supportsPickerCapability: (name) => supported && name === seatLayerSeatFocusPointCapability });
}

function hear(points: SeatLayerPickerFocusPoints, seatId: string, x: number, y: number): void {
  act(() => points.heard(seatLayerFocusPointEvent, { seatId, x, y }));
}

/** The hole's centre, read off the innermost feather ring the glass drew. */
function holeCentre(tree: ReactTestRenderer): { x: number; y: number } | undefined {
  const rings = tree.root.findAll((node: ReactTestInstance) =>
    String(node.type) === 'View' && typeof node.props.style?.borderWidth === 'number' && node.props.style.width < 400);
  if (rings.length === 0) return undefined;
  const inner = rings.reduce((a, b) => (a.props.style.width <= b.props.style.width ? a : b));
  const { left, top, width } = inner.props.style as { left: number; top: number; width: number };
  return { x: left + width / 2, y: top + width / 2 };
}

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer;
  act(() => { tree = create(element); });
  return tree!;
}

function glass(props: React.ComponentProps<typeof SpotlightGlass>): React.ReactElement {
  return React.createElement(SpotlightGlass, { reducedTransparency: true, ...props });
}

describe('picker.focusPoint on the wire', () => {
  it('decodes a seat id and two finite coordinates, and nothing else', () => {
    expect(decodeSeatLayerPickerFocusPoint({ seatId: 'A-5', x: 120.5, y: -40 })).toEqual({ seatId: 'A-5', x: 120.5, y: -40 });
    for (const bad of [null, [], 'A-5', {}, { seatId: '', x: 1, y: 1 }, { seatId: 'A-5', x: Number.NaN, y: 1 },
      { seatId: 'A-5', x: 1 }, { seatId: 'A-5', x: '1', y: 1 }, { seatId: 7, x: 1, y: 1 }]) {
      expect(decodeSeatLayerPickerFocusPoint(bad)).toBeUndefined();
    }
  });

  it('reaches the picker on a page with seat-focus-point-v1', async () => {
    const picker = await readyPicker([seatLayerSeatFocusPointCapability]);
    const seen: number[] = [];
    picker.focusPoints.subscribe(() => seen.push(picker.focusPoints.current()!.point.y));
    focusPoint(picker, { seatId: 'A-5', x: 200, y: 410 });
    focusPoint(picker, { seatId: 'A-5', x: 'far', y: 0 });
    focusPoint(picker, { seatId: 'A-5', x: 200, y: 395 });
    expect(seen).toEqual([410, 395]);
    expect(picker.focusPoints.current()).toEqual({ point: { seatId: 'A-5', x: 200, y: 395 }, order: 2 });
    picker.dispose();
    expect(picker.focusPoints.current()).toBeUndefined();
  });

  it('is ignored on a page without it', async () => {
    const picker = await readyPicker([]);
    expect(picker.focusPoints.supported).toBe(false);
    focusPoint(picker, { seatId: 'A-5', x: 200, y: 410 });
    expect(picker.focusPoints.current()).toBeUndefined();
    picker.dispose();
  });
});

describe('the hole follows the page, not the snapshot', () => {
  it('moves with a point after a refit, with no new snapshot and no frameSeat', () => {
    const points = store();
    const tree = render(glass({ visible: true, seatId: 'F-5', screenPoint: { x: 200, y: 630 }, focusPoints: points }));
    expect(holeCentre(tree)).toEqual({ x: 200, y: 630 });
    hear(points, 'F-5', 200, 540);
    expect(holeCentre(tree)).toEqual({ x: 200, y: 540 });
    hear(points, 'F-5', 200, 411);
    expect(holeCentre(tree)).toEqual({ x: 200, y: 411 });
  });

  it('takes the point over the lift’s own count, which can miss a move or count it twice', () => {
    const points = store();
    const tree = render(glass({ visible: true, seatId: 'A-5', screenPoint: { x: 200, y: 514 }, anchorDy: -206, focusPoints: points }));
    expect(holeCentre(tree)).toEqual({ x: 200, y: 308 });
    hear(points, 'A-5', 200, 411);
    expect(holeCentre(tree)).toEqual({ x: 200, y: 411 });
  });

  it('ignores a point for another seat', () => {
    const points = store();
    const tree = render(glass({ visible: true, seatId: 'A-5', screenPoint: { x: 200, y: 514 }, focusPoints: points }));
    hear(points, 'B-5', 200, 100);
    expect(holeCentre(tree)).toEqual({ x: 200, y: 514 });
  });

  it('never uses a point from before this card opened', () => {
    const points = store();
    hear(points, 'A-5', 200, 100);
    const tree = render(glass({ visible: true, seatId: 'A-5', screenPoint: { x: 200, y: 514 }, focusPoints: points }));
    expect(holeCentre(tree)).toEqual({ x: 200, y: 514 });
    hear(points, 'A-5', 200, 420);
    expect(holeCentre(tree)).toEqual({ x: 200, y: 420 });
    // Closed and opened again on the same seat: the last card's point is stale,
    // since no point is sent while no card is up.
    act(() => tree.update(glass({ visible: false, seatId: 'A-5', screenPoint: { x: 200, y: 514 }, focusPoints: points })));
    act(() => tree.update(glass({ visible: true, seatId: 'A-5', screenPoint: { x: 200, y: 600 }, focusPoints: points })));
    expect(holeCentre(tree)).toEqual({ x: 200, y: 600 });
  });

  it('keeps screenPoint plus anchorDy on a page without the capability', () => {
    const points = store(false);
    const tree = render(glass({ visible: true, seatId: 'A-5', screenPoint: { x: 200, y: 514 }, anchorDy: -103, focusPoints: points }));
    hear(points, 'A-5', 200, 100);
    expect(holeCentre(tree)).toEqual({ x: 200, y: 411 });
  });

  it('keeps screenPoint plus anchorDy for a host that passes no store', () => {
    const tree = render(glass({ visible: true, screenPoint: { x: 200, y: 514 }, anchorDy: -103 }));
    expect(holeCentre(tree)).toEqual({ x: 200, y: 411 });
  });
});
