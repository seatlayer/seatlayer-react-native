import React, { useContext, useEffect, useMemo, useRef } from 'react';
import { AppState, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { SeatLayerRenderer } from '../SeatLayerRenderer';
import type { JsonObject } from '../json';
import type { ReadyInfo } from '../types';
import {
  createSeatLayerPickerChartRendererController,
  disconnectSeatLayerPickerChartRenderer,
} from './chartBridge';
import { SeatLayerPickerChartThemeSync, type SeatLayerPickerChartTheme } from './chartThemeSync';
import { SeatLayerPickerEffectSlot } from './effectSlot';
import {
  tryCreateSeatLayerPickerChartBoot,
  type SeatLayerPickerChartBoot,
  type SeatLayerPickerChartBootResult,
} from './chartBoot';
import { invokeSeatLayerPickerCallback } from './callback';
import { useSeatLayerPickerBlockedRegionSurface } from './blockedRegionsContext';
import {
  type SeatLayerPickerScopeValue,
  useSeatLayerPickerScope,
} from './SeatLayerPickerScope';
import { seatLayerHostPricesPayload } from './hostPricing';
import { useSeatLayerHostPricingSync } from './hostPricingSync';
import { useSeatLayerPickerMapReader } from './mapReader';
import { SeatLayerSuiteAskingContext, seatLayerSuiteAskingConfig } from './suiteAsking';
import { SeatLayerVenueSketchContext, seatLayerVenueSketchConfig } from './venueSketch';

export interface SeatLayerPickerChartProps {
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
  readonly onReady?: (info: ReadyInfo) => void;
  /**
   * Shows the venue's own blocks on the page while the map is built, on a page
   * with `venue-sketch-v1`.
   *
   * The ready-made layout does by itself. In a layout of your own, a cover over
   * the map has to go once `useSeatLayerVenueShown()` is true, or nobody sees
   * them. It is read when the page loads. A `backgroundColor` in `style` that is
   * see-through, or a name in place of `#rrggbb` or `rgb()`, shows no blocks.
   */
  readonly showVenueWhileLoading?: boolean;
}

function PickerChartInstance({
  style,
  testID,
  accessibilityLabel,
  onReady,
  showVenueWhileLoading,
}: SeatLayerPickerChartProps): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const bootRef = useRef<SeatLayerPickerChartBootResult | undefined>(undefined);
  const askForSuites = useContext(SeatLayerSuiteAskingContext);
  const venueLayout = useContext(SeatLayerVenueSketchContext);
  const lostError = scope.controller.getPageLostError?.();
  if (lostError !== undefined) return <PickerChartBootError scope={scope} style={style} error={lostError} />;
  if (bootRef.current === undefined) {
    const prices = seatLayerHostPricesPayload(scope.pricing);
    const venueSketch = showVenueWhileLoading ?? venueLayout !== undefined
      ? seatLayerVenueSketchConfig({
        ground: StyleSheet.flatten(style)?.backgroundColor ?? scope.resolvedTheme.mapTheme.background,
        ink: scope.resolvedTheme.colors.text,
        insets: venueLayout?.insets,
        insets3D: venueLayout?.insets3D,
      }) : undefined;
    const asked = seatLayerSuiteAskingConfig(scope.bridgeConfig, askForSuites);
    const config = venueSketch === undefined ? asked : { venueSketch, ...asked };
    bootRef.current = tryCreateSeatLayerPickerChartBoot(
      scope.configuration,
      prices === null ? config : { ...config, pricing: prices },
      scope.resolvedTheme.mapTheme as JsonObject,
      scope.resolvedTheme.themeMode,
      scope.readOnly,
    );
  }
  const bootResult = bootRef.current!;
  if (bootResult.boot === undefined) {
    return <PickerChartBootError scope={scope} style={style} error={bootResult.error} />;
  }
  return (
    <PickerChartReady
      scope={scope}
      boot={bootResult.boot}
      style={style}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onReady={onReady}
    />
  );
}

function PickerChartBootError({
  scope,
  style,
  error,
}: {
  readonly scope: SeatLayerPickerScopeValue;
  readonly style: StyleProp<ViewStyle>;
  readonly error: unknown;
}): React.ReactElement {
  useEffect(() => { scope.reportError(error); }, [error, scope.reportError]);
  return <View style={[{ flex: 1, backgroundColor: scope.resolvedTheme.mapTheme.background }, style]} />;
}

