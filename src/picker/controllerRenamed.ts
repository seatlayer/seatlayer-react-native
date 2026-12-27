import type { SeatLayerPickerCheckoutHandoff, SeatLayerPickerSnapshot } from './models';
import { SeatLayerPickerControllerCore } from './controllerCore';

type Answer = Promise<SeatLayerPickerSnapshot | undefined>;

/** The first names of commands that now have the name the other SDKs use. */
export class SeatLayerPickerRenamedController extends SeatLayerPickerControllerCore {
  /** @deprecated Use `removeObject`. Works until 2.0. */
  removeCartLine(label: string): Answer {
    return this.removeObject(label);
  }

  /** @deprecated Use `setLimitedViewHidden`. Works until 2.0. */
  setLimitedViewFilter(on: boolean): Answer {
    return this.setLimitedViewHidden(on);
  }

  /** @deprecated Use `set3DNavigationMode`. Works until 2.0. */
  setVenue3DNavigationMode(mode: string): Answer {
    return this.set3DNavigationMode(mode);
  }

  /** @deprecated Use `setMapInteractionEnabled`. Works until 2.0. */
  setInteractionEnabled(enabled: boolean): Promise<void> {
    return this.setMapInteractionEnabled(enabled);
  }

  /** @deprecated Use `rejectCheckoutHandoff`, which takes the handoff itself. Works until 2.0. */
  rejectHandoff(holdId: SeatLayerPickerCheckoutHandoff['holdId']): Answer {
    return this.rejectCheckoutHandoff({ holdId });
  }

  /** @deprecated Use `setGeneralAdmissionQuantity`. Works until 2.0. */
  holdGA(
    areaId: string,
    qty: number,
    options: { tierId?: string | null; ttlMs?: number } = {},
  ): Answer {
    return this.setGeneralAdmissionQuantity(areaId, qty, options);
  }
}
