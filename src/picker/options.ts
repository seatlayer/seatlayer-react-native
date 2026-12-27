import { seatLayerPickerTokens } from './tokens.g';
import type { SeatLayerPickerMoneyFormatter } from './format';
import { resolveSeatLayerHostPrices, type SeatLayerHostPrices } from './hostPricing';
import {
  resolveSeatLayerSeatCardOptions, type SeatLayerResolvedSeatCardOptions, type SeatLayerSeatCardOptions,
} from './seatCardOptions';

export type { SeatLayerPickerMoneyFormatter } from './format';

export type SeatLayerPickerLayoutMode = 'adaptive' | 'phone' | 'wide' | (string & {});
export type SeatLayerPickerResolvedLayoutMode = 'phone' | 'wide';
type SeatLayerPickerKnownLayoutMode = 'adaptive' | SeatLayerPickerResolvedLayoutMode;

/**
 * The app's own prices and money writing, both for display: the hold is priced
 * by the server.
 */
export interface SeatLayerPickerPricing extends SeatLayerHostPrices {
  readonly formatter?: SeatLayerPickerMoneyFormatter;
}

/** Visibility choices for the ready-made composition only. */
export interface SeatLayerPickerChromeOptions {
  readonly header?: boolean;
  readonly priceLegend?: boolean;
  /**
   * The level button in the map's lower corner, on a venue with levels. It
   * names the level the map shows and opens the list of them. It is drawn only
   * where the level strip is not.
   */
  readonly floorSelector?: boolean;
  /**
   * The strip of levels. Auto: in the side panel of the wide layout, and not on
   * a phone, which has the level button instead. `true` puts it across the top
   * of the phone's map too; `false` draws it on neither.
   */
  readonly floorStrip?: boolean;
  /**
   * The list of the venue's sections in the side panel of the wide layout.
   * Default false: a buyer reaches a section on the map. While a screen reader
   * is on the list is drawn anyway, as it is the way to reach a section then.
   */
  readonly sectionNavigator?: boolean;
  readonly mapControls?: boolean;
  /** Auto: wide only. */
  readonly overview?: boolean | null;
  /** Auto: shown. The phone has "+" alone, the wide layout "+" and "-". */
  readonly zoom?: boolean | null;
  /** Auto: wide only. */
  readonly colorblind?: boolean | null;
  readonly fit?: boolean;
  readonly map3D?: boolean;
  readonly accessibility?: boolean;
  readonly cartSheet?: boolean;
  /**
   * Whether the rung-2 section dock bar renders. **Default false on EVERY
   * width** (§3.6): pinch-out past the melt point and
   * the single stepped `−` control already walk a buyer back to the venue, so
   * the prev/next arrows only bought a two-tap version of a gesture the finger
   * does better, and the per-section "N seats left" is gone from the phone.
   *
   * A host that wants the bar sets this to `true` on any width; it also stays
   * mountable standalone as `SeatLayerDockBar`.
   */
  readonly showDockBar?: boolean | null;
  /**
   * @deprecated Use `showDockBar`. Retained as an alias so an existing host
   * keeps compiling; it no longer resolves wide-on, because the bar is now off
   * by default on every width. `showDockBar` wins when both are set.
   */
  readonly dock?: boolean | null;
  /**
   * Auto: off on the phone, on in the wide layout (§3.13.8). The phone gives
   * the buyer ONE timer, the header's countdown; a card arriving over the map
   * inside the last minute is a second decision at the worst moment.
   *
   * RESERVED. No prompt is drawn on any layout yet — the option is resolved
   * and carried so a host that sets it does not have to change when the wide
   * prompt lands, and so the phone's answer (never) is already written down.
   */
  readonly showExtendHoldPrompt?: boolean | null;
  readonly confirmCard?: boolean;
  readonly venue3D?: boolean;
  readonly seatViewChrome?: boolean;
  readonly holdPill?: boolean;
  readonly systemBars?: boolean;
}

/** How fingers move the 3D venue. */
export type SeatLayer3DTouchNavigation = 'map' | 'classic';

