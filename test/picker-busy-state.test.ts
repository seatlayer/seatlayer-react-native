import { describe, expect, it } from 'vitest';

import { seatLayerPickerBusyBlocksCheckout } from '../src/picker/busyState';

describe('what stands between the cart and the checkout', () => {
  it('is a card that is being closed, and nothing that only moves the map', () => {
    expect(seatLayerPickerBusyBlocksCheckout('cancellingSeat')).toBe(true);
    expect(seatLayerPickerBusyBlocksCheckout('walkingBack')).toBe(false);
  });

  it('is no ticket on its way out of the cart', () => {
    expect(seatLayerPickerBusyBlocksCheckout('removingCartLine')).toBe(false);
    expect(seatLayerPickerBusyBlocksCheckout(null)).toBe(false);
  });
});