function PickerChartReady({
  scope,
  boot,
  style,
  testID,
  accessibilityLabel,
  onReady,
}: {
  readonly scope: SeatLayerPickerScopeValue;
  readonly boot: SeatLayerPickerChartBoot;
  readonly style: StyleProp<ViewStyle>;
  readonly testID: string | undefined;
  readonly accessibilityLabel: string | undefined;
  readonly onReady: ((info: ReadyInfo) => void) | undefined;
}): React.ReactElement {
  const desiredMapTheme = useMemo(
    () => scope.resolvedTheme.mapTheme as JsonObject,
    [scope.resolvedTheme],
  );
  const desiredThemeKey = JSON.stringify({
    mode: scope.resolvedTheme.themeMode,
    mapTheme: desiredMapTheme,
  });
  const latestTheme = useRef<SeatLayerPickerChartTheme>({
    mode: scope.resolvedTheme.themeMode,
    mapTheme: desiredMapTheme as JsonObject,
  });
  latestTheme.current = {
    mode: scope.resolvedTheme.themeMode,
    mapTheme: desiredMapTheme as JsonObject,
  };
  const themeSlotRef = useRef(
    new SeatLayerPickerEffectSlot<SeatLayerPickerChartThemeSync>(),
  );
  useEffect(() => {
    const sync = new SeatLayerPickerChartThemeSync({
      mode: scope.resolvedTheme.themeMode,
      mapTheme: scope.resolvedTheme.mapTheme as JsonObject,
    });
    const release = themeSlotRef.current.install(sync);
    sync.setDesired(latestTheme.current);
    if (scope.isReady) sync.markReady();
    return release;
  }, [scope.controller]);
  const surface = useSeatLayerPickerBlockedRegionSurface();
  const bridgeController = useMemo(
    () => createSeatLayerPickerChartRendererController(
      scope.controller,
      boot.bridgeConfig,
    ),
    [boot.bridgeConfig, scope.controller],
  );

  useEffect(() => {
    const themeSync = themeSlotRef.current.current;
    if (themeSync === undefined) return;
    themeSync.setDesired(latestTheme.current);
    if (scope.isReady) themeSync.markReady();
    void themeSync.flush((theme) =>
      scope.controller.setThemeMode(theme.mode, theme.mapTheme),
    ).catch(scope.reportError);
  }, [desiredThemeKey, scope.controller, scope.isReady, scope.reportError]);

  useSeatLayerHostPricingSync({
    boot: boot.bridgeConfig.pricing,
    controller: scope.controller,
    isReady: scope.isReady,
    onError: scope.reportError,
    pricing: scope.pricing,
    session: scope.snapshot?.sessionId,
  });

  useSeatLayerPickerMapReader(scope);

  const awaitingActiveRef = useRef<{ remove(): void } | undefined>(undefined);
  useEffect(() => () => awaitingActiveRef.current?.remove(), []);
  // The system mostly ends a page of an app in the background. Reloading it
  // there would only be ended again, so the reload waits for the buyer.
  const recoverPage = (): void => {
    void scope.controller.recoverLostPage().catch(scope.reportError);
  };
  const pageLost = (): void => {
    scope.controller.pageLost();
    awaitingActiveRef.current?.remove();
    awaitingActiveRef.current = undefined;
    if ((AppState.currentState ?? 'active') === 'active') {
      recoverPage();
      return;
    }
    awaitingActiveRef.current = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      awaitingActiveRef.current?.remove();
      awaitingActiveRef.current = undefined;
      recoverPage();
    });
  };

  return (
    // 2.4: the map surface's own rectangle. Every piece of chrome standing on
    // it reports its rect measured from this view's top-left, which is the
    // frame `picker.setBlockedRegions` and `picker.setViewportInsets` share.
    <View
      collapsable={false}
      onLayout={surface.onLayout}
      ref={surface.ref as never}
      style={[{ flex: 1, backgroundColor: scope.resolvedTheme.mapTheme.background }, style]}
    >
      <SeatLayerRenderer
        controller={bridgeController}
        configuration={boot.configuration}
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        onReady={(info) => {
          scope.markReady(info);
          const themeSync = themeSlotRef.current.current;
          if (themeSync !== undefined) {
            themeSync.markReady();
            void themeSync.flush((theme) =>
              scope.controller.setThemeMode(theme.mode, theme.mapTheme),
            ).catch(scope.reportError);
          }
          invokeSeatLayerPickerCallback(onReady, info, scope.reportError);
        }}
        onLoadError={scope.reportError}
        onPageLost={pageLost}
        onUnmount={() => disconnectSeatLayerPickerChartRenderer(scope.controller)}
      />
    </View>
  );
}

/** Protocol-2 chart surface for use inside SeatLayerPickerScope. */
export function SeatLayerPickerChart(
  props: SeatLayerPickerChartProps,
): React.ReactElement {
  const { sessionId } = useSeatLayerPickerScope();
  return <PickerChartInstance key={sessionId} {...props} />;
}
