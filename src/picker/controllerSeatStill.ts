import {
  seatLayerSeatStillCapability,
  seatLayerSeatStillCommand,
  seatLayerSeatStillOnMapCapability,
  seatLayerSeatStillOnMapFeature,
} from '../bridge/protocol';
import { asObject, asString } from '../json';
import { SeatLayerPickerVenueController } from './controllerVenue';

/** The view from a seat as a still picture, drawn from the 3D venue (`seat-still-3d-v1`). */
export class SeatLayerPickerSeatStillController extends SeatLayerPickerVenueController {
  /** Whether the page can draw one. `seatStill` answers null on a page that cannot. */
  get supportsSeatStill(): boolean {
    return this.available(seatLayerSeatStillCapability, seatLayerSeatStillCommand);
  }

  /**
   * Whether a card over the map can wait for one too (`seat-still-map-v1`). Not
   * where 3D or the views from seats are off, where the buyer saves data, and on
   * a phone in a very large hall.
   */
  get supportsSeatStillOnMap(): boolean {
    return this.supportsSeatStill &&
      this.available(seatLayerSeatStillOnMapCapability, seatLayerSeatStillCommand) &&
      this.getSnapshot()?.capabilities.includes(seatLayerSeatStillOnMapFeature) === true;
  }

  /**
   * The view from the seat `seatId` as a 16:9 JPEG up to `width` pixels wide: a
   * `data:` URI, ready for the `source` of an `<Image>`.
   *
   * For a card of your own. Null on the map without `supportsSeatStillOnMap`,
   * where the event shows no views from its seats, and where nothing can be
   * drawn; it never rejects. It can take up to three seconds: for the first
   * picture of a hall, and while the camera flies back from another seat. The
   * camera does not move for it, and neither the selection nor the hold changes.
   *
   * `width` is between 160 and 960; 720 without it.
   */
  async seatStill(seatId: string, width?: number): Promise<string | null> {
    if (this.disposed || !this.supportsSeatStill) return null;
    try {
      // Not in the queue of the other commands: no press has to wait for a picture.
      const answer = await this.command(seatLayerSeatStillCommand, {
        seatId,
        ...(width === undefined ? {} : { width }),
      });
      const image = asString(asObject(answer)?.image);
      return image?.startsWith('data:image/') ? image : null;
    } catch {
      // A card without its picture is still a card: no picture, and no error.
      return null;
    }
  }
}
