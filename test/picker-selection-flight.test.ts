import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());

import { createSeatLayerPickerStringResolver } from '../src/picker/locale';
import { SeatLayerSelectionFlight } from '../src/picker/SeatLayerSelectionFlight';
import { useSeatLayerPickerSelectionFlight } from '../src/picker/selectionFlight';
import { planSeatLayerSelectionFlight } from '../src/picker/selectionFlightState';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatCardDouble } from './fixtures/seatCardDoubles';
import { seatOf, styleOf, type Raw } from './fixtures/seatCardStage';

describe('selection flight geometry', () => {
  it('links a measured confirmation card to the cart peek in local coordinates', () => {
    expect(planSeatLayerSelectionFlight(
      { x: 20, y: 40, width: 390, height: 844 },
      { x: 215, y: 430 },
      34,
    )).toEqual({
      from: { x: 195, y: 390 },
      to: { x: 195, y: 786 },
    });
  });

  it('ends on the words of the cart where they are drawn', () => {
    const root = { x: 0, y: 24, width: 1180, height: 796 };
    const spot = { x: 1100, y: 700, width: 60, height: 20 };
    expect(planSeatLayerSelectionFlight(root, { x: 300, y: 400 }, 0, spot)?.to).toEqual({ x: 1130, y: 686 });
    expect(planSeatLayerSelectionFlight(root, { x: 300, y: 400 }, 0, { ...spot, width: 0 })?.to).toEqual({ x: 590, y: 772 });
  });

  it('rejects unusable measurements instead of flying from a screen corner', () => {
    expect(planSeatLayerSelectionFlight(
      { x: 0, y: 0, width: 0, height: 844 },
      { x: 10, y: 10 },
      0,
    )).toBeUndefined();
  });
});

describe('the chip that flies to the cart', () => {
  const { pressSweep } = seatLayerPickerTokens.motion.duration;
  const { confirmFlight } = seatLayerPickerTokens.motion.durationOutsideBudget;
  beforeEach(() => { vi.useFakeTimers(); seatCardDouble.reset(); });
  afterEach(() => { vi.useRealTimers(); });

  async function mount(more: Raw = {}, color = '#F5E663') {
    const heard: string[] = [];
    const scope = {
      resolvedTheme: { colors: { accent: '#5B4B8A' }, fontFamily: 'Brand' }, sessionId: 1,
      snapshot: { categories: [{ key: 'gold', color }] }, strings: createSeatLayerPickerStringResolver({ locale: 'en' }),
    };
    const root = { current: { measureInWindow: (done: (...box: number[]) => void) => done(0, 0, 390, 844) } };
    let flight!: ReturnType<typeof useSeatLayerPickerSelectionFlight>;
    const Probe = () => {
      flight = useSeatLayerPickerSelectionFlight({
        advance: ({ kind }) => { heard.push(kind); }, bottomInset: 34, enabled: true, rootRef: root as never, scope: scope as never, ...more,
      });
      return flight.layer;
    };
    let tree!: ReactTestRenderer;
    await act(async () => { tree = create(React.createElement(Probe)); });
    const chip = () => tree.root.findAll((node) => typeof node.type === 'string' && node.props.testID === 'seatlayer-selection-flight-chip')[0];
    return {
      heard,
      add: (...seats: Raw[]) => act(async () => { flight.from({ x: 195, y: 600 }); for (const seat of seats) flight.add(seat as never); }),
      addFromNowhere: (seat: Raw) => act(async () => { flight.add(seat as never); }),
      calm: () => tree.root.findByType(SeatLayerSelectionFlight).props.moment.calm,
      chip, says: () => chip()?.findByType('Text' as never).props.children,
      ink: () => styleOf(chip()!.findByType('Text' as never)).color,
    };
  }
  const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const lands = () => act(async () => { for (const end of seatCardDouble.waiting.splice(0)) end(); });

  it('carries the seat’s name in the colour of its category, once the card has said "Added"', async () => {
    seatCardDouble.waits = true;
    const flight = await mount();
    await flight.add(seatOf('seat-a', { displayLabel: 'D-3' }));
    await tick(pressSweep - 1);
    expect(flight.chip()).toBeUndefined();
    await tick(1);
    expect(flight.says()).toBe('D-3');
    expect(flight.calm()).toBe(false);
    expect(styleOf(flight.chip()!).backgroundColor).toBe('rgba(245, 230, 99, 1)');
    expect(seatCardDouble.started.every(({ duration }) => duration === confirmFlight)).toBe(true);
    expect(flight.heard).toEqual(['press']);
    await lands();
    expect([flight.chip(), flight.heard]).toEqual([undefined, ['press', 'landed']]);
  });

  it('is one for all the seats of a press, and says how many', async () => {
    seatCardDouble.waits = true;
    const flight = await mount();
    await flight.add(seatOf('seat-a'), seatOf('seat-b'), seatOf('seat-c'));
    await tick(pressSweep);
    expect(flight.says()).toBe('3 tickets');
    await lands();
    expect(flight.heard.filter((kind) => kind === 'landed')).toHaveLength(1);
  });

  it('lands on the words of a cart beside the map, and stays away where there are none', async () => {
    seatCardDouble.waits = true;
    const words = { current: { measureInWindow: (done: (...box: number[]) => void) => done(300, 700, 60, 20) } };
    const flight = await mount({ bottomInset: undefined, cartSpot: words });
    await flight.add(seatOf('seat-a'));
    await tick(pressSweep);
    expect(flight.chip()).toBeDefined();
    // Past it is the end of the screen: no spring there.
    expect(flight.calm()).toBe(true);
    const lost = await mount({ bottomInset: undefined, cartSpot: { current: null } });
    await lost.add(seatOf('seat-a'));
    await tick(pressSweep);
    expect([lost.chip(), lost.heard]).toEqual([undefined, ['press', 'dismissed']]);
  });

  it('is written in the ink that is read on its colour', async () => {
    seatCardDouble.waits = true;
    const light = await mount({}, '#F5E663');
    await light.add(seatOf('seat-a'));
    await tick(pressSweep);
    const dark = await mount({}, '#1A2234');
    await dark.add(seatOf('seat-a'));
    await tick(pressSweep);
    expect([light.ink(), dark.ink()]).toEqual(['#111111', '#FFFFFF']);
  });

  it('is none where there is no cart to fly to, or nowhere to fly from, and the map is let go', async () => {
    const flight = await mount({ enabled: false });
    await flight.add(seatOf('seat-a'));
    expect(flight.heard).toEqual(['press', 'dismissed']);
    const lost = await mount();
    await lost.addFromNowhere(seatOf('seat-a'));
    await tick(pressSweep);
    expect([lost.chip(), lost.heard]).toEqual([undefined, ['press', 'dismissed']]);
  });

  it('is not drawn where the buyer asked for less movement, and is there at once', async () => {
    seatCardDouble.reduced = true;
    const flight = await mount();
    await flight.add(seatOf('seat-a'));
    await tick(pressSweep);
    expect([flight.chip(), flight.heard]).toEqual([undefined, ['press', 'landed']]);
  });
});