/**
 * What the picker opens on: `chart` is the view the chart's author chose
 * ("Opens in", under Venue look in the Designer), `map` the seat map,
 * `venue3d` the venue in 3D, and `list` the list of sections, rows and seats.
 */
export type SeatLayerInitialBuyerView = 'chart' | 'map' | 'venue3d' | 'list';

/** Session behaviour owned by the ready-made picker. */
export interface SeatLayerPickerBehaviorOptions {
  readonly readOnly?: boolean;
  readonly confirmSelection?: boolean;
  readonly enableBestAvailable?: boolean;
  readonly enable3D?: boolean;
  /**
   * Whether the Map | 3D | List control offers the list. Default true. Set it to
   * false for a picker with only the map and 3D; `initialBuyerView: 'list'` then
   * opens the map. `controller.setBuyerView('list')` still opens the list, and the
   * control names it for as long as it is up.
   */
  readonly enableList?: boolean;
  /**
   * What the picker opens on. Default `chart`. The buyer can always go to the
   * map. Where 3D cannot be shown the map stays, as it does on a runtime without
   * `first-view-v1`, or for `list` without `first-view-list-v1`.
   */
  readonly initialBuyerView?: SeatLayerInitialBuyerView;
  /**
   * From how many seats on a chart opens in 3D whose author left "Opens in" on
   * Automatic. Standing places are not counted. Left out, such a chart opens in
   * the map. It decides only while `initialBuyerView` is `'chart'`. Needs a page
   * that names `first-view-by-size-v1`; an older one opens the map.
   */
  readonly open3DFromSeats?: number;
  readonly enableSeatView?: boolean;
  readonly holdTtlMs?: number;
  readonly initialHoldId?: string;
  readonly max3DSeats?: number;
  /** Whether the 3D venue draws its standing crowd. Default true. */
  readonly enable3DCrowd?: boolean;
  /**
   * Whether the venue in 3D is made ready while the buyer looks at the map, so
   * that a press on 3D shows it at once. Default true. It begins a few seconds
   * after the last touch on the map, never while seats are held, and downloads
   * about 330 kB the first time, also for a buyer who never opens 3D. `false`
   * waits for the press, as a page without `prepare-3d-v1` always does.
   */
  readonly prepare3D?: boolean;
  /**
   * Whether a picker that opened in 3D goes back to the map on a device that
   * draws 3D too slowly: fewer than 8 pictures in each of the first 3 seconds of
   * movement. Default false. A buyer who chose a seat there, or pressed 3D,
   * stays in it. A message says that 3D is slow either way, once. Needs a page
   * that names `leave-slow-3d-v1`; an older one does nothing.
   */
  readonly leaveSlow3D?: boolean;
  /**
   * How fingers move the 3D venue. Omitted takes the runtime's default, `map`:
   * one finger moves the view, a pinch zooms, a two-finger twist turns the
   * venue and a two-finger drag tilts it. `classic` keeps the earlier gestures
   * and draws the Rotate / Move control they need.
   */
  readonly touchNavigation3D?: SeatLayer3DTouchNavigation;
  readonly hideEventDetails?: boolean;
  readonly panelInitiallyCollapsed?: boolean;
  readonly persistColorblindPreference?: boolean;
  readonly refreshOnResume?: boolean;
  readonly announceHoldLapse?: boolean;
  /**
   * "You're all set" is the SDK's to tell by default (= web). A host with its
   * own confirmation screen sets it false; the sale is still known through
   * `onBooked`, only the telling is the host's (§3.13).
   */
  readonly showBookedOverlay?: boolean;
  /**
   * The event's name before the runtime reports one, so the header does not
   * swap its title a second after opening (§4.7). It is never sent to the
   * runtime: the runtime's own name wins the moment it arrives.
   */
  readonly eventName?: string;
  readonly haptics?: boolean;
  /**
   * The header's hold countdown (§3.1). It is drawn for as long as a live hold
   * exists, whoever owns it — a host that draws its own clock sets this false
   * so the buyer is not given two. Composes with `chrome.holdPill`: the pill is
   * drawn only where BOTH are on.
   */
  readonly showHoldPill?: boolean;
  /**
   * Whether buyers may ask the organizer for a suite that shows no price
   * (`suite-ask-v1`). Without it a press on such a suite does nothing.
   *
   * Auto (null): on in the ready-made layout, unless `chrome.confirmCard` is
   * off, and off in a layout of your own. `true` tells the page that your
   * layout draws the card: `SeatLayerSuiteRequestCard`, or your own from the
   * controller's `getSuiteRequest`. Read when the page starts. A read-only
   * picker never asks.
   */
  readonly suiteRequests?: boolean | null;
}

