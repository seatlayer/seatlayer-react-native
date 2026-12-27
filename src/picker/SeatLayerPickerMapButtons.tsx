import React, { useMemo, useRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { focusedPickerSection, usePickerSingleFlight } from './pickerNavigation';
import {
  seatLayerPickerMapCanStepOut,
  SeatLayerMapControlButtonView,
  SeatLayerPickerBackIcon,
  SeatLayerPickerFocusCornersIcon,
  SeatLayerPickerMinusIcon,
  SeatLayerPickerPlusIcon,
  SeatLayerPickerViewModeControlView,
} from './SeatLayerMapControls';
import {
  seatLayerPickerViewOf,
  seatLayerPickerViewsBesideTheMap,
  type SeatLayerPickerView,
} from './buyerViews';
import { seatLayerPickerMapPlateMark } from './mapPlate';
import { useSeatLayerPickerScope, type SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import { resolveSeatLayerPickerStyles, type SeatLayerPickerStyles } from './styles';
import { supportsSeatLayerPickerSurface } from './surfaces';

/**
 * Host-composed map chrome. The host owns placement, so it also owns the §2.4
 * blocked region: wrap these in `SeatLayerPickerBlockedRegionView` where they
 * stand over the map. The SDK's own `SeatLayerMapControls` registers its own.
 */
type StandaloneSlots = Pick<SeatLayerPickerStyles,
  'mapControlButton' | 'mapControlLabel' | 'mapControlsContainer'>;

export interface SeatLayerPickerMapControlButtonProps {
  readonly label?: string;
  readonly slots?: StandaloneSlots;
  readonly style?: StyleProp<ViewStyle>;
}

export interface SeatLayerPickerViewModeControlProps extends Omit<SeatLayerPickerMapControlButtonProps, 'label'> {
  /** False leaves the list out. Default true. */
  readonly enableList?: boolean;
  readonly onLayout?: (width: number) => void;
}

type MapAction = 'overview' | 'wholeVenue' | 'zoomIn' | 'zoomOut' | 'fit' | 'toggleView' | 'navigation' | 'colorblind';

function supports(
  scope: SeatLayerPickerScopeValue,
  capability: string | undefined,
  command: string,
): boolean {
  return supportsSeatLayerPickerSurface(
    scope.controller,
    ['native-chrome-contract-v1', ...(capability ? [capability] : [])],
    [command],
  );
}

function actionAvailable(scope: SeatLayerPickerScopeValue, action: MapAction): boolean {
  const snapshot = scope.snapshot;
  if (!snapshot) return false;
  const map = snapshot.map;
  if (action === 'overview') {
    return map.buyerView === 'map' && focusedPickerSection(snapshot) !== undefined &&
      supports(scope, undefined, 'picker.overview');
  }
  // The whole-venue disc is not the back-to-overview control: it is the last
  // rung of the ladder on its own, reached from any depth, so it never waits
  // for a framed section.
  if (action === 'wholeVenue') {
    return map.buyerView === 'map' && supports(scope, undefined, 'picker.overview');
  }
  if (action === 'zoomIn') return map.buyerView === 'map' && supports(scope, 'zoom', 'picker.zoomIn');
  if (action === 'zoomOut') return map.buyerView === 'map' && supports(scope, 'zoom', 'picker.zoomOut');
  if (action === 'fit') return map.buyerView === 'map' && supports(scope, 'zoom', 'picker.zoomToFit');
  if (action === 'toggleView') {
    return (map.buyerView === 'map' || map.buyerView === 'venue3d') &&
      snapshot.capabilities.includes('venue3d') && supports(scope, 'venue-3d-v1', 'picker.setBuyerView');
  }
  if (action === 'navigation') {
    return scope.bridgeConfig?.touchNavigation3D === 'classic' &&
      map.buyerView === 'venue3d' && snapshot.capabilities.includes('venue3d') &&
      supports(scope, 'venue-3d-controls-v1', 'picker.setVenue3DNavigationMode');
  }
  return map.buyerView === 'map' && supports(scope, 'colorblind-safe', 'picker.setColorblindSafe');
}

async function dispatchMapAction(scope: SeatLayerPickerScopeValue, action: MapAction): Promise<void> {
  const controller = scope.controller;
  const live = controller.getSnapshot();
  const current = { ...scope, snapshot: live } as SeatLayerPickerScopeValue;
  if (controller !== scope.controller || !actionAvailable(current, action) || !live) return;
  if (action === 'overview' || action === 'wholeVenue') await controller.overview();
  else if (action === 'zoomIn' && live.map.canZoomIn !== false) await controller.zoomIn();
  else if (action === 'zoomOut' && seatLayerPickerMapCanStepOut(live.map)) await controller.zoomOut();
  else if (action === 'fit') await controller.zoomToFit();
  else if (action === 'toggleView') {
    await controller.setBuyerView(live.map.buyerView === 'venue3d' ? 'map' : 'venue3d');
  } else if (action === 'navigation') {
    await controller.setVenue3DNavigationMode(live.map.view3DNavigationMode === 'pan' ? 'orbit' : 'pan');
  } else if (action === 'colorblind') {
    await controller.setColorblindSafe(!live.map.colorblindSafe);
  }
}

function actionLabel(scope: SeatLayerPickerScopeValue, action: MapAction, override?: string): string {
  if (typeof override === 'string' && override.trim()) return override.trim();
  const snapshot = scope.snapshot;
  if (action === 'overview') return scope.strings.translate('backToVenue');
  // The one name for "put the whole thing on screen", shared with the
  // immersive scene's Fit chip. `strings.fitVenue` survives as the label of the
  // retired zoom-to-fit component, and takes the same runtime key, so a host
  // that mounts it itself is not left with a word the picker no longer uses.
  if (action === 'wholeVenue') return scope.strings.translate('fitWholeVenue');
  if (action === 'zoomIn') return scope.strings.translate('zoomIn');
  if (action === 'zoomOut') return scope.strings.translate('zoomOut');
  if (action === 'fit') return scope.strings.translate('fitVenue');
  if (action === 'colorblind') return scope.strings.translate('colorblindSafe');
  if (action === 'navigation') {
    return scope.strings.translate(snapshot?.map.view3DNavigationMode === 'pan' ? 'moveVenue' : 'rotateVenue');
  }
  return scope.strings.translate(snapshot?.map.buyerView === 'venue3d' ? 'mapView' : 'venue3D');
}

function actionIcon(scope: SeatLayerPickerScopeValue, action: MapAction, color: string): ReactNode {
  if (action === 'overview') return <SeatLayerPickerBackIcon color={color} />;
  if (action === 'zoomIn') return <SeatLayerPickerPlusIcon color={color} />;
  if (action === 'zoomOut') return <SeatLayerPickerMinusIcon color={color} />;
  if (action === 'fit' || action === 'wholeVenue') return <SeatLayerPickerFocusCornersIcon color={color} />;
  if (action === 'colorblind') return <EyeIcon color={color} />;
  if (action === 'navigation') {
    return scope.snapshot?.map.view3DNavigationMode === 'pan'
      ? <MoveIcon color={color} /> : <OrbitIcon color={color} />;
  }
  return scope.snapshot?.map.buyerView === 'venue3d'
    ? <MapIcon color={color} /> : <CubeIcon color={color} />;
}

function StandaloneButton({
  action,
  label,
  slots: componentSlots,
  style,
}: SeatLayerPickerMapControlButtonProps & { readonly action: MapAction }): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const request = useRef<Readonly<{
    controller: SeatLayerPickerScopeValue['controller'];
    sessionId: number;
  }> | undefined>(undefined);
  const [busy, run] = usePickerSingleFlight(
    scope.sessionId,
    scope.reportError,
    () => {
      const active = request.current;
      if (!active || active.controller !== scope.controller || active.sessionId !== scope.sessionId) return undefined;
      return dispatchMapAction(scope, action);
    },
  );
  const styles = useMemo(
    () => resolveSeatLayerPickerStyles(scope.styles, componentSlots),
    [componentSlots, scope.styles],
  );
  if (!actionAvailable(scope, action)) return null;
  const theme = scope.resolvedTheme;
  // Absent is never "no": only a reading the engine actually reported dims a
  // disc, and the whole-venue control is never dimmed at all.
  const stateDisabled = action === 'zoomIn' && scope.snapshot?.map.canZoomIn === false ||
    action === 'zoomOut' && scope.snapshot !== undefined &&
      !seatLayerPickerMapCanStepOut(scope.snapshot.map);
  const active = action === 'colorblind' && scope.snapshot?.map.colorblindSafe === true ||
    action === 'toggleView' && scope.snapshot?.map.buyerView === 'venue3d' ||
    action === 'navigation';
  return <SeatLayerMapControlButtonView
    active={active}
    busy={scope.isBusy || busy}
    enabled={!stateDisabled}
    label={actionLabel(scope, action, label)}
    onPress={() => {
      request.current = Object.freeze({ controller: scope.controller, sessionId: scope.sessionId });
      run();
    }}
    slots={styles}
    style={style}
    selected={action === 'colorblind' || action === 'toggleView' ? active : undefined}
    target={scope.resolvedTheme.layout.minimumHitTarget}
    theme={theme}
  >{actionIcon(scope, action, active ? seatLayerPickerMapPlateMark(theme) : theme.colors.text)}</SeatLayerMapControlButtonView>;
}

/** Map, real venue 3D and the list of seats in one segmented control, for custom compositions. */
export function SeatLayerPickerViewModeControl(
  props: SeatLayerPickerViewModeControlProps,
): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const enableList = props.enableList !== false;
  const requested = useRef<Readonly<{
    controller: SeatLayerPickerScopeValue['controller'];
    sessionId: number;
    view: SeatLayerPickerView;
  }> | undefined>(undefined);
  const [busy, run] = usePickerSingleFlight(scope.sessionId, scope.reportError, async () => {
    const request = requested.current;
    if (!request || request.controller !== scope.controller || request.sessionId !== scope.sessionId) return;
    const controller = scope.controller;
    const live = controller.getSnapshot();
    const offered = seatLayerPickerViewsBesideTheMap(controller, live, { enableList });
    if (!live || live.map.buyerView === request.view ||
      !(request.view === 'map' ? offered.venue3D || offered.list : request.view === 'list' ? offered.list : offered.venue3D)) return;
    await controller.setBuyerView(request.view);
  });
  const styles = useMemo(
    () => resolveSeatLayerPickerStyles(scope.styles, props.slots),
    [props.slots, scope.styles],
  );
  const views = seatLayerPickerViewsBesideTheMap(scope.controller, scope.snapshot, { enableList });
  const buyerView = seatLayerPickerViewOf(scope.snapshot);
  if (buyerView === undefined || !views.venue3D && !views.list) return null;
  return <SeatLayerPickerViewModeControlView
    buyerView={buyerView}
    offers3D={views.venue3D}
    offersList={views.list}
    disabled={scope.isBusy || busy}
    onLayout={props.onLayout}
    onPress={(view) => {
      requested.current = Object.freeze({ controller: scope.controller, sessionId: scope.sessionId, view });
      run();
    }}
    slots={styles}
    strings={scope.strings}
    style={props.style}
    target={scope.resolvedTheme.layout.minimumHitTarget}
    theme={scope.resolvedTheme}
  />;
}

