import type { JsonObject, JsonValue } from '../json';
import type {
  CategoryTier,
  GAArea,
  ReadyInfo,
  SeatLayerPriceOffer,
  SeatSuite,
  SelectedSeat,
  SelectionValidity,
} from '../types';
import type { SeatLayerTicketOffer } from './offer';
import type { SeatLayerSeatsTogether } from './seatsTogether';
import type { SeatLayerCategorySuites, SeatLayerPickerSuite } from './suites';
import type { SeatLayerWaitingLine } from './waitingLine';

export const seatLayerPickerSnapshotSchema = 'seatlayer.picker.snapshot/1';
export const seatLayerAllFloors = 'all';

export type SeatLayerPickerHoldOwner = 'picker' | 'host' | (string & {});

export interface SeatLayerPickerEventDetails {
  readonly key: string;
  readonly name: string;
  readonly mode: string;
  readonly currency: string;
  readonly venue?: string;
  readonly startsAt?: number;
  /** The start, written in the event's own timezone and the buyer's language. */
  readonly startsAtLabel?: string;
  readonly timezone?: string;
  readonly locale?: string;
  readonly posterUrl?: string;
  /** Whether tickets can not be bought online now. */
  readonly salesClosed: boolean;
  /**
   * Why, in the map's own word: `setup` or `testable` before sales have opened,
   * `paused` or `live` once online sales have closed, `ended` after the event.
   * Absent when the map does not say.
   */
  readonly salesState?: string;
  /** Whether the box office sells on while `salesClosed` is true. */
  readonly venueSelling?: boolean;
}

export interface SeatLayerPickerBranding {
  readonly brandName?: string;
  readonly logoUrl?: string;
  readonly attributionRequired: boolean;
  readonly accent?: string;
  readonly accentInk?: string;
  readonly background?: string;
  readonly surface?: string;
  readonly text?: string;
  readonly muted?: string;
  readonly line?: string;
  readonly fontFamily?: string;
  readonly radius?: number;
}

export interface SeatLayerPickerCategory {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  /**
   * The lowest price of the places a buyer can take now, every ticket type of
   * them. A page that names `category-prices-v1` counts seats with a price of
   * their own, private channels and whole suites. An older one gives the
   * category's own price here.
   */
  readonly priceMin: number;
  /** The highest price of those places. */
  readonly priceMax: number;
  /**
   * Whether the category has a price at all. One at 0 is free; one without a
   * price has nothing to print. Every category of a snapshot says it; where it
   * is absent, a price above 0 is one.
   */
  readonly hasPrice?: boolean;
  /**
   * What a price list says of the whole suites of this category, only where
   * `priceMin` and `priceMax` are not the whole answer.
   */
  readonly wholeSuites?: Readonly<SeatLayerCategorySuites>;
  readonly available: number;
  /**
   * Remaining seats in the category — the `N left` number, from
   * `category-availability-v1`. PRESENT-ONLY, and that is why it exists beside
   * `available`: `available` reports 0 for a count that has not landed yet, so
   * absent here means NOT KNOWN and only `free: 0` means sold out.
   */
  readonly free?: number;
  readonly notForSale: boolean;
  readonly tiers: readonly CategoryTier[];
  /**
   * The ticket offer that sets this price, or one of its ticket types' prices;
   * absent without one.
   */
  readonly onOffer?: Readonly<SeatLayerPriceOffer>;
}

export interface SeatLayerPickerZone {
  readonly id: string;
  readonly label: string;
  readonly color?: string;
}

export interface SeatLayerPickerSectionSummary {
  readonly id: string;
  readonly label: string;
  readonly displayLabel?: string;
  readonly zoneId?: string;
  readonly zoneLabel?: string;
  readonly entrance?: string;
  readonly color?: string;
  readonly dominantCategoryKey?: string;
  readonly seatsLeft?: number;
  readonly priceMin?: number;
  readonly priceMax?: number;
  /**
   * Free spaces in this section per access provision, from
   * `section-access-counts-v1`. PRESENT-ONLY at every level: a provision
   * appears only when it was counted and at least one is free, and the whole
   * field is absent for a section holding none and before a renderer exists.
   * Absent therefore means NOT COUNTED, never zero, and it describes the floor
   * the map is currently on.
   */
  readonly accessibleFree?: Readonly<Record<string, number>>;
}