/** Typed options for the ready-made layout; themes, styles, wording and configuration stay top-level. */
export interface SeatLayerPickerOptions extends SeatLayerPickerBehaviorOptions {
  readonly layout?: SeatLayerPickerLayoutMode;
  readonly chrome?: SeatLayerPickerChromeOptions;
  /** BCP 47 language tags offered by the runtime language control. */
  readonly languages?: readonly string[];
  /** The app's own prices and money writing. A new value reaches the open map. */
  readonly pricing?: SeatLayerPickerPricing;
  /** What the seat card shows, and your own words on it. It shows everything it knows by default. */
  readonly seatCard?: SeatLayerSeatCardOptions;
}

export interface SeatLayerPickerResolvedChromeOptions {
  readonly header: boolean;
  readonly priceLegend: boolean;
  readonly floorSelector: boolean;
  readonly floorStrip: boolean;
  readonly sectionNavigator: boolean;
  readonly mapControls: boolean;
  readonly overview: boolean;
  readonly zoom: boolean;
  readonly colorblind: boolean;
  readonly fit: boolean;
  readonly map3D: boolean;
  readonly accessibility: boolean;
  readonly cartSheet: boolean;
  readonly showDockBar: boolean;
  /** @deprecated Reads `showDockBar`; both names resolve to the same answer. */
  readonly dock: boolean;
  readonly showExtendHoldPrompt: boolean;
  readonly confirmCard: boolean;
  readonly venue3D: boolean;
  readonly seatViewChrome: boolean;
  readonly holdPill: boolean;
  readonly systemBars: boolean;
}

export interface SeatLayerPickerResolvedOptions {
  readonly layout: SeatLayerPickerKnownLayoutMode;
  readonly resolvedLayout: SeatLayerPickerResolvedLayoutMode;
  readonly chrome: SeatLayerPickerResolvedChromeOptions;
  readonly readOnly: boolean;
  readonly confirmSelection: boolean;
  readonly enableBestAvailable: boolean;
  readonly enable3D: boolean;
  readonly enableList: boolean;
  readonly initialBuyerView: SeatLayerInitialBuyerView;
  readonly enableSeatView: boolean;
  readonly holdTtlMs?: number;
  readonly initialHoldId?: string;
  readonly max3DSeats?: number;
  readonly open3DFromSeats?: number;
  readonly enable3DCrowd: boolean;
  readonly prepare3D: boolean;
  readonly leaveSlow3D: boolean;
  readonly touchNavigation3D?: SeatLayer3DTouchNavigation;
  readonly hideEventDetails: boolean;
  readonly panelInitiallyCollapsed: boolean;
  readonly persistColorblindPreference: boolean;
  readonly refreshOnResume: boolean;
  readonly showHoldPill: boolean;
  readonly announceHoldLapse: boolean;
  readonly showBookedOverlay: boolean;
  readonly eventName?: string;
  readonly haptics: boolean;
  readonly suiteRequests: boolean | null;
  readonly languages: readonly string[];
  readonly pricing?: SeatLayerPickerPricing;
  readonly seatCard: SeatLayerResolvedSeatCardOptions;
}

