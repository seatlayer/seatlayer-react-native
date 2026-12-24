import { SeatLayerError } from '../errors';
import { SeatLayerPickerLineController } from './controllerLine';
import { validateBoolean } from './validation';

export const seatLayerScreenReaderCapability = 'screen-reader-map-v1';
export const seatLayerScreenReaderCommand = 'picker.setScreenReader';

/** The page's buttons over its map, for a screen reader (`screen-reader-map-v1`). */
export class SeatLayerPickerReaderController extends SeatLayerPickerLineController {
  /** Whether the page has buttons over its map; see `setScreenReaderEnabled`. */
  get supportsScreenReader(): boolean {
    return this.available(seatLayerScreenReaderCapability, seatLayerScreenReaderCommand);
  }

  /**
   * Tells the page that VoiceOver or TalkBack is on, or off again.
   *
   * While it is on, every section, standing area and free seat of the map is a
   * button inside the web view, with its row, its price and its notes in its
   * name; pressing one is a tap on the map. Answers once they are there.
   * `SeatLayerPickerChart` calls this itself. A page without
   * `supportsScreenReader` is sent nothing.
   */
  setScreenReaderEnabled(enabled: boolean): Promise<void> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    const error = validateBoolean('enabled', enabled);
    if (error) return Promise.reject(error);
    return this.supportsScreenReader
      ? this.presentation(seatLayerScreenReaderCommand, { on: enabled })
      : Promise.resolve();
  }
}