export interface SeatLayerPickerCartLine {
  readonly lineKey: string;
  readonly label: string;
  readonly displayLabel?: string;
  readonly displayType?: string;
  readonly objectId: string;
  readonly objectType: string;
  readonly categoryKey: string;
  readonly tierId?: string;
  readonly unitPrice: number;
  readonly currency: string;
  readonly quantity: number;
  readonly seatId?: string;
  readonly sectionLabel?: string;
  readonly rowLabel?: string;
  readonly seatNumber?: string;
  /**
   * The suite this line is one seat of (`whole-suites-v1`): `suite.id`. Print
   * the lines of one suite as one, with the words and the price of its entry
   * in `snapshot.suites`.
   */
  readonly suiteId?: string;
  /** The suite's name and its number of seats, also on a handoff's lines. */
  readonly suite?: Readonly<SeatSuite>;
  /**
   * While a hold runs, whether this line is on it. A seat the buyer chose since
   * is not, and nobody keeps it for them until the next hold. Absent without a
   * hold, and with a map page that does not name `cart-line-held-v1`: every
   * line counts as held there.
   */
  readonly held?: boolean;
}

export interface SeatLayerPickerCheckoutHandoff {
  readonly holdId: string;
  readonly expiresAt: number;
  readonly currency: string;
  readonly lineItems: readonly SeatLayerPickerCartLine[];
  readonly total: number;
}

export interface SeatLayerPickerHold {
  readonly active: boolean;
  readonly expiresAt?: number;
  readonly owner?: SeatLayerPickerHoldOwner;
}

export interface SeatLayerPickerViewportInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
  /**
   * What the buttons in the map's bottom right corner cover, measured from that
   * corner and with the air around them. Not a strip the map keeps clear: a
   * venue short enough to fit above them stands there, and a taller one keeps
   * the whole map. Only in a venue with levels may they never cover seats, so it
   * stands above them or beside them. An older map ignores it.
   */
  readonly corner?: Readonly<{ width: number; height: number }>;
}
export interface SeatLayerPickerFloorInfo {
  readonly id: string;
  readonly name: string;
  readonly level?: number;
}
/** A zone, or a section of a venue without zones, that a buyer can go to in the 3D view. */
export interface SeatLayerPickerVenueArea {
  readonly id: string;
  readonly kind: string;
  readonly label: string;
  /** The level it is on; absent for a zone, which can be on several. */
  readonly floorId?: string;
  /** What it starts at, in the page's words: "From \u20ac140". */
  readonly note?: string;
}
/** Where a buyer can go in the 3D view. A list that offers no choice is empty. */
export interface SeatLayerPickerVenuePlaces {
  /** Lowest first. */
  readonly floors: readonly SeatLayerPickerFloorInfo[];
  /** The level shown alone; absent while all of them are. */
  readonly floorId?: string;
  readonly areas: readonly SeatLayerPickerVenueArea[];
  /** The area last gone to; absent once the camera went elsewhere. */
  readonly areaId?: string;
}
export interface SeatLayerPickerAccessNeed {
  readonly key: string;
  readonly count: number;
}
export interface SeatLayerPickerMapState {
  readonly rung: string;
  readonly viewMode: string;
  readonly buyerView: string;
  readonly view3DNavigationMode: string;
  readonly view3DTargetSeatId?: string;
  readonly view3DTargetSeat?: Readonly<SelectedSeat>;
  readonly view3DPreviousSeatId?: string | null;
  readonly view3DNextSeatId?: string | null;
  readonly view3DFocusedSectionId?: string | null;
  /** The 3D view's levels and areas (`venue-3d-places-v1`); absent while the map is up. */
  readonly view3DPlaces?: SeatLayerPickerVenuePlaces;
  /**
   * The section whose rows are open, while `buyerView` is `list` and the list has two
   * steps. Absent on the list of sections, and where both stand side by side.
   */
  readonly listSectionId?: string;
  /** Where the way back from 3D leads, when it is not the map: `list` after a look from a seat of the list. */
  readonly view3DReturnsTo?: string;
  readonly activeFloorId?: string;
  readonly focusedSectionId?: string;
  readonly focusedSection?: SeatLayerPickerSectionSummary;
  readonly colorblindSafe: boolean;
  readonly hideLimitedView: boolean;
  /**
   * The camera is exactly at the whole-venue fit — the ONE state a "−" or
   * "show whole venue" control may dim on. Runtime 0.84.0 and later.
   *
   * PRESENT-ONLY, never `false` as a stand-in: absent means the renderer
   * cannot say, which is not the same answer as "no". A host that read
   * `canZoomOut` alone re-created the dead "−" between the venue fit and the
   * seats rung, so this is the field to dim on when it is there.
   */
  readonly atVenueFit?: boolean;
  /**
   * False only at the zoom ceiling. Runtime 0.84.0 and later, and
   * PRESENT-ONLY for the same reason as `atVenueFit`: an older runtime says
   * nothing here, and "nothing" must not read as "cannot zoom in".
   */
  readonly canZoomIn?: boolean;
  readonly canZoomOut: boolean;
  readonly categoryFilter: readonly string[];
  readonly accessibilityFilter: readonly string[];
  readonly accessNeeds?: readonly SeatLayerPickerAccessNeed[];
  readonly floors: readonly SeatLayerPickerFloorInfo[];
  readonly floorMode?: string;
  readonly floorLabelStyle?: string;
  readonly viewportInsets?: SeatLayerPickerViewportInsets;
}

