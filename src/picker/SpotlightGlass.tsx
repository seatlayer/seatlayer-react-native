import React, { useSyncExternalStore } from 'react';
import {
  AccessibilityInfo, Platform, StyleSheet, View,
  type LayoutChangeEvent, type StyleProp, type ViewStyle,
} from 'react-native';

import { seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerDrawnShape } from './drawnShape';
import { useSeatLayerPickerFocusPoint, type SeatLayerPickerFocusPoints } from './focusPoint';
import { useSeatLayerPickerSpotlightSpan, type SeatLayerPickerSpotlightSpan } from './spotlightSpan';

/**
 * §3.8.1 / §3.8.2 — the map goes behind glass with a hole in it.
 *
 * While a seat card is up the map takes a veil at `opacity.confirmScrimFlat`,
 * or at `opacity.confirmScrim` over a `size.confirmScrimBlur` blur where the
 * host has installed one, cleared to
 * `size.confirmScrimClearRadius` around the tapped seat and reaching full
 * strength at `size.confirmScrimFeatherRadius`. The hole is what makes this a
 * spotlight rather than a curtain: the buyer is being asked about one seat and
 * can still see it. The feather is what stops the hole reading as a drawn
 * circle. Where the card asks about several seats, one wider hole is over all of
 * them, with the same feather.
 *
 * Three rules bind it: it is only drawn where there is a seat to spotlight, it
 * never takes a pointer event, and reduced transparency drops the blur and
 * draws the deeper veil. With no blur behind it, the deeper veil is what sets
 * the card apart from the map, so the plain glass always uses it.
 */

/**
 * How many steps the feather takes from clear to the whole veil where it is drawn in
 * steps. One layer more than this covers most of the map, so each costs a fill of it.
 */
const featherSteps = 11;

/** The map's own size, once it has laid out. */
export interface SeatLayerPickerSpotlightSize {
  readonly width: number;
  readonly height: number;
}

/** The farthest any corner of the surface is from the spotlit seat. */
function reachFrom(point: SeatLayerPickerSpotlightPoint, size: SeatLayerPickerSpotlightSize): number {
  const dx = Math.max(Math.abs(point.x), Math.abs(size.width - point.x));
  const dy = Math.max(Math.abs(point.y), Math.abs(size.height - point.y));
  return Math.ceil(Math.sqrt(dx * dx + dy * dy)) + 1;
}

export interface SeatLayerPickerSpotlightPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * A blur surface the host has installed.
 *
 * React Native has no blur of its own, and `@react-native-community/blur` is a
 * native module the SDK must not hard-depend on: a bundler resolves a
 * `require` statically, so an app without the module could not build. A host
 * that has it installs it here and the glass gains its blur; without it the
 * glass is the plain veil, which is a correct state and not a degraded one.
 */
export type SeatLayerPickerSpotlightBlurComponent = React.ComponentType<{
  readonly blurAmount: number;
  readonly style?: StyleProp<ViewStyle>;
  readonly pointerEvents?: 'none';
}>;

let installedBlur: SeatLayerPickerSpotlightBlurComponent | undefined;

/** Installs (or clears, with `undefined`) the blur the spotlight draws behind. */
export function setSeatLayerPickerSpotlightBlur(
  component: SeatLayerPickerSpotlightBlurComponent | undefined,
): void {
  installedBlur = component;
}

/** What the glass would draw behind, if anything. */
export function seatLayerPickerSpotlightBlur(): SeatLayerPickerSpotlightBlurComponent | undefined {
  return installedBlur;
}