export function SeatLayerPickerOverviewButton(props: SeatLayerPickerMapControlButtonProps): React.ReactElement | null {
  return <StandaloneButton {...props} action="overview" />;
}
export function SeatLayerPickerZoomInButton(props: SeatLayerPickerMapControlButtonProps): React.ReactElement | null {
  return <StandaloneButton {...props} action="zoomIn" />;
}
/**
 * The `\u2212` disc. It is drawn by the WIDE composition and by a host's own;
 * the phone column has no `\u2212` between `+` and the whole-venue disc:
 * pinch steps the camera out, and the disc below goes home.
 *
 * Live only once the buyer is in among the seats and the ladder still has a
 * rung: at a section's own frame the only step back is the whole venue, and
 * that is the other control. Two discs for one move read as a puzzle.
 */
export function SeatLayerPickerZoomOutButton(props: SeatLayerPickerMapControlButtonProps): React.ReactElement | null {
  return <StandaloneButton {...props} action="zoomOut" />;
}
/**
 * §3.5 — the phone's whole-venue disc, for a composition of a host's own.
 *
 * It sends `picker.overview` rather than `picker.zoomToFit`, so a framed
 * section is released with the same press that fits the chart and the two
 * back-out controls can never disagree about where the whole venue is.
 */
export function SeatLayerPickerShowWholeVenueButton(props: SeatLayerPickerMapControlButtonProps): React.ReactElement | null {
  return <StandaloneButton {...props} action="wholeVenue" />;
}
/**
 * NOT drawn by the wide rail any more (2026-09-06). Two ways to frame the same
 * flat venue on one composition is one too many, and the one that went is the
 * one a pinch already does. Still public for a host that wants it back.
 */
