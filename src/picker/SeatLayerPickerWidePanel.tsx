import React from 'react';
import { ScrollView, View } from 'react-native';

import { ordered } from './adaptiveOrder';
import { seatLayerPickerAdaptiveStyles as styles } from './adaptiveStyles';
import { SeatLayerPickerSalesClosedStatement } from './SeatLayerPickerAccessPanel';
import { SeatLayerPickerWideLineNote } from './SeatLayerPickerLineNote';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { seatLayerPickerSheetLayout } from './sheetLayout';
import { SeatLayerPickerWideSummary } from './SeatLayerPickerWideSummary';

export interface SeatLayerPickerWidePanelProps {
  readonly width: number;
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
 * The panel beside the map (§2.1): what there is to choose from at the top, the
 * tickets scrolling in the room that is left, and the foot — what the buyer has,
 * what it costs and the way on — always at the panel's own foot.
 */
export function SeatLayerPickerWidePanel(props: SeatLayerPickerWidePanelProps): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const theme = scope.resolvedTheme;
  const { colors } = theme;
  // As far from the best-seats card as the tickets are from each other.
  const ticketsTop = seatLayerPickerSheetLayout(theme).cartCardGap;
  return <View
    style={[styles.rail, { width: props.width, backgroundColor: colors.surface, borderStartColor: colors.divider }]}
    testID="seatlayer-wide-rail"
  >
    {ordered('rail', props.legend, { suffix: 'wide' })}
    {props.floors ? <View style={styles.wideFloors}>{props.floors}</View> : null}
    {ordered('dock', props.sections)}
    {props.bestAvailable ? <View style={styles.wideAssist}>{props.bestAvailable}</View> : null}
    {props.tickets ? <>
      <SeatLayerPickerWideLineNote />
      {ordered('sheet', <>
        <ScrollView contentContainerStyle={styles.wideCartContent} style={styles.wideCart} testID="seatlayer-wide-cart">
          {props.holdLapse}
          <View style={[styles.wideTickets, { paddingTop: ticketsTop }]}>{props.cartList}</View>
        </ScrollView>
        <View style={[styles.wideFoot, { borderTopColor: colors.divider }]} testID="seatlayer-wide-foot">
          {props.actionError}
          <SeatLayerPickerSalesClosedStatement />
          <SeatLayerPickerWideSummary />
          {props.checkout}
        </View>
      </>, { fills: true, suffix: 'wide' })}
    </> : null}
  </View>;
}
