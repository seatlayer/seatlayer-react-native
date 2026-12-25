import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());

import {
  useSeatLayerPickerConfirmAddChoreography, type SeatLayerPickerConfirmAddChoreography,
} from '../src/picker/confirmAddChoreography';
import {
  seatLayerPickerConfirmAddInitial, seatLayerPickerConfirmAddReduce,
  seatLayerPickerConfirmMotionPlan, seatLayerPickerConfirmSwellMs,
  seatLayerPickerConfirmSwellScale,
} from '../src/picker/confirmCardMotion';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const flighted = seatLayerPickerConfirmMotionPlan(false);
const reduced = seatLayerPickerConfirmMotionPlan(true);

describe('§3.8.4/§3.9 the add choreography, one thing at a time', () => {
  it('holds the lift through the flight, swells on the landing, releases after', () => {
    let state = seatLayerPickerConfirmAddInitial();
    expect(state).toEqual({ stage: 'idle', liftHeld: false, swelling: false });
    state = seatLayerPickerConfirmAddReduce(state, { kind: 'press' }, flighted);
    expect(state).toEqual({ stage: 'flying', liftHeld: true, swelling: false });
    // The count must NOT swell while the chip is still in the air: the swell
    // is the chip's arrival being announced.
    state = seatLayerPickerConfirmAddReduce(state, { kind: 'swelled' }, flighted);
    expect(state.stage).toBe('flying');
    state = seatLayerPickerConfirmAddReduce(state, { kind: 'landed' }, flighted);
    expect(state).toEqual({ stage: 'landed', liftHeld: true, swelling: true });
    state = seatLayerPickerConfirmAddReduce(state, { kind: 'swelled' }, flighted);
    expect(state).toEqual({ stage: 'released', liftHeld: false, swelling: false });
  });

  it('releases the map on the press itself under reduced motion', () => {
    const state = seatLayerPickerConfirmAddReduce(
      seatLayerPickerConfirmAddInitial(), { kind: 'press' }, reduced,
    );
    expect(state).toEqual({ stage: 'released', liftHeld: false, swelling: false });
    expect(seatLayerPickerConfirmSwellMs(reduced)).toBe(0);
    expect(seatLayerPickerConfirmAddReduce(state, { kind: 'landed' }, reduced)).toBe(state);
  });

  it('swells 1.3x over the bump duration, and never twice for one press', () => {
    expect(seatLayerPickerConfirmSwellScale).toBe(1.3);
    expect(seatLayerPickerConfirmSwellMs(flighted)).toBe(seatLayerPickerTokens.motion.duration.bump);
    let state = seatLayerPickerConfirmAddReduce(seatLayerPickerConfirmAddInitial(), { kind: 'press' }, flighted);
    state = seatLayerPickerConfirmAddReduce(state, { kind: 'press' }, flighted);
    expect(state.stage).toBe('flying');
    state = seatLayerPickerConfirmAddReduce(state, { kind: 'landed' }, flighted);
    expect(seatLayerPickerConfirmAddReduce(state, { kind: 'landed' }, flighted).stage).toBe('landed');
  });

  it('owes nothing when the card leaves without an answer', () => {
    const idle = seatLayerPickerConfirmAddInitial();
    expect(seatLayerPickerConfirmAddReduce(idle, { kind: 'dismissed' }, flighted)).toBe(idle);
    const flying = seatLayerPickerConfirmAddReduce(idle, { kind: 'press' }, flighted);
    expect(seatLayerPickerConfirmAddReduce(flying, { kind: 'dismissed' }, flighted))
      .toEqual({ stage: 'released', liftHeld: false, swelling: false });
  });
});

describe('the choreography around the card that was answered', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const { bump, pressSweep } = seatLayerPickerTokens.motion.duration;
  const { confirmFlight } = seatLayerPickerTokens.motion.durationOutsideBudget;
  const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  async function mount() {
    let now!: SeatLayerPickerConfirmAddChoreography;
    const Probe = ({ card, session }: { card: boolean; session: number }) => { now = useSeatLayerPickerConfirmAddChoreography(card, session); return null; };
    let tree!: ReactTestRenderer;
    await act(async () => { tree = create(React.createElement(Probe, { card: true, session: 1 })); });
    return {
      draw: (card: boolean, session = 1) => act(async () => { tree.update(React.createElement(Probe, { card, session })); }),
      says: (kind: 'press' | 'landed' | 'dismissed') => act(async () => { now.advance({ kind }); }),
      get stage() { return now.stage.stage; },
      get held() { return now.stage.liftHeld; },
    };
  }

  it('keeps the map in its place until the chip has landed, though the card is long gone', async () => {
    const add = await mount();
    await add.says('press');
    await add.draw(false);
    await tick(pressSweep + confirmFlight);
    expect([add.stage, add.held]).toEqual(['flying', true]);
    await add.says('landed');
    expect([add.stage, add.held]).toEqual(['landed', true]);
    await tick(bump);
    expect([add.stage, add.held]).toEqual(['released', false]);
  });

  it('has a landing for every add, not for the first alone', async () => {
    const add = await mount();
    for (let round = 0; round < 2; round += 1) {
      await add.draw(true);
      await add.says('press');
      await add.draw(false);
      expect(add.stage).toBe('flying');
      await add.says('landed');
      expect(add.stage).toBe('landed');
      await tick(bump);
      expect(add.stage).toBe('released');
    }
  });

  it('lets the map go where no chip ever lands', async () => {
    const add = await mount();
    await add.says('press');
    await add.draw(false);
    await tick(pressSweep + confirmFlight + 399);
    expect(add.held).toBe(true);
    await tick(1);
    expect([add.stage, add.held]).toEqual(['released', false]);
  });

  it('is over with the session it belongs to', async () => {
    const add = await mount();
    await add.says('press');
    await add.draw(true, 2);
    expect(add.held).toBe(false);
  });
});
