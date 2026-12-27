import React from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { seatLayerPickerReadingOrderId, seatLayerPickerTypeScaleClamp } from './a11y';
import { seatLayerPickerAdaptiveStyles as styles } from './adaptiveStyles';
import { projectSeatLayerCartSheet } from './cartSheetUi';
import { SeatLayerPickerSalesClosedStatement } from './SeatLayerPickerAccessPanel';
import { SeatLayerPickerWideLineNote } from './SeatLayerPickerLineNote';
import { SeatLayerPickerOfferBanner } from './SeatLayerPickerOfferBanner';
import { seatLayerPickerAllFree } from './priceLines';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { seatLayerPickerSheetLayout } from './sheetLayout';
import { SeatLayerPickerWideSummary } from './SeatLayerPickerWideSummary';
import { useSeatLayerWaitingLineSpeaks } from './waitingLineHooks';
import {
  SeatLayerBestSeatsBesideProvider, SeatLayerPickerWidePanelHeading, SeatLayerPickerWidePanelLoading,
} from './widePanelParts';

export interface SeatLayerPickerWidePanelProps {
  readonly width: number;
  /** The first snapshot is still on its way. */
  readonly loading: boolean;
  readonly legend: React.ReactNode;
  readonly floors: React.ReactNode;
  readonly sections: React.ReactNode;
  readonly bestAvailable: React.ReactNode;
  /** `false` leaves the cart and its checkout out, as the host asked. */
  readonly tickets: boolean;
  readonly holdLapse: React.ReactNode;
  readonly cartList: React.ReactNode;
  readonly actionError: React.ReactNode;
  readonly checkout: React.ReactNode;
}

/**
 * The panel beside the map (§2.1): the prices, the buyer's seats, and the foot
 * with what they cost and the way on, always at the panel's own foot.
 *
 * The tickets scroll in the height the parts over them leave. Large text can
 * take all of that height, and a ticket out of reach cannot be given back, so
 * there everything over the foot scrolls as one list.
 */
export function SeatLayerPickerWidePanel(props: SeatLayerPickerWidePanelProps): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const { fontScale = 1 } = useWindowDimensions();
  const theme = scope.resolvedTheme;
  const { colors } = theme;
  const large = fontScale > seatLayerPickerTypeScaleClamp('rail');
  // As far from the best-seats card as the tickets are from each other.
  const ticketsTop = seatLayerPickerSheetLayout(theme).cartCardGap;
  // While sales are closed an empty cart stays empty, and has no heading.
  const lineSpeaks = useSeatLayerWaitingLineSpeaks(scope.controller);
  const closed = scope.snapshot?.event.salesClosed === true && !lineSpeaks &&
    projectSeatLayerCartSheet(scope.snapshot, null).totals.quantity === 0;
  const seats = !closed && (props.tickets || Boolean(props.bestAvailable));
  const above = <>
    {scope.snapshot?.offer === undefined ? null : <View style={styles.wideOffer}><SeatLayerPickerOfferBanner /></View>}
    {props.legend ? <>
      <SeatLayerPickerWidePanelHeading>{scope.strings.translate(
        seatLayerPickerAllFree(scope.snapshot) ? 'seatCategories' : 'ticketPrices',
      )}</SeatLayerPickerWidePanelHeading>
      {props.legend}
    </> : null}
    {props.floors ? <View style={styles.wideFloors}>{props.floors}</View> : null}
    {props.sections}
    {seats ? <SeatLayerPickerWidePanelHeading seats>{scope.strings.translate('yourSeats')}</SeatLayerPickerWidePanelHeading> : null}
    {props.bestAvailable ? <View style={styles.wideAssist}>{props.bestAvailable}</View> : null}
  </>;
  const cart = props.tickets ? <>
    <SeatLayerPickerWideLineNote />
    {props.holdLapse}
    <View style={[styles.wideTickets, { paddingTop: ticketsTop }]}>{props.cartList}</View>
  </> : null;
  return <View
    collapsable={false}
    // One group, read whole after the map and what stands on it.
    nativeID={seatLayerPickerReadingOrderId('sheet', 'wide')}
    style={[styles.rail, { width: props.width, backgroundColor: colors.surface, borderStartColor: colors.divider }]}
    testID="seatlayer-wide-rail"
  >
    {props.loading ? <SeatLayerPickerWidePanelLoading /> : <SeatLayerBestSeatsBesideProvider value={Boolean(props.bestAvailable)}>
      {large
        ? <ScrollView contentContainerStyle={styles.wideCartContent} style={styles.wideCart} testID="seatlayer-wide-cart">{above}{cart}</ScrollView>
        : <>
          {above}
          <ScrollView contentContainerStyle={styles.wideCartContent} style={styles.wideCart} testID="seatlayer-wide-cart">{cart}</ScrollView>
        </>}
      {props.tickets ? <View style={styles.wideFoot} testID="seatlayer-wide-foot">
        {props.actionError}
        <SeatLayerPickerSalesClosedStatement />
        <SeatLayerPickerWideSummary />
        {props.checkout}
      </View> : null}
    </SeatLayerBestSeatsBesideProvider>}
  </View>;
}
