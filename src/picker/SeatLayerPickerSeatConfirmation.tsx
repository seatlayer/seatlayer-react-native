import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useSeatLayerPickerBesideSeat } from './besideSeat';
import { ConfirmSeatCard } from './confirmCardSeat';
import { seatLayerPickerConfirmCardModel } from './seatConfirmationRemoval';
import {
  SeatLayerPickerConfirmationState,
  type SeatLayerPickerConfirmationActionEvent,
  type SeatLayerPickerConfirmationActions,
} from './seatConfirmationState';
import type { SeatLayerPickerStyles } from './styles';

type WideSlots = Pick<SeatLayerPickerStyles,
  'confirmCardContainer' | 'confirmCardIdentityText' | 'confirmCardPrimaryButton' |
  'confirmCardPrimaryButtonText' | 'confirmCardSecondaryButton' | 'confirmCardSecondaryButtonText'>;

export interface SeatLayerPickerSeatConfirmationProps extends SeatLayerPickerConfirmationActions {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: WideSlots;
  /** Called on "Add" with the middle of the card in the window, for a ticket that flies to the cart. */
  readonly onConfirmOrigin?: (origin: Readonly<{ x: number; y: number }>) => void;
}
export type SeatLayerPickerSeatConfirmationActionEvent = SeatLayerPickerConfirmationActionEvent;

/** The seat card of the wide picker: the same card and the same answers as `SeatLayerConfirmCard`, beside its seat. */
export function SeatLayerPickerSeatConfirmation(props: SeatLayerPickerSeatConfirmationProps): React.ReactElement | null {
  const beside = useSeatLayerPickerBesideSeat();
  return <SeatLayerPickerConfirmationState {...props}>
    {(model) => <View pointerEvents="box-none" style={beside ? styles.beside : styles.center}>
      <ConfirmSeatCard
        answersNodeID="seatConfirmationAnswers" model={seatLayerPickerConfirmCardModel(model)} nodeID="seatLayerWideConfirmCard"
        props={props} wide
      />
    </View>}
  </SeatLayerPickerConfirmationState>;
}

const styles = StyleSheet.create({
  // As wide as the map, or the card is only as wide as its longest word; and
  // open to a tap, as the room beside the card is the map's.
  center: { alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center' },
  beside: { alignSelf: 'stretch' },
});
