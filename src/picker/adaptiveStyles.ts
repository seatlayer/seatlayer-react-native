import { StyleSheet, type ViewStyle } from 'react-native';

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
  wideTestRail: { position: 'absolute', top: seatLayerPickerTokens.size.mapAnchorInset, left: seatLayerPickerTokens.size.mapAnchorInset },
  wideControlsRail: { position: 'absolute', top: seatLayerPickerTokens.size.mapAnchorInset, right: seatLayerPickerTokens.size.mapAnchorInset },
  wideFloorSelectorRail: { position: 'absolute', left: seatLayerPickerTokens.size.mapAnchorInset, bottom: seatLayerPickerTokens.size.mapAnchorInset },
  wideFloors: { paddingTop: 8 },
  wideAssist: { gap: 8, paddingHorizontal: seatLayerPickerTokens.size.widePanelPadX, paddingTop: 8, paddingBottom: 0 },
  wideCart: { flex: 1 },
  wideCartContent: { flexGrow: 1 },
  wideTickets: { paddingBottom: 8, paddingHorizontal: seatLayerPickerTokens.size.widePanelPadX },
  wideFoot: {
    borderTopWidth: seatLayerPickerLineWidth,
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
