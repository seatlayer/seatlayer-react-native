import React, { useState, type ReactNode } from 'react';
import {
  Dimensions,
  Platform,
  SafeAreaView,
  StatusBar,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

/** The edges a safe-area library measures, in points. */
export interface SeatLayerSafeAreaEdges {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/**
 * The two parts of `react-native-safe-area-context` a SeatLayer modal uses.
 *
 * Typed structurally rather than imported, for the same reason as
 * `SeatLayerPickerSvgIconModules`: a bundler resolves `require` statically, so
 * a guarded import would make the module mandatory in every app's build.
 */
export interface SeatLayerSafeAreaContextModules {
  readonly SafeAreaProvider: React.ComponentType<{
    readonly children?: ReactNode;
    readonly style?: StyleProp<ViewStyle>;
  }>;
  readonly useSafeAreaInsets: () => SeatLayerSafeAreaEdges;
}

let installedModules: SeatLayerSafeAreaContextModules | undefined;

/**
 * Lets a SeatLayer modal measure its own safe area with the app's
 * `react-native-safe-area-context`, an OPTIONAL peer.
 *
 * Call it once at start-up with your own imports:
 *
 * ```tsx
 * import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
 * installSeatLayerSafeAreaContext({ SafeAreaProvider, useSafeAreaInsets });
 * ```
 *
 * The modal then puts its own provider inside its own window, so every edge
 * is measured there, whether or not the app has a provider of its own. Insets
 * the app passes as `safeAreaInsets` still win. Pass `undefined` to go back to
 * the fallback.
 */
export function installSeatLayerSafeAreaContext(
  modules: SeatLayerSafeAreaContextModules | undefined,
): void {
  installedModules = modules;
}

/** What a modal opened now would measure its safe area with, if anything. */
export function seatLayerSafeAreaContext(): SeatLayerSafeAreaContextModules | undefined {
  return installedModules;
}

export interface SeatLayerModalSafeAreaProps {
  readonly style: StyleProp<ViewStyle>;
  readonly children?: ReactNode;
}

/**
 * The safe area a SeatLayer modal adds when the app hands the page none.
 *
 * With the library installed, every edge as it measures them. Without it,
 * React Native's own `SafeAreaView` on iOS, and on Android the status bar's
 * height at the top, only when the modal's window reaches under it.
 */
export function SeatLayerModalSafeArea(props: SeatLayerModalSafeAreaProps): React.ReactElement {
  // Read once per modal: swapping the frame later would remount the page.
  const [modules] = useState(() => installedModules);
  if (modules !== undefined) {
    return (
      <modules.SafeAreaProvider style={fillStyle}>
        <MeasuredSafeArea modules={modules} style={props.style}>{props.children}</MeasuredSafeArea>
      </modules.SafeAreaProvider>
    );
  }
  if (Platform.OS === 'android') {
    return <AndroidStatusBarSafeArea style={props.style}>{props.children}</AndroidStatusBarSafeArea>;
  }
  return <SafeAreaView style={props.style}>{props.children}</SafeAreaView>;
}

function MeasuredSafeArea(props: SeatLayerModalSafeAreaProps & {
  readonly modules: SeatLayerSafeAreaContextModules;
}): React.ReactElement {
  const insets = props.modules.useSafeAreaInsets();
  return (
    <View style={[props.style, {
      paddingTop: insets.top,
      paddingRight: insets.right,
      paddingBottom: insets.bottom,
      paddingLeft: insets.left,
    }]}>
      {props.children}
    </View>
  );
}

/**
 * On Android a modal's window reaches under the status bar when the app draws
 * edge to edge, and stops below it otherwise; only its height tells which.
 */
function AndroidStatusBarSafeArea(props: SeatLayerModalSafeAreaProps): React.ReactElement {
  const [underStatusBar, setUnderStatusBar] = useState(false);
  const statusBar = StatusBar.currentHeight ?? 0;
  const onLayout = (event: LayoutChangeEvent): void => {
    const reaches = seatLayerModalReachesUnderStatusBar(
      event.nativeEvent.layout.height,
      Dimensions.get('screen').height,
      statusBar,
    );
    setUnderStatusBar((current) => (current === reaches ? current : reaches));
  };
  return (
    <View onLayout={onLayout} style={[props.style, underStatusBar ? { paddingTop: statusBar } : undefined]}>
      {props.children}
    </View>
  );
}

/** A window taller than the screen less the status bar must start under it. */
export function seatLayerModalReachesUnderStatusBar(
  windowHeight: number,
  screenHeight: number,
  statusBarHeight: number,
): boolean {
  return statusBarHeight > 0 && windowHeight > screenHeight - statusBarHeight + 1;
}

const fillStyle = Object.freeze({ flex: 1 });
