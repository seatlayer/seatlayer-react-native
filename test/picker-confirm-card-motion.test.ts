import { describe, expect, it } from 'vitest';

import { seatLayerPickerConfirmMotionPlan } from '../src/picker/confirmCardMotion';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';

const { duration, durationOutsideBudget } = seatLayerPickerTokens.motion;

describe('the seat card’s moments', () => {
  it('last as long as the tokens say', () => {
    expect(seatLayerPickerConfirmMotionPlan(false)).toEqual({
      enterMs: duration.cardEnter, exitMs: duration.exit, flight: true, flightMs: durationOutsideBudget.confirmFlight,
      pressSweepMs: duration.pressSweep,
    });
  });

  it('are nothing at all where the buyer asked for less movement', () => {
    expect(seatLayerPickerConfirmMotionPlan(true)).toEqual({ enterMs: 0, exitMs: 0, flight: false, flightMs: 0, pressSweepMs: 0 });
  });

  it('have none that asks for the press', () => {
    expect(Object.keys(seatLayerPickerConfirmMotionPlan(false)).filter((name) => /invit|breath/i.test(name))).toEqual([]);
    expect(JSON.stringify(seatLayerPickerTokens)).not.toMatch(/"invite/);
  });
});