/**
 * Where a seat is in the map container's own CSS pixels, from
 * `seat-screen-point-v1` — the same `worldToScreen` the web confirm card
 * anchors to. Absent before a renderer is attached and for a seat the chart
 * carries no geometry for, so a card must have a placement that does not need
 * it.
 */
export interface SeatLayerPickerSeatScreenPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * The organizer's real view-from-seat photograph, as the buyer-asset REFERENCE
 * the host resolves over the authenticated transport — never a URL an image
 * view could fetch on its own. `kind` is always `'real'`: with no uploaded
 * photograph the whole field is absent rather than carrying a stand-in.
 */
export interface SeatLayerPickerSeatViewThumb {
  readonly reference: string;
  readonly kind: 'real';
}

/**
 * The seat confidence passport's summary. It describes SUPPLIED evidence and
 * its known limits; it is never a guarantee about the real view.
 */
export interface SeatLayerPickerSeatConfidence {
  readonly headline: string;
  readonly model: string;
  readonly reality: string;
  readonly coverage: string;
  readonly provenance: string;
  readonly freshness: string;
  readonly limitations: readonly string[];
  readonly modeledTarget?: string;
}

/**
 * A selected seat plus everything the 0.80.3 contract lets a shell's own card
 * say about it. Every addition is present-only.
 */
export interface SeatLayerPickerSelectedSeat extends SelectedSeat {
  /** `seat-screen-point-v1`. */
  readonly screenPoint?: SeatLayerPickerSeatScreenPoint;
  /**
   * `table-card-v1`. For a table that is sold as one: how wide and high it is
   * on screen round `screenPoint`, its chairs included.
   */
  readonly screenSize?: Readonly<{ width: number; height: number }>;
  /** `seat-view-thumbnail-v1`. */
  readonly seatViewThumb?: SeatLayerPickerSeatViewThumb;
  /**
   * `seat-view-thumbnail-v1`. Distance from the seat to the stage. Absent on a
   * chart with no stage shape — a bare focal point never justifies the claim.
   */
  readonly sightlineMetres?: number;
  /** `seat-view-thumbnail-v1`. Present only for a seat carrying evidence. */
  readonly seatViewConfidence?: SeatLayerPickerSeatConfidence;
}

/**
 * A rectangle of the map surface the shell's own chrome covers, in the map's
 * CSS pixels — the same frame as the viewport insets. The runtime swallows
 * every pointer sequence that starts inside one, in the capture phase, so a
 * tap on a native disc cannot also reach the map beneath it.
 */