export function SeatLayerPickerZoomToFitButton(props: SeatLayerPickerMapControlButtonProps): React.ReactElement | null {
  return <StandaloneButton {...props} action="fit" />;
}
export function SeatLayerPickerViewModeButton(props: SeatLayerPickerMapControlButtonProps): React.ReactElement | null {
  return <StandaloneButton {...props} action="toggleView" />;
}
export function SeatLayerPicker3DNavigationModeButton(props: SeatLayerPickerMapControlButtonProps): React.ReactElement | null {
  return <StandaloneButton {...props} action="navigation" />;
}
export function SeatLayerPickerColorblindButton(props: SeatLayerPickerMapControlButtonProps): React.ReactElement | null {
  return <StandaloneButton {...props} action="colorblind" />;
}

function CubeIcon({ color }: Readonly<{ color: string }>): React.ReactElement {
  return <View style={{ borderColor: color, borderWidth: 1.5, height: 14, transform: [{ rotate: '45deg' }], width: 14 }} />;
}
function MapIcon({ color }: Readonly<{ color: string }>): React.ReactElement {
  return <View style={{ height: 16, justifyContent: 'space-between', width: 18 }}>
    <View style={{ backgroundColor: color, height: 2, width: 18 }} />
    <View style={{ backgroundColor: color, height: 2, width: 18 }} />
    <View style={{ backgroundColor: color, height: 2, width: 18 }} />
  </View>;
}
function EyeIcon({ color }: Readonly<{ color: string }>): React.ReactElement {
  return <View style={{ alignItems: 'center', borderColor: color, borderRadius: 10, borderWidth: 1.5, height: 12, justifyContent: 'center', width: 19 }}>
    <View style={{ backgroundColor: color, borderRadius: 2.5, height: 5, width: 5 }} />
  </View>;
}
function OrbitIcon({ color }: Readonly<{ color: string }>): React.ReactElement {
  return <View style={{ borderColor: color, borderRadius: 9, borderWidth: 1.5, height: 18, width: 18 }}>
    <View style={{ backgroundColor: color, borderRadius: 2, height: 4, left: 6, position: 'absolute', top: 5.5, width: 4 }} />
  </View>;
}
function MoveIcon({ color }: Readonly<{ color: string }>): React.ReactElement {
  return <View style={{ height: 18, width: 18 }}>
    <View style={{ backgroundColor: color, height: 2, left: 1, position: 'absolute', top: 8, width: 16 }} />
    <View style={{ backgroundColor: color, height: 16, left: 8, position: 'absolute', top: 1, width: 2 }} />
  </View>;
}
