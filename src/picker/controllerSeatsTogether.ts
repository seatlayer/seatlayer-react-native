import {
  seatLayerSeatsTogetherCapability,
  seatLayerSetSelectionFocusCommand,
} from '../bridge/protocol';
import { SeatLayerError } from '../errors';
import { SeatLayerPickerSeatStillController } from './controllerSeatStill';

/** The seat a card asks about, and the free seats beside it (`seats-together-v1`). */
export class SeatLayerPickerSeatsTogetherController extends SeatLayerPickerSeatStillController {
  get supportsSelectionFocus(): boolean {
    return this.mapController.isReady &&
      this.mapController.supportsPickerCommand(seatLayerSetSelectionFocusCommand);
  }

  /** Whether the card of a seat can take the free seats beside it too. */
  get supportsSeatsTogether(): boolean {
    return this.available(seatLayerSeatsTogetherCapability, seatLayerSetSelectionFocusCommand);
  }

  /**
   * A seat the shell's own card is asking about, or `null` when it closes.
   *
   * Without `count` it only marks the seat on the map. With it, the page also
   * selects the free seats beside `seatId`, `count` in all, and reports them as
   * `snapshot.together`; a page without `seats-together-v1` leaves it out. Send
   * `count: 1` when the card opens and the new number each time it changes. The
   * promise resolves once the snapshot has the answer.
   */
  setSelectionFocus(seatId: string | null, options: { readonly count?: number } = {}): Promise<void> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    if (seatId !== null && (typeof seatId !== 'string' || seatId.trim().length === 0)) {
      return Promise.reject(new SeatLayerError(
        'bad_payload', 'SeatLayer selection focus needs a seat id or null.',
      ));
    }
    const count = options?.count;
    if (count !== undefined && (!Number.isInteger(count) || count < 1)) {
      return Promise.reject(new SeatLayerError(
        'bad_payload', 'SeatLayer selection focus needs a count of 1 or more.',
      ));
    }
    if (!this.supportsSelectionFocus) return Promise.resolve();
    return this.mutation(seatLayerSetSelectionFocusCommand, {
      seatId,
      ...(seatId === null || count === undefined || !this.supportsSeatsTogether ? {} : { count }),
    }).then(() => undefined);
  }
}
