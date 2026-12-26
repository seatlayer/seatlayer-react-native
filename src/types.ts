import type { JsonObject, JsonValue } from './json';
export const seatLayerSdkVersion = '0.10.0';
export const seatLayerHostedWebVersion = '1.7.16';
/** @deprecated Production uses the hosted runtime; use seatLayerHostedWebVersion. */
export const seatLayerBundledWebVersion = seatLayerHostedWebVersion;
export const seatLayerMobileOrigin = 'https://cdn.seatlayer.io';
export const seatLayerMobilePageUrl = `${seatLayerMobileOrigin}/seatlayer-js@${seatLayerHostedWebVersion}/mobile.html`;

export interface ProtocolRange {
  min: number;
  max: number;
}

export interface SeatLayerConfiguration {
  /** SeatLayer event key, for example `ev_...`. */
  event: string;
  /** API origin. Defaults to `https://api.seatlayer.io` in the bundle. */
  apiBase?: string;
  /** Publishable `pk_` key for public startup. Never pass a secret key. */
  publicKey?: string;
  /** Opaque buyer session minted by your backend for https://cdn.seatlayer.io. */
  buyerAccessToken?: BuyerAccessToken;
  /** Called only over the native bridge; its token is never put in a URL or event. */
  buyerAccessTokenProvider?: BuyerAccessTokenProvider;
  maxSelection?: number;
  selectedObjects?: string[];
  selectableObjects?: string[] | null;
  /**
   * Whether the free seats left out of `selectableObjects` show as unavailable.
   * They look free otherwise, and a press on one does nothing. Default false.
   * Needs a page that names `unselectable-unavailable-v1`.
   */
  unselectableAsUnavailable?: boolean;
  numberOfPlacesToSelect?: number;
  selectionValidators?: SelectionValidator[];
  /** BCP 47 UI locale. Built-in bundles currently include en, es, de and fr. */
  locale?: string;
  messages?: Record<string, string>;
  /** ISO 4217 display currency. */
  currency?: string;
  colorblindSafe?: boolean;
  initialView?: SeatLayerViewMode;
  /**
   * False: the map page sends SeatLayer no load or error reports. Omitted or
   * true keeps them on. `onChartLoad` is called either way.
   */
  telemetry?: boolean;
  /** Leave false when the app renders its own touch-friendly seat sheet. */
  showsWebSeatTooltip?: boolean;
  /**
   * Native command deadline. Defaults to 15 seconds. A command that can place a
   * hold waits at least 45 seconds, longer than the page waits for the server.
   */
  commandTimeoutMs?: number;
  /** Handshake deadline. Defaults to 45 seconds. */
  handshakeTimeoutMs?: number;
  /** Free-form, non-secret host diagnostics. */
  hostInfo?: Record<string, string>;
}

/**
 * What every SeatLayer page's configuration shares, the event's and a page of
 * its own (the Season's, a run's): where the API is, who may buy, the
 * language and the deadlines. Each page's own configuration adds what only it
 * needs.
 */
export type SeatLayerSurfaceConfiguration = Pick<
  SeatLayerConfiguration,
  | 'apiBase'
  | 'publicKey'
  | 'buyerAccessToken'
  | 'buyerAccessTokenProvider'
  | 'locale'
  | 'colorblindSafe'
  | 'commandTimeoutMs'
  | 'handshakeTimeoutMs'
  | 'hostInfo'
>;

export type BuyerAccessRefreshReason =
  | 'initial'
  | 'expiring'
  | 'expired'
  | 'unauthorized'
  | 'reconnect'
  | 'manual'
  | (string & {});

export interface BuyerAccessToken {
  token: string;
  /** Epoch milliseconds. Omit to refresh reactively. */
  expiresAt?: number;
}

export type BuyerAccessTokenProvider = (context: {
  reason: BuyerAccessRefreshReason;
}) => Promise<BuyerAccessToken> | BuyerAccessToken;

export type BuyerAccessUnavailableReason =
  | 'revoked'
  | 'paused'
  | 'invalid'
  | 'origin_mismatch'
  | 'event_mismatch'
  | 'group_mismatch'
  | 'mode_mismatch'
  | 'channel_denied'
  | 'invalid_scope'
  | 'provider_failed'
  | 'no_token'
  | (string & {});

