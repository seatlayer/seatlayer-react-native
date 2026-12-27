import { describe, expect, it, vi } from 'vitest';

import { SeatLayerPickerController } from '../src/picker/controller';

type Commands = Record<string, (...args: unknown[]) => Promise<unknown>>;

/** Each first name, what it is called with, and what the new name gets. */
const renamed: readonly (readonly [string, readonly unknown[], string, readonly unknown[]])[] = [
  ['removeCartLine', ['A-1'], 'removeObject', ['A-1']],
  ['setLimitedViewFilter', [true], 'setLimitedViewHidden', [true]],
  ['setVenue3DNavigationMode', ['pan'], 'set3DNavigationMode', ['pan']],
  ['setInteractionEnabled', [false], 'setMapInteractionEnabled', [false]],
  ['rejectHandoff', ['hold_1'], 'rejectCheckoutHandoff', [{ holdId: 'hold_1' }]],
  ['holdGA', ['ga-1', 2, { tierId: 'child' }], 'setGeneralAdmissionQuantity', ['ga-1', 2, { tierId: 'child' }]],
];

describe('the first names of the picker commands', () => {
  const picker = () => new SeatLayerPickerController();

  it.each(renamed)('%s still works and is the same command', async (before, args, now, passed) => {
    const controller = picker();
    const answer = Symbol(now);
    const spy = vi.spyOn(controller as unknown as Commands, now).mockResolvedValue(answer);
    await expect((controller as unknown as Commands)[before]!(...args)).resolves.toBe(answer);
    expect(spy).toHaveBeenCalledExactlyOnceWith(...passed);
    controller.dispose();
  });

  it('supportsFrameSeat says what supportsSeatFraming says', () => {
    const controller = picker();
    const spy = vi.spyOn(controller, 'supportsSeatFraming', 'get').mockReturnValue(true);
    expect(controller.supportsFrameSeat).toBe(true);
    spy.mockReturnValue(false);
    expect(controller.supportsFrameSeat).toBe(false);
    controller.dispose();
  });

  it('refuses a handoff that is not one instead of throwing', async () => {
    const controller = picker();
    await expect(controller.rejectCheckoutHandoff(undefined as never)).rejects.toMatchObject({ code: 'bad_payload' });
    controller.dispose();
  });
});
