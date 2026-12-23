import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({}));

import { SeatLayerPickerIncreasedContrastStore } from '../src/picker/increasedContrast';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function platform(read: string, event: string, initial: boolean) {
  const listeners = new Map<string, (enabled: boolean) => void>();
  const remove = vi.fn();
  return {
    remove,
    change: (enabled: boolean) => listeners.get(event)?.(enabled),
    source: {
      [read]: async () => initial,
      addEventListener: (name: string, listener: (enabled: boolean) => void) => {
        listeners.set(name, listener);
        return { remove };
      },
    },
  };
}

describe('more contrast asked for on the platform', () => {
  it.each([
    ['isDarkerSystemColorsEnabled', 'darkerSystemColorsChanged'],
    ['isHighTextContrastEnabled', 'highTextContrastChanged'],
  ])('reads %s and follows its changes', async (read, event) => {
    const device = platform(read, event, true);
    const store = new SeatLayerPickerIncreasedContrastStore(() => device.source);
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    expect(store.getSnapshot()).toBe(false);
    await settle();
    expect(store.getSnapshot()).toBe(true);
    device.change(false);
    expect(store.getSnapshot()).toBe(false);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    expect(device.remove).toHaveBeenCalledTimes(1);
  });

  it('stays at false where the platform has no reading', async () => {
    for (const source of [
      () => undefined,
      () => ({}),
      () => { throw new Error('no accessibility module'); },
      () => ({ isDarkerSystemColorsEnabled: () => Promise.reject(new Error('unsupported')) }),
    ]) {
      const store = new SeatLayerPickerIncreasedContrastStore(source);
      const stop = store.subscribe(() => {});
      await settle();
      expect(store.getSnapshot()).toBe(false);
      stop();
    }
  });
});