export interface BuyerAccessExpiredEvent {
  reason: BuyerAccessRefreshReason;
  code?: string;
  refreshed: boolean;
}

export interface BuyerAccessUnavailableEvent {
  reason: BuyerAccessUnavailableReason;
  code?: string;
  status?: number;
  retryable: boolean;
}

export interface SelectedObjectUnavailableEvent {
  labels: string[];
  reason: 'ineligible' | 'taken' | 'exhausted' | (string & {});
  code?: string;
}

export type SeatLayerViewMode =
  | 'flat'
  | 'iso'
  | 'perspective'
  | (string & {});


export type SelectionValidator =
  | { type: 'minimumSelectedPlaces'; minimum: number }
  | { type: 'consecutiveSeats' }
  | { type: 'noOrphanSeats' };

export type SelectionViolation =
  | 'numberOfPlacesToSelect'
  | 'minimumSelectedPlaces'
  | 'consecutiveSeats'
  | 'noOrphanSeats'
  | (string & {});

export interface BundleInfo {
  protocol: ProtocolRange;
  version?: string;
  platform?: string;
  commands: string[];
  events: string[];
  capabilities: string[];
  raw: JsonValue | undefined;
}

export interface ReadyInfo {
  protocolRevision: number;
  mode?: string;
  platform?: string;
  eventKey?: string;
  /** Milliseconds from arming the native handshake to the runtime's `hello`. */
  timeToHelloMs?: number;
  /** Milliseconds from arming the native handshake to `sys.ready`. */
  timeToReadyMs?: number;
  raw: JsonValue | undefined;
}

/**
 * A price that a ticket offer sets (`ticket-offer-v1`). It is there only while
 * an offer sets the price.
 */
export interface SeatLayerPriceOffer {
  /** "Early bird"; null where the organizer gave it no name. */
  readonly name: string | null;
  /** Whether the organizer calls it an early bird, which has its own mark. */
  readonly earlyBird: boolean;
  /**
   * The price before the offer, to strike through beside the price now. Null
   * where it was not higher, and on a category whose ticket types alone are on
   * offer: each of those has its own.
   */
  readonly previousPrice: number | null;
}

export interface CategoryTier {
  id: string;
  name: string;
  price: number;
  currency?: string;
  restriction?: string | (string & {});
  buyerMessage?: string;
  /**
   * The ticket offer that sets `price`. Known on the types of a snapshot's
   * category; a selected seat's own types never have it.
   */
  onOffer?: Readonly<SeatLayerPriceOffer>;
}

export interface SeatCommercialAttributes {
  restrictedView?: boolean;
  obstructedView?: boolean;
  premium?: boolean;
  note?: string;
}

export interface SelectedSeat {
  id: string;
  /** Stable inventory identity. Use this for booking. */
  label: string;
  /** Buyer-facing label. Do not use as inventory identity. */
  displayLabel?: string;
  categoryKey?: string;
  price?: number;
  tiers?: CategoryTier[];
  tierId?: string;
  commercial?: SeatCommercialAttributes;
  displayType?: string;
  rowType?: string;
  objectId?: string;
  objectType?: string | (string & {});
  sectionLabel?: string;
  rowLabel?: string;
  seatNumber?: string;
  /** The seat's level, on a chart with two or more. Set even where it has no name. */
  floorId?: string;
  /** The level's own name ("Stalls"); absent where it has none. Display only. */
  levelName?: string;
  currency?: string;
  quantity?: number;
  bookingMode?: string | (string & {});
  capacity?: number;
  minOccupancy?: number;
  maxOccupancy?: number;
  accessibility?: string[];
  wheelchairSpaceType?: string | (string & {});
  /** Whether the seat is at an aisle: the end of its row, or beside a way through it. */
  aisle?: boolean;
  /** How a booth stands, by its open sides: `inline`, `corner`, `peninsula` or `island`. */
  boothType?: string | (string & {});
  /** The way in to this seat ("Door 4"), in the organizer's own words. */
  entrance?: string;
  /**
   * What the runtime says the seat's inventory state is.
   *
   * Present-only, and the chrome must treat an absent value as "available":
   * a build that cannot answer is not a build reporting every seat as sold.
   */
  status?: string | (string & {});
  /** The suite this seat is one of, where the event sells its section as one. */
  suite?: SeatSuite;
  /** Set on a seat that its holder sells on, with the seats that go with it. */
  resale?: SeatResale;
}