/** Runtime-owned boot projection, distinct from the controller handshake wrapper. */
export type SeatLayerPickerRuntimeConfig = Readonly<{
  readonly holdTtlMs?: number;
  readonly initialHoldId?: string;
  readonly readOnly: boolean;
  readonly confirmSelection: boolean;
  readonly enableBestAvailable: boolean;
  readonly enable3D: boolean;
  /** Only where the app switched the list off. */
  readonly enableList?: false;
  /** Left out where the app switched 3D off. */
  readonly initialBuyerView?: SeatLayerInitialBuyerView;
  readonly enableSeatView: boolean;
  readonly max3DSeats?: number;
  readonly open3DFromSeats?: number;
  readonly enable3DCrowd?: false;
  readonly prepare3D?: true;
  readonly leaveSlow3D?: true;
  readonly touchNavigation3D?: SeatLayer3DTouchNavigation;
  readonly hideEventDetails: boolean;
  readonly panelCollapsed: boolean;
  /** Left out where the app did not switch it on; the ready-made layout asks by itself. */
  readonly askForSuites?: true;
  readonly languages?: string[];
}>;

function ownData(source: unknown, key: string): unknown {
  try {
    if (typeof source !== 'object' || source === null || Array.isArray(source)) return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    return descriptor?.enumerable && 'value' in descriptor ? descriptor.value : undefined;
  } catch {
    return undefined;
  }
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function autoBoolean(value: unknown, phone: boolean): boolean {
  return typeof value === 'boolean' ? value : !phone;
}

function booleanOrAuto(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

/** `showDockBar`, then the deprecated `dock` alias, then off. */
function dockBar(input: unknown): boolean {
  const preferred = ownData(input, 'showDockBar');
  if (typeof preferred === 'boolean') return preferred;
  return booleanOr(ownData(input, 'dock'), false);
}

function validDuration(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}

function validSeatLimit(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}

function touchNavigation(value: unknown): SeatLayer3DTouchNavigation | undefined {
  return value === 'map' || value === 'classic' ? value : undefined;
}

function initialBuyerView(value: unknown, enableList: boolean): SeatLayerInitialBuyerView {
  if (value === 'list' && !enableList) return 'map';
  return value === 'map' || value === 'venue3d' || value === 'list' ? value : 'chart';
}

function validEventName(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const name = value.trim();
  return name && name.length <= 200 ? name : undefined;
}

function validInitialHold(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function safeOwnStrings(value: unknown, maximum = 64): readonly string[] {
  if (!Array.isArray(value)) return Object.freeze([]);
  try {
    const length = Object.getOwnPropertyDescriptor(value, 'length')?.value;
    if (typeof length !== 'number' || !Number.isSafeInteger(length) || length < 0 || length > maximum) {
      return Object.freeze([]);
    }
    const output: string[] = [];
    const seen = new Set<string>();
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      const entry = descriptor && 'value' in descriptor ? descriptor.value : undefined;
      if (typeof entry !== 'string') continue;
      const normalized = entry.trim();
      const key = normalized.toLocaleLowerCase();
      if (!normalized || normalized.length > 128 || seen.has(key)) continue;
      seen.add(key);
      output.push(normalized);
    }
    return Object.freeze(output);
  } catch {
    return Object.freeze([]);
  }
}

/** Snapshots a safe own-data formatter without allowing accessors into render paths. */
export function resolveSeatLayerPickerPricing(input: SeatLayerPickerPricing | unknown): SeatLayerPickerPricing | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const formatter = ownData(input, 'formatter');
  const prices = resolveSeatLayerHostPrices(input);
  if (typeof formatter !== 'function') return prices;
  return Object.freeze({ ...prices, formatter: formatter as SeatLayerPickerMoneyFormatter });
}

function knownLayout(value: unknown): SeatLayerPickerKnownLayoutMode {
  return value === 'phone' || value === 'wide' || value === 'adaptive' ? value : 'adaptive';
}

/** A window whose shorter side is below this is a phone, however it is held. */
export const seatLayerPickerTabletShortestSide = 600;

/**
 * Resolves an explicit layout, otherwise the generated wide threshold.
 *
 * `shortestSide` is the window's shorter side. With it, a phone held sideways
 * keeps the phone layout although its width passes the threshold.
 */
export function resolveSeatLayerPickerLayoutMode(
  mode: SeatLayerPickerLayoutMode | unknown = 'adaptive',
  width?: number,
  shortestSide?: number,
): SeatLayerPickerResolvedLayoutMode {
  const requested = knownLayout(mode);
  if (requested === 'phone' || requested === 'wide') return requested;
  if (typeof width !== 'number' || !Number.isFinite(width) || width < 0) return 'phone';
  if (width < seatLayerPickerTokens.size.phoneBreakpoint) return 'phone';
  if (typeof shortestSide === 'number' && shortestSide < seatLayerPickerTabletShortestSide) return 'phone';
  return width >= seatLayerPickerTokens.size.wideBreakpoint ? 'wide' : 'phone';
}

/** Resolves only supported modes; unknown future strings remain safely adaptive. */
export function resolveSeatLayerPickerChromeOptions(
  input: SeatLayerPickerChromeOptions | unknown = {},
  layout: SeatLayerPickerResolvedLayoutMode = 'phone',
): SeatLayerPickerResolvedChromeOptions {
  const phone = layout === 'phone';
  const floorSelector = booleanOr(ownData(input, 'floorSelector'), true);
  return Object.freeze({
    header: booleanOr(ownData(input, 'header'), true),
    priceLegend: booleanOr(ownData(input, 'priceLegend'), true),
    floorSelector,
    // A phone without the level button keeps the strip: a venue with levels
    // always has a way to change them.
    floorStrip: booleanOr(ownData(input, 'floorStrip'), !phone || !floorSelector),
    sectionNavigator: booleanOr(ownData(input, 'sectionNavigator'), false),
    mapControls: booleanOr(ownData(input, 'mapControls'), true),
    overview: autoBoolean(ownData(input, 'overview'), phone),
    zoom: booleanOr(ownData(input, 'zoom'), true),
    colorblind: autoBoolean(ownData(input, 'colorblind'), phone),
    fit: booleanOr(ownData(input, 'fit'), true),
    map3D: booleanOr(ownData(input, 'map3D'), true),
    accessibility: booleanOr(ownData(input, 'accessibility'), true),
    cartSheet: booleanOr(ownData(input, 'cartSheet'), true),
    // The bar is opt-in on every width now, so neither name is layout-aware.
    // `showDockBar` wins; the deprecated `dock` still answers for an older host.
    showDockBar: dockBar(input),
    dock: dockBar(input),
    showExtendHoldPrompt: autoBoolean(ownData(input, 'showExtendHoldPrompt'), phone),
    confirmCard: booleanOr(ownData(input, 'confirmCard'), true),
    venue3D: booleanOr(ownData(input, 'venue3D'), true),
    seatViewChrome: booleanOr(ownData(input, 'seatViewChrome'), true),
    holdPill: booleanOr(ownData(input, 'holdPill'), true),
    systemBars: booleanOr(ownData(input, 'systemBars'), true),
  });
}

/** Normalizes untrusted options into a frozen, ready-made composition contract. */
export function resolveSeatLayerPickerOptions(
  input: SeatLayerPickerOptions | unknown = {},
  width?: number,
  shortestSide?: number,
): SeatLayerPickerResolvedOptions {
  const layout = knownLayout(ownData(input, 'layout'));
  const resolvedLayout = resolveSeatLayerPickerLayoutMode(layout, width, shortestSide);
  const chrome = resolveSeatLayerPickerChromeOptions(ownData(input, 'chrome'), resolvedLayout);
  const enableList = booleanOr(ownData(input, 'enableList'), true);
  const resolved = {
    layout,
    resolvedLayout,
    chrome,
    readOnly: booleanOr(ownData(input, 'readOnly'), false),
    confirmSelection: booleanOr(ownData(input, 'confirmSelection'), true),
    enableBestAvailable: booleanOr(ownData(input, 'enableBestAvailable'), true),
    enable3D: booleanOr(ownData(input, 'enable3D'), true),
    enableList,
    initialBuyerView: initialBuyerView(ownData(input, 'initialBuyerView'), enableList),
    enableSeatView: booleanOr(ownData(input, 'enableSeatView'), true),
    holdTtlMs: validDuration(ownData(input, 'holdTtlMs')),
    initialHoldId: validInitialHold(ownData(input, 'initialHoldId')),
    max3DSeats: validSeatLimit(ownData(input, 'max3DSeats')),
    open3DFromSeats: validSeatLimit(ownData(input, 'open3DFromSeats')),
    enable3DCrowd: booleanOr(ownData(input, 'enable3DCrowd'), true),
    prepare3D: booleanOr(ownData(input, 'prepare3D'), true),
    leaveSlow3D: booleanOr(ownData(input, 'leaveSlow3D'), false),
    touchNavigation3D: touchNavigation(ownData(input, 'touchNavigation3D')),
    hideEventDetails: booleanOr(ownData(input, 'hideEventDetails'), false),
    panelInitiallyCollapsed: booleanOr(ownData(input, 'panelInitiallyCollapsed'), true),
    persistColorblindPreference: booleanOr(ownData(input, 'persistColorblindPreference'), true),
    refreshOnResume: booleanOr(ownData(input, 'refreshOnResume'), true),
    showHoldPill: booleanOr(ownData(input, 'showHoldPill'), true),
    announceHoldLapse: booleanOr(ownData(input, 'announceHoldLapse'), true),
    showBookedOverlay: booleanOr(ownData(input, 'showBookedOverlay'), true),
    eventName: validEventName(ownData(input, 'eventName')),
    haptics: booleanOr(ownData(input, 'haptics'), true),
    suiteRequests: booleanOrAuto(ownData(input, 'suiteRequests')),
    languages: safeOwnStrings(ownData(input, 'languages')),
    pricing: resolveSeatLayerPickerPricing(ownData(input, 'pricing')),
    seatCard: resolveSeatLayerSeatCardOptions(ownData(input, 'seatCard')),
  } satisfies SeatLayerPickerResolvedOptions;
  return Object.freeze(resolved);
}

/** Resolves `suiteRequests` for a map in the ready-made layout, or in one of the app's own. */
export function seatLayerPickerAsksForSuites(
  options: Readonly<{
    readonly readOnly: boolean;
    readonly suiteRequests: boolean | null;
    readonly chrome: Readonly<{ readonly confirmCard: boolean }>;
  }>,
  readyMade: boolean,
): boolean {
  return !options.readOnly && (options.suiteRequests ?? (readyMade && options.chrome.confirmCard));
}

/** The runtime receives only boot-owned fields, never native composition preferences. */
export function seatLayerPickerBridgeConfigFromOptions(
  options: SeatLayerPickerResolvedOptions | SeatLayerPickerOptions | unknown,
): SeatLayerPickerRuntimeConfig {
  const resolved = resolveSeatLayerPickerOptions(options);
  return Object.freeze({
    ...(resolved.holdTtlMs === undefined ? {} : { holdTtlMs: resolved.holdTtlMs }),
    ...(resolved.initialHoldId === undefined ? {} : { initialHoldId: resolved.initialHoldId }),
    readOnly: resolved.readOnly,
    confirmSelection: resolved.confirmSelection,
    enableBestAvailable: resolved.enableBestAvailable,
    enable3D: resolved.enable3D,
    ...(resolved.enableList ? {} : { enableList: false as const }),
    ...(resolved.enable3D || resolved.initialBuyerView === 'list'
      ? { initialBuyerView: resolved.initialBuyerView } : {}),
    enableSeatView: resolved.enableSeatView,
    ...(resolved.max3DSeats === undefined ? {} : { max3DSeats: resolved.max3DSeats }),
    ...(resolved.enable3D && resolved.open3DFromSeats !== undefined ? { open3DFromSeats: resolved.open3DFromSeats } : {}),
    ...(resolved.enable3DCrowd ? {} : { enable3DCrowd: false as const }),
    ...(resolved.enable3D && resolved.prepare3D ? { prepare3D: true as const } : {}),
    ...(resolved.enable3D && resolved.leaveSlow3D ? { leaveSlow3D: true as const } : {}),
    ...(resolved.touchNavigation3D === undefined ? {} : { touchNavigation3D: resolved.touchNavigation3D }),
    hideEventDetails: resolved.hideEventDetails,
    panelCollapsed: resolved.panelInitiallyCollapsed,
    ...(seatLayerPickerAsksForSuites(resolved, false) ? { askForSuites: true as const } : {}),
    ...(resolved.languages.length === 0 ? {} : { languages: [...resolved.languages] }),
  });
}
