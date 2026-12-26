import { seatLayerCloseSeatViewCommand, seatLayerSeatListCapability, seatLayerVenueShownEvent } from '../bridge/protocol';
import { SeatLayerError } from '../errors';
import type { JsonObject } from '../json';
import type { SeatLayerConfiguration } from '../types';
import { SeatLayerPickerSuiteRequestController } from './controllerSuiteRequest';

/** The venue's own blocks, which the page draws while it builds the map (`venue-sketch-v1`). */
export class SeatLayerPickerVenueController extends SeatLayerPickerSuiteRequestController {
  private venueShown = false;
  private readonly venueShownListeners = new Set<() => void>();
  // The page says it before it is ready, when its capabilities cannot be asked for yet.
  private readonly unsubscribeVenueShown = this.mapController.on('unknownEvent', ({ name }) => {
    if (name === seatLayerVenueShownEvent) this.setVenueShown(true);
  });

  /**
   * Whether the page has the seats as a list: the sections, the rows of the one that is
   * open, and a button for every free seat. `setBuyerView('list')` shows it, and
   * `snapshot.map.buyerView` is `list` while it is up.
   */
  get supportsSeatList(): boolean {
    return this.available(seatLayerSeatListCapability, 'picker.setBuyerView');
  }

  /** Whether the page lets the app take the view from a seat down; see {@link closeSeatView}. */
  get supportsSeatViewClose(): boolean {
    return this.supportsNativeSeatViewChrome &&
      this.mapController.supportsPickerCommand(seatLayerCloseSeatViewCommand);
  }

  /** Takes the view from a seat down. Nothing happens on a page that keeps this to its own button. */
  closeSeatView(): Promise<void> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    return this.supportsSeatViewClose ? this.presentation(seatLayerCloseSeatViewCommand) : Promise.resolve();
  }

  /**
   * Whether the venue's own blocks stand on the page while it builds the map.
   *
   * Only where `showVenueWhileLoading` of `SeatLayerPickerChart` asks for them,
   * and on a page with `venue-sketch-v1`. Take a loading picture of your own away
   * then; `SeatLayerPickerLoadingView` gives way by itself. False again on a new
   * page.
   */
  getVenueShown = (): boolean => this.venueShown;

  /** Called when `getVenueShown` changes. The controller's own `subscribe` is not called for it. */
  subscribeVenueShown = (listener: () => void): (() => void) => {
    this.venueShownListeners.add(listener);
    return () => { this.venueShownListeners.delete(listener); };
  };

  protected override startConfig(
    configuration: SeatLayerConfiguration,
    config: JsonObject | undefined,
  ): JsonObject | undefined {
    this.setVenueShown(false);
    return super.startConfig(configuration, config);
  }

  protected override resetForRuntimeReload(): void {
    this.setVenueShown(false);
    super.resetForRuntimeReload();
  }

  override dispose(): void {
    this.unsubscribeVenueShown();
    this.venueShownListeners.clear();
    super.dispose();
  }

  private setVenueShown(shown: boolean): void {
    if (this.venueShown === shown) return;
    this.venueShown = shown;
    for (const listener of [...this.venueShownListeners]) listener();
  }
}
