import { asInteger, asObject } from '../json';
import type { ProtocolRange } from '../types';

/** The raw chart remains protocol 1; picker chrome uses the v2 profile. */
export const chartProtocolRange: ProtocolRange = { min: 1, max: 1 };
export const pickerProtocolRange: ProtocolRange = { min: 2, max: 2 };
export const nativeProtocolRange = chartProtocolRange;

export function decodeProtocolRange(value: unknown): ProtocolRange | undefined {
  const revision = asInteger(value);
  if (revision !== undefined) return { min: revision, max: revision };
  const object = asObject(value);
  const min = asInteger(object?.min);
  const max = asInteger(object?.max);
  return min !== undefined && max !== undefined && min <= max
    ? { min, max }
    : undefined;
}

export function negotiateProtocol(
  web: ProtocolRange,
  native: ProtocolRange = nativeProtocolRange,
): number {
  const agreed = Math.min(web.max, native.max);
  if (agreed < web.min || agreed < native.min) {
    throw new Error(
      `No shared SeatLayer protocol revision (native ${native.min}..${native.max}, web ${web.min}..${web.max}).`,
    );
  }
  return agreed;
}

/**
 * The native-chrome contract additions the hosted runtime advertises from
 * 0.80.3. Each capability announces additive, present-only snapshot fields; a
 * runtime that does not list one simply never reports them, which is a feature
 * this host does not offer rather than a failure.
 */
export const seatLayerSeatScreenPointCapability = 'seat-screen-point-v1';
export const seatLayerCategoryAvailabilityCapability = 'category-availability-v1';
export const seatLayerAccessibilityFocusCapability = 'accessibility-focus-v1';
export const seatLayerSectionAccessCountsCapability = 'section-access-counts-v1';
export const seatLayerSeatViewThumbnailCapability = 'seat-view-thumbnail-v1';

/**
 * Commands that change nothing a snapshot reports, so the contract gives them
 * no capability string: presence in the hello command table is the whole
 * contract. Never gate these on a capability. Only the `count` of
 * `picker.setSelectionFocus` has one (`seats-together-v1`).
 */
export const seatLayerSetSelectionFocusCommand = 'picker.setSelectionFocus';
export const seatLayerSetBlockedRegionsCommand = 'picker.setBlockedRegions';
export const seatLayerFrameSeatCommand = 'picker.frameSeat';
/** In 3D the same command takes `covered`: a seat pressed under the card comes out over it. */
export const seatLayerSeatOverCard3DCapability = 'seat-over-card-3d-v1';

/** Camera commands announced by `accessibility-focus-v1`. */
export const seatLayerFocusAccessibilityFilterCommand = 'picker.focusAccessibilityFilter';
export const seatLayerFocusNextAccessibleSectionCommand = 'picker.focusNextAccessibleSection';

/** A seat already in the selection tapped again — the runtime's Remove ask. */
export const seatLayerSeatRetapEvent = 'seat.retap';
/**
 * While `picker.setSelectionFocus` names a seat in the cart, the page reports
 * where it is on screen as `picker.focusPoint`, on every camera frame.
 */
export const seatLayerSeatFocusPointCapability = 'seat-focus-point-v1';
export const seatLayerFocusPointEvent = 'picker.focusPoint';
/** The page reports its line to the server as `connection.changed`. */
export const seatLayerConnectionStateCapability = 'connection-state-v1';
export const seatLayerConnectionChangedEvent = 'connection.changed';
/** `snapshot.suites`, `cart.countText`, and the suite named on seats and cart lines. */
export const seatLayerWholeSuitesCapability = 'whole-suites-v1';
/** `snapshot.offer`, and `onOffer` on the categories and ticket types it sets. */
export const seatLayerTicketOfferCapability = 'ticket-offer-v1';
/**
 * `snapshot.map.view3dPlaces`: the levels and areas of the 3D view. `picker.setFloor`
 * and `picker.focusSection` go to them, and the filters work in 3D as on the map.
 */
export const seatLayerVenuePlacesCapability = 'venue-3d-places-v1';
/** `picker.setBuyerView` with `list`, and `snapshot.map.listSectionId`: the seats as a list. */
export const seatLayerSeatListCapability = 'seat-list-v1';
/** Takes the view from a seat down. It changes nothing a snapshot reports, so it has no capability. */
export const seatLayerCloseSeatViewCommand = 'picker.closeSeatView';
/**
 * An event with a waiting line: `snapshot.line`, and the same object as
 * `picker.line` whenever it changes in between.
 */
export const seatLayerWaitingLineCapability = 'waiting-line-v1';
export const seatLayerWaitingLineEvent = 'picker.line';
export const seatLayerJoinLineCommand = 'picker.joinLine';
/** A message the page asks the shell to show for a moment. */
export const seatLayerPickerNoticeEvent = 'picker.notice';
/**
 * A suite without a price, which buyers ask the organizer for. The page sends
 * `suite.ask` for a press on one only where `init.config.askForSuites` is true.
 */
export const seatLayerSuiteRequestCapability = 'suite-ask-v1';
export const seatLayerSuiteAskEvent = 'suite.ask';
export const seatLayerRequestSuiteCommand = 'picker.requestSuite';
/**
 * The page draws the venue's own blocks while it builds the map, where
 * `init.config.venueSketch` asks for them (`venue-sketch-v1`). It says once,
 * before `sys.ready`, that they are there.
 */
export const seatLayerVenueShownEvent = 'picker.venueShown';
/**
 * The view from a seat as a still picture, drawn by the open 3D venue. The
 * camera does not move for it, and no snapshot comes with it.
 */
export const seatLayerSeatStillCapability = 'seat-still-3d-v1';
export const seatLayerSeatStillCommand = 'picker.seatStill';
/**
 * `picker.seatStill` answers over the map too, where `snapshot.features.seatStillOnMap`
 * says that the event has a 3D venue to draw from.
 */
export const seatLayerSeatStillOnMapCapability = 'seat-still-map-v1';
export const seatLayerSeatStillOnMapFeature = 'seatStillOnMap';
/**
 * `picker.setSelectionFocus` takes a `count`: the page chooses that many free
 * seats beside the focused one and reports them as `snapshot.selection.together`.
 */
export const seatLayerSeatsTogetherCapability = 'seats-together-v1';

/** The page takes several lines off the cart in one command, with `labels`. */
export const seatLayerCartLinesRemoveCapability = 'cart-lines-remove-v1';
