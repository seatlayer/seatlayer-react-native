import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

const publicIndex = new URL('../src/index.ts', import.meta.url);

describe('picker public API', () => {
  it('exports all three integration levels and the standalone chrome explicitly', async () => {
    const source = await readFile(publicIndex, 'utf8');
    const required = [
      'SeatLayerPicker',
      'SeatLayerPickerModal',
      'installSeatLayerSafeAreaContext',
      'SeatLayerSafeAreaContextModules',
      'SeatLayerPickerAdaptiveLayout',
      'SeatLayerPickerOptions',
      'SeatLayerInitialBuyerView',
      'SeatLayerPickerThemeData',
      'SeatLayerResolvedPickerTheme',
      'SeatLayerMapThemeData',
      'SeatLayerPickerStyles',
      'SeatLayerPickerStrings',
      'SeatLayerPickerBuilders',
      'SeatLayerPickerCallbacks',
      'SeatLayerPickerScope',
      'useSeatLayerPicker',
      'SeatLayerPickerController',
      'SeatLayerPickerSnapshot',
      'SeatLayerChart',
      'SeatLayerPickerMap',
      'SeatLayerPickerHeader',
      'SeatLayerPickerHoldCountdown',
      'SeatLayerPickerLineNote',
      'SeatLayerPickerOfferBanner',
      'SeatLayerPickerOfferBannerProps',
      'SeatLayerTicketOffer',
      'SeatLayerPriceOffer',
      'seatLayerPriceOfferOf',
      'seatLayerTicketOfferCapability',
      'useSeatLayerWaitingLine',
      'SeatLayerWaitingLine',
      'SeatLayerPickerNotice',
      'seatLayerWaitingLineCapability',
      'seatLayerWholeSuitesCapability',
      'SeatLayerPickerSuite',
      'SeatSuite',
      'seatLayerSuiteRequestCapability',
      'SeatLayerSuiteRequestCard',
      'SeatLayerSuiteRequestCardProps',
      'useSeatLayerSuiteRequest',
      'useSeatLayerVenueShown',
      'SeatLayerPickerSuiteRequest',
      'SeatLayerSuiteRequestForm',
      'SeatLayerSuiteRequestField',
      'SeatLayerSuiteRequestAnswers',
      'SeatLayerSuiteRequestAnswer',
      'SeatLayerPriceLegend',
      'SeatLayerDockBar',
      'SeatLayerConfirmCard',
      'SeatLayerCartSheet',
      'SeatLayerPickerSelectionTray',
      'SeatLayerFloorStrip',
      'SeatLayerMapControls',
      'SeatLayerPickerMapControls',
      'SeatLayerPickerViewModeControl',
      'SeatLayerPickerOverviewButton',
      'SeatLayerPickerZoomInButton',
      'SeatLayerPickerZoomOutButton',
      'SeatLayerPickerZoomToFitButton',
      'SeatLayerPickerViewModeButton',
      'SeatLayerPicker3DNavigationModeButton',
      'SeatLayerPickerColorblindButton',
      'SeatLayerPickerGeneralAdmissionPrompt',
      'SeatLayerPickerSeatViewButton',
      'SeatLayerPickerSeat3DButton',
      'SeatLayerPickerCheckoutBar',
      'SeatLayerPickerLoadingStatus',
      'SeatLayerPickerErrorStatus',
      'SeatLayerPickerEmptyView',
      'SeatLayerVenue3D',
      'SeatLayerSeatViewChrome',
      'SeatLayerAvailabilityRefresh',
      'SeatLayerRecovery',
      'seatLayerAvailabilityRefreshCapability',
      'resolveSeatLayerPickerMotion',
      'SeatLayerTicketLine',
      'SeatLayerSeasonPicker',
      'SeatLayerSeasonPickerModal',
      'SeatLayerSeasonView',
      'SeatLayerSeasonController',
      'SeatLayerSeasonConfiguration',
      'SeatLayerSeasonHandoff',
      'SeatLayerRunPicker',
      'SeatLayerRunPickerModal',
      'SeatLayerRunView',
      'SeatLayerRunController',
      'SeatLayerRunConfiguration',
      'SeatLayerRunHandoff',
    ] as const;

    for (const name of required) expect(source).toMatch(new RegExp(`\\b${name}\\b`));
    expect(source).not.toMatch(/export\s*\*/);
  });

  it('keeps ownership, decoding, generated design, and shared wrapper internals private', async () => {
    const source = await readFile(publicIndex, 'utf8');
    for (const path of [
      './picker/SeatLayerPickerScopedContent',
      './picker/SeatLayerPickerCallbackObserver',
      './picker/closeLifecycle',
      './picker/decode',
      './picker/snapshot-store',
      './picker/strings.g',
      './picker/tokens.g',
    ]) {
      expect(source).not.toContain(path);
    }
  });

  it('keeps the helpers of its own parts private', async () => {
    const source = await readFile(publicIndex, 'utf8');
    for (const name of [
      'SeatLayerPickerBlockedRegionRegistry',
      'SeatLayerPickerResolvedOptions',
      'SeatLayerPickerSeatLift',
      'projectCartTotals',
      'reduceSeatLayerPickerReveal',
      'resolveSeatLayerPickerOptions',
      'seatLayerPickerBold',
      'seatLayerPickerConfirmAddReduce',
      'seatLayerPickerImmersiveGlass',
      'seatLayerPickerSeatNotePalette',
      'seatLayerPickerSpotlightVeil',
      'seatLayerPickerToastRequest',
    ]) {
      expect(source).not.toMatch(new RegExp(`\\b${name}\\b`));
    }
  });
});