export interface SpotlightGlassProps {
  /** Only with a seat to spotlight: a prompt about no one seat draws nothing. */
  readonly visible: boolean;
  /**
   * Where the seat is, in the map surface's own pixels. Absent on a runtime
   * without `seat-screen-point-v1`: the card then stands over flat glass.
   */
  readonly screenPoint?: SeatLayerPickerSpotlightPoint;
  /**
   * The pan the seat lift has made SINCE that snapshot (§3.8.2).
   *
   * `screenPoint` is computed when the runtime builds a snapshot and
   * `picker.frameSeat` publishes none, so the reported point is where the seat
   * sat before the lift. Cut the hole at the reported point alone and it lands
   * one lift band below the seat — showing its neighbours while the seat itself
   * stays under the blur, measured on device. The lift reports what it has
   * panned and the hole moves by it; the count resets the moment a newer
   * snapshot arrives, whose own points already stand where the map now is.
   */
  readonly anchorDy?: number;
  /**
   * The seat the card asks about, and the page's live points for it
   * (`seat-focus-point-v1`). Once the page has sent a point for this seat since
   * the card opened, the hole is cut there and `screenPoint` and `anchorDy` are
   * not read: the page reports the seat after every camera move, including the
   * ones the shell did not make. Before that, and on a page without the
   * capability, the hole is cut at `screenPoint` plus `anchorDy`.
   */
  readonly seatId?: string;
  readonly focusPoints?: SeatLayerPickerFocusPoints;
  /**
   * Where the hole stands from that seat, and how much wider it is, so that it
   * covers every seat the card asks about. Without it the hole is for one seat.
   */
  readonly span?: SeatLayerPickerSpotlightSpan;
  /** Overrides the platform reading; the store is used when this is absent. */
  readonly reducedTransparency?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}

/** One layer of the glass, ready to draw; exported so a test can read it. */
export interface SeatLayerPickerSpotlightLayer {
  readonly key: string;
  readonly opacity: number;
  readonly rect?: Readonly<{ top?: number; bottom?: number; left?: number; right?: number; width?: number; height?: number }>;
  readonly ring?: Readonly<{ size: number; radius: number; border: number; top: number; left: number }>;
}

/** The two radii of the hole, each `spread` wider than for one seat. */
function holeRadii(spread: number): Readonly<{ clear: number; feather: number }> {
  return {
    clear: seatLayerPickerTokens.size.confirmScrimClearRadius + spread,
    feather: seatLayerPickerTokens.size.confirmScrimFeatherRadius + spread,
  };
}

function isPlaced(point: SeatLayerPickerSpotlightPoint | undefined): point is SeatLayerPickerSpotlightPoint {
  return point !== undefined && Number.isFinite(point.x) && Number.isFinite(point.y);
}

/**
 * Whether this React Native draws a round gradient itself. It does from 0.82,
 * where the renderer that can is the only one left; the web always does.
 */
export function seatLayerPickerDrawsRoundGradient(
  platform: Readonly<{ OS: string; constants?: unknown }> = Platform,
): boolean {
  if (platform.OS === 'web') return true;
  const { reactNativeVersion } = (platform.constants ?? {}) as Readonly<{
    reactNativeVersion?: Readonly<{ major: number; minor: number }>;
  }>;
  if (reactNativeVersion === undefined) return false;
  return reactNativeVersion.major > 0 || reactNativeVersion.minor >= 82;
}

/**
 * The veil as one round gradient: clear over the seat, and at its full strength
 * from the feather to the edges of the map. It is one layer, and has no steps.
 *
 * Both radii are named: React Native reads `circle 88px at 200px 340px` as a
 * gradient of 200 by 340 in the middle of the view.
 */
export function seatLayerPickerSpotlightGradient(
  point: SeatLayerPickerSpotlightPoint | undefined,
  veil: number,
  spread = 0,
): string | undefined {
  const { clear, feather } = holeRadii(spread);
  if (!isPlaced(point) || !(feather > clear)) return undefined;
  const px = (value: number) => `${Math.round(value * 100) / 100}px`;
  const black = (strength: number) => seatLayerPickerColorAlpha('#000000', strength);
  return `radial-gradient(${px(feather)} ${px(feather)} at ${px(point.x)} ${px(point.y)}, ` +
    `${black(0)} ${px(clear)}, ${black(veil)} ${px(feather)})`;
}

/**
 * The veil, as layers that lie over each other.
 *
 * For a React Native without a round gradient the ramp is drawn in steps. Every
 * layer is a ring (a view with a border and a full corner radius IS a ring)
 * that reaches from its own inner radius out past the farthest corner of the
 * map, and is only as strong as its own step. Where layers lie over each other
 * they let through the product of what each lets through, so after each inner
 * edge they make the ramp's strength there, and past the feather the veil.
 *
 * Rings side by side cannot do this: along the edge two of them share, each
 * covers a part of the same pixel, and two parts let more through than the
 * whole, which leaves a thin light line. Here no edge lies on another one.
 *
 * `spread` widens the hole and leaves the feather as wide as it is.
 */
