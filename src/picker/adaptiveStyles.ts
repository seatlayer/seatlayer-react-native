import { StyleSheet, type ViewStyle } from 'react-native';

import { seatLayerCartBarSize } from './cartBarRule';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerLineWidth } from './lineWidth';

const absoluteFillObject = (StyleSheet as typeof StyleSheet & Readonly<{
  absoluteFillObject?: ViewStyle;
}>).absoluteFillObject ?? StyleSheet.absoluteFill;

const size = seatLayerPickerTokens.size;

export const seatLayerPickerAdaptiveStyles = StyleSheet.create({
  root: { flex: 1 },
  safeAreaContent: { flex: 1 },
  phone: { flex: 1 },
  shrinks: { flexShrink: 1 },
  fills: { flex: 1 },
  wide: { flex: 1, flexDirection: 'row' },
  map: { flex: 1, overflow: 'hidden', position: 'relative' },
  chartOwner: { flex: 1 },
  rail: { borderStartWidth: seatLayerPickerLineWidth },
  phoneOverlays: absoluteFillObject,
  veiled: { ...absoluteFillObject, opacity: 0 },
  waiting: { opacity: seatLayerCartBarSize.askingOpacity },
  legendBand: {
    borderBottomWidth: seatLayerPickerLineWidth,
    height: seatLayerPickerTokens.size.topRailHeight,
    justifyContent: 'center',
  },
  controlsOverlay: absoluteFillObject,
  floorRail: { position: 'absolute', left: 0, right: 0 },
  testRail: { position: 'absolute', left: seatLayerPickerTokens.size.mapAnchorInset },
  floorSelectorRail: {
    // Clear of the column of buttons in the corner opposite.
    end: size.mapAnchorInset + size.mapControlSize + size.mapAnchorGap,
    position: 'absolute',
    start: size.mapAnchorInset,
  },
  dockRail: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  wideMapOverlays: absoluteFillObject,
  wideTestRail: { position: 'absolute', start: size.mapAnchorInset, top: size.mapAnchorInset },
  // The buttons grow up from the corner of the map's foot, so the way back joins
  // them at the top and nothing under it moves.
  wideControlsRail: { bottom: size.mapAnchorInset, end: size.mapAnchorInset, position: 'absolute' },
  // The 3D scene has a row of its own at the foot.
  wideControlsOverDeck: { bottom: size.mapAnchorInset + size.minimumHitTarget + size.mapAnchorGap },
  // Its small plan of the venue is always at the left, where the controls are
  // when the interface reads from right to left: 104 high and 12 from the foot.
  wideControlsOverPlan: { bottom: 12 + 104 + size.mapAnchorGap },
  wideFloorSelectorRail: { bottom: size.mapAnchorInset, position: 'absolute', start: size.mapAnchorInset },
  wideOffer: { paddingHorizontal: seatLayerPickerTokens.size.widePanelPadX, paddingTop: seatLayerPickerTokens.size.widePanelPadX },
  wideFloors: { paddingTop: 8 },
  wideAssist: { gap: 8, paddingHorizontal: seatLayerPickerTokens.size.widePanelPadX, paddingTop: 8, paddingBottom: 0 },
  wideCart: { flex: 1 },
  wideCartContent: { flexGrow: 1 },
  wideTickets: { paddingBottom: 8, paddingHorizontal: seatLayerPickerTokens.size.widePanelPadX },
  wideFoot: {
    gap: seatLayerPickerTokens.size.footTotalGap,
    paddingBottom: 12,
    paddingHorizontal: seatLayerPickerTokens.size.widePanelPadX,
    paddingTop: 8,
  },
  owner: { ...absoluteFillObject, justifyContent: 'center' },
  phoneFooter: { alignSelf: 'stretch', width: '100%' },
});

/** The map's line of controls at its top edge, and the room around it. */
export const seatLayerPickerMapTopLine = 60;