export interface SeatLayerPickerBlockedRegion {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** `picker.frameSeat` options. */
export interface SeatLayerPickerFrameSeatOptions {
  /** Where in the clear band the seat comes to rest, 0..1. Runtime default 0.48. */
  readonly fraction?: number;
  /** Defaults to true; reduced motion snaps regardless. */
  readonly animate?: boolean;
  /**
   * The renderer's camera-gesture count read when the card opened. Passing it
   * back makes a later re-frame answer `dy: 0` once the buyer has moved the
   * map themselves, so the picker never argues with the finger.
   */
  readonly gestures?: number;
}

/**
 * What `picker.frameSeat` did. `dy: 0` is the ordinary answer for a seat
 * already in place, an unknown seat, insets that leave no band, an engine with
 * no pan primitive, and a stale gesture count — never an error.
 */
export interface SeatLayerPickerFrameSeatResult {
  readonly dy: number;
  readonly gestures: number;
}

/** One stop on the accessible-section tour, or `null` when nothing matches. */
export interface SeatLayerPickerAccessibleSectionStep {
  readonly id: string;
  readonly label: string;
  readonly free: number;
  /** 0-based position in the tour. */
  readonly index: number;
  readonly total: number;
}

/** The protocol-2 state contract. It deliberately has no host-only chrome node. */
export interface SeatLayerPickerSnapshot {
  readonly schema: typeof seatLayerPickerSnapshotSchema;
  readonly sessionId: string;
  readonly revision: number;
  readonly event: SeatLayerPickerEventDetails;
  readonly branding: SeatLayerPickerBranding;
  readonly categories: readonly SeatLayerPickerCategory[];
  readonly zones: readonly SeatLayerPickerZone[];
  readonly sections: readonly SeatLayerPickerSectionSummary[];
  readonly generalAdmissionAreas: readonly Readonly<GAArea>[];
  readonly bestAvailableZones: readonly SeatLayerPickerZone[];
  readonly map: SeatLayerPickerMapState;
  readonly selection: readonly Readonly<SeatLayerPickerSelectedSeat>[];
  /**
   * The seats that the open seat card asks about together (`seats-together-v1`);
   * absent while it asks about one. They are in `selection` and in `cartLines`,
   * but none is the buyer's until the card's "Add".
   */
  readonly together?: SeatLayerSeatsTogether;
  readonly selectionValidity?: Readonly<SelectionValidity>;
  readonly maxSelection: number;
  readonly ticketCount: number;
  readonly cartLines: readonly SeatLayerPickerCartLine[];
  readonly cartTotal: number;
  readonly currency: string;
  /**
   * What the cart holds, in the page's words ("1 suite · 12 guests"), to print
   * in the place of `ticketCount`. Absent where the count of tickets says it.
   */
  readonly cartCountText?: string;
  /** Each suite in the selection or the cart (`whole-suites-v1`); absent without one. */
  readonly suites?: readonly SeatLayerPickerSuite[];
  readonly hold: SeatLayerPickerHold;
  readonly accessConfigured: boolean;
  readonly accessStatus: string;
  readonly accessReason?: string;
  /**
   * The event's waiting line as of this snapshot (`waiting-line-v1`), absent
   * on an event without one. It changes between snapshots too: read
   * `controller.getLine()` or `useSeatLayerWaitingLine()` for what it says now.
   */
  readonly line?: SeatLayerWaitingLine;
  /** The ticket offer that runs, or the next one, in the page's words (`ticket-offer-v1`); absent without one. */
  readonly offer?: SeatLayerTicketOffer;
  readonly capabilities: readonly string[];
  readonly raw: JsonValue;
}

export interface SeatLayerPickerReadyInfo extends ReadyInfo {
  readonly snapshot?: SeatLayerPickerSnapshot;
}

export interface SeatLayerSeatView {
  readonly seatId?: string;
  readonly title?: string;
  readonly caption?: string;
  readonly badge?: string;
  readonly real: boolean;
  readonly generated: boolean;
  readonly dragHint?: string;
}

export interface SeatLayerPickerBridgeOptions {
  readonly config?: JsonObject;
}