export function seatLayerPickerSpotlightLayers(
  point: SeatLayerPickerSpotlightPoint | undefined,
  veil: number,
  size?: SeatLayerPickerSpotlightSize,
  spread = 0,
): readonly SeatLayerPickerSpotlightLayer[] {
  const { clear, feather } = holeRadii(spread);
  if (!isPlaced(point) || !(feather > clear)) {
    return Object.freeze([Object.freeze({ key: 'flat', opacity: veil, rect: Object.freeze({ top: 0, bottom: 0, left: 0, right: 0 }) })]);
  }
  const measured = size !== undefined && Number.isFinite(size.width) && Number.isFinite(size.height) &&
    size.width > 0 && size.height > 0;
  const reach = measured ? Math.max(feather, reachFrom(point, size)) : feather;
  const layers: SeatLayerPickerSpotlightLayer[] = [];
  let strength = 0;
  for (let index = 0; index <= featherSteps; index += 1) {
    const last = index === featherSteps;
    // Before the surface has a size, for one frame, the rings end with the
    // feather and four rectangles are the veil outside it.
    if (last && !measured) break;
    const inner = last ? feather : clear + (feather - clear) * index / featherSteps;
    // Between two edges the ramp has the strength of the middle between them.
    const next = last ? veil : veil * (index + .5) / featherSteps;
    layers.push(Object.freeze({
      key: last ? 'outer' : `ring-${index}`,
      opacity: 1 - (1 - next) / (1 - strength),
      ring: Object.freeze({ size: reach * 2, radius: reach, border: reach - inner, top: point.y - reach, left: point.x - reach }),
    }));
    strength = next;
  }
  if (!measured) {
    const top = Math.max(0, point.y - feather);
    layers.push(...[
      { key: 'above', opacity: veil, rect: Object.freeze({ top: 0, left: 0, right: 0, height: top }) },
      { key: 'below', opacity: veil, rect: Object.freeze({ bottom: 0, left: 0, right: 0, top: point.y + feather }) },
      { key: 'leading', opacity: veil, rect: Object.freeze({ top, left: 0, width: Math.max(0, point.x - feather), height: feather * 2 }) },
      { key: 'trailing', opacity: veil, rect: Object.freeze({ top, left: point.x + feather, right: 0, height: feather * 2 }) },
    ].map((layer) => Object.freeze(layer)));
  }
  return Object.freeze(layers);
}

/** The veil strength: the deeper one wherever no blur is drawn behind it. */
export function seatLayerPickerSpotlightVeil(flat: boolean): number {
  return flat
    ? seatLayerPickerTokens.opacity.confirmScrimFlat
    : seatLayerPickerTokens.opacity.confirmScrim;
}

/** The veil without a hole, over whatever a card stands on that asks about no seat. */
export const seatLayerPickerCardVeil = seatLayerPickerColorAlpha('#000000', seatLayerPickerSpotlightVeil(true));

/** Where the hole is actually cut: the reported point plus the standing pan. */
export function seatLayerPickerSpotlightAnchor(
  point: SeatLayerPickerSpotlightPoint | undefined,
  anchorDy: number | undefined,
): SeatLayerPickerSpotlightPoint | undefined {
  if (point === undefined) return undefined;
  if (anchorDy === undefined || !Number.isFinite(anchorDy) || anchorDy === 0) return point;
  return Object.freeze({ x: point.x, y: point.y + anchorDy });
}

/**
 * The map's glass while one seat card is up. Never takes a pointer event.
 *
 * @deprecated Internal; goes away in 2.0.
 */
export function SpotlightGlass(props: SpotlightGlassProps): React.ReactElement | null {
  const platform = useSeatLayerPickerReducedTransparency();
  // The veil's layers reach the farthest corner of THIS surface, so the glass
  // has to know how big it is.
  const [size, setSize] = React.useState<SeatLayerPickerSpotlightSize | undefined>(undefined);
  const measure = React.useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    if (!Number.isFinite(width) || !Number.isFinite(height)) return;
    setSize((current) => current !== undefined &&
      Math.abs(current.width - width) < .5 && Math.abs(current.height - height) < .5
      ? current
      : Object.freeze({ height, width }));
  }, []);
  const live = useSeatLayerPickerFocusPoint(props.focusPoints, props.visible ? props.seatId : undefined);
  const reduced = props.reducedTransparency ?? platform;
  const Blur = reduced ? undefined : installedBlur;
  const veil = seatLayerPickerSpotlightVeil(Blur === undefined);
  if (!props.visible) return null;
  const centre = live ?? seatLayerPickerSpotlightAnchor(props.screenPoint, props.anchorDy);
  return <View
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    onLayout={measure}
    pointerEvents="none"
    style={[StyleSheet.absoluteFill, seatLayerPickerDrawnShape, props.style]}
    testID="seatLayerSpotlightGlass"
  >
    {Blur === undefined ? null : <Blur blurAmount={seatLayerPickerTokens.size.confirmScrimBlur} pointerEvents="none" style={StyleSheet.absoluteFill} />}
    {/* Another seat's card has a light of its own, which is there at once. */}
    <SpotlightLight centre={centre} key={props.seatId} size={size} span={props.span} veil={veil} />
  </View>;
}