/**
 * What a seat that its holder sells on is sold with. Seats that a holder put up
 * together are bought together: the page chooses and gives back all of them.
 */
export interface SeatResale {
  /** The seats that go together, this one among them; one id for a seat sold on its own. */
  readonly seatIds: readonly string[];
}

/** A section an event sells as one: all of its seats go to one buyer. */
export interface SeatSuite {
  readonly id: string;
  /** "Suite 4". Display only. */
  readonly name: string;
  /** How many seats it has. */
  readonly seats: number;
}

export interface SelectionValidity {
  isValid: boolean;
  count: number;
  required: number;
  remaining: number;
  seats: SelectedSeat[];
  violations: SelectionViolation[];
}

export interface HoldLineItem {
  label: string;
  objectId?: string;
  objectType?: string;
  categoryKey?: string;
  tierId?: string;
  unitPrice?: number;
  currency?: string;
  quantity?: number;
}

export interface HoldResult {
  holdId: string;
  /** Milliseconds since Unix epoch. */
  expiresAt: number;
  seats?: SelectedSeat[];
  items?: HoldLineItem[];
}

export interface BestAvailableResult extends HoldResult {
  labels: string[];
}

export interface GAArea {
  id: string;
  label?: string;
  /** What the buyer reads: the area's own name and kind, where the organizer gave them. */
  displayLabel?: string;
  displayType?: string;
  /** The way in to the area ("Door 4"), or to its section. */
  entrance?: string;
  capacity?: number;
  available?: number;
  categoryKey?: string;
  price?: number;
  currency?: string;
  tiers?: CategoryTier[];
  /**
   * How a standing area is sold when it is one box for one party: `whole` takes
   * all its places, `variable` a party from `minOccupancy` to `maxOccupancy`.
   * Omitted for an area sold per person.
   */
  bookingMode?: string | (string & {});
  minOccupancy?: number;
  maxOccupancy?: number;
  /** The area's wheelchair places, and how many of them are free. */
  wheelchairPlaces?: number;
  wheelchairAvailable?: number;
}

export interface FloorInfo {
  id: string;
  label?: string;
  name?: string;
  level?: number;
}

export interface SeatHoverDetails {
  seatId?: string;
  label?: string;
  displayLabel?: string;
  categoryKey?: string;
  price?: number;
  status?: string;
}

export interface HoldConflict {
  label?: string;
  status?: string;
}

export interface BridgeErrorDetails {
  code: string;
  message: string;
  retryable?: boolean;
  conflicts?: HoldConflict[];
  meta?: JsonObject;
  /** One sentence the page wrote for the buyer, in the page's language. */
  buyerMessage?: string;
}

export interface UnknownEvent {
  name: string;
  payload: JsonValue | undefined;
}

export interface SeatLayerEventMap {
  ready: ReadyInfo;
  selectionChanged: SelectedSeat[];
  holdChanged: HoldResult;
  holdRestored: HoldResult;
  holdExpired: undefined;
  checkout: JsonValue | undefined;
  error: import('./errors').SeatLayerError;
  hint: string | undefined;
  gaClick: GAArea;
  seatHover: SeatHoverDetails | undefined;
  deckTap: string;
  selectionValidityChanged: SelectionValidity;
  selectionValid: SelectedSeat[];
  selectionInvalid: SelectionValidity;
  selectionLimit: number;
  accessExpired: BuyerAccessExpiredEvent;
  accessUnavailable: BuyerAccessUnavailableEvent;
  selectedObjectsUnavailable: SelectedObjectUnavailableEvent;
  unknownEvent: UnknownEvent;
}