/** The veil with its hole, which moves and grows with the number of seats asked about. */
function SpotlightLight({ centre, size, span, veil }: Readonly<{
  centre: SeatLayerPickerSpotlightPoint | undefined;
  size: SeatLayerPickerSpotlightSize | undefined;
  span: SeatLayerPickerSpotlightSpan | undefined;
  veil: number;
}>): React.ReactElement {
  const { dx, dy, spread } = useSeatLayerPickerSpotlightSpan(span);
  const middle = centre === undefined ? undefined : { x: centre.x + dx, y: centre.y + dy };
  const gradient = seatLayerPickerDrawsRoundGradient()
    ? seatLayerPickerSpotlightGradient(middle, veil, spread)
    : undefined;
  if (gradient !== undefined) {
    // Under the name it has now and the one it is to have.
    const light = { backgroundImage: gradient, experimental_backgroundImage: gradient } as ViewStyle;
    return <View pointerEvents="none" style={[StyleSheet.absoluteFill, light]} />;
  }
  return <>
    {seatLayerPickerSpotlightLayers(middle, veil, size, spread).map((layer) => layer.ring
      ? <View
        key={layer.key}
        pointerEvents="none"
        style={{
          borderColor: seatLayerPickerColorAlpha('#000000', layer.opacity),
          borderRadius: layer.ring.radius,
          borderWidth: layer.ring.border,
          height: layer.ring.size,
          left: layer.ring.left,
          position: 'absolute',
          top: layer.ring.top,
          width: layer.ring.size,
        }}
      />
      : <View
        key={layer.key}
        pointerEvents="none"
        style={{ backgroundColor: seatLayerPickerColorAlpha('#000000', layer.opacity), position: 'absolute', ...layer.rect }}
      />)}
  </>;
}

interface ReducedTransparencySource {
  isReduceTransparencyEnabled?: () => Promise<boolean>;
  addEventListener(
    event: 'reduceTransparencyChanged',
    listener: (enabled: boolean) => void,
  ): { remove(): void };
}

/**
 * Live reduced-transparency store, mirroring the reduced-motion one: each
 * active subscription refreshes and listens anew, and a platform with no
 * reading of its own stays safely false.
 */
export class SeatLayerPickerReducedTransparencyStore {
  private value = false;
  private readonly listeners = new Set<() => void>();
  private subscription: { remove(): void } | undefined;
  private generation = 0;
  constructor(private readonly source: ReducedTransparencySource) {}
  getSnapshot = (): boolean => this.value;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) this.start();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.stop();
    };
  };
  private start(): void {
    const generation = ++this.generation;
    const apply = (enabled: unknown) => {
      if (typeof enabled !== 'boolean' || generation !== this.generation || this.listeners.size === 0 || this.value === enabled) return;
      this.value = enabled;
      for (const listener of this.listeners) listener();
    };
    try {
      this.subscription = this.source.addEventListener('reduceTransparencyChanged', apply);
    } catch { /* Optional native event surface. */ }
    try {
      void this.source.isReduceTransparencyEnabled?.().then(apply, () => {});
    } catch { /* Legibility detection remains safely false. */ }
  }
  private stop(): void {
    this.generation += 1;
    try { this.subscription?.remove(); } catch { /* Best-effort native cleanup. */ }
    this.subscription = undefined;
  }
}

const reducedTransparencyStore = new SeatLayerPickerReducedTransparencyStore(
  AccessibilityInfo as unknown as ReducedTransparencySource,
);

export function useSeatLayerPickerReducedTransparency(
  store: SeatLayerPickerReducedTransparencyStore = reducedTransparencyStore,
): boolean {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
