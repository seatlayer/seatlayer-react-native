import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import type { SelectedSeat } from '../types';
import { ConfirmSeatCard } from './confirmCardSeat';
import {
  SeatLayerPickerConfirmationState,
  type SeatLayerPickerConfirmationActionEvent, type SeatLayerPickerConfirmationActions,
  type SeatLayerPickerDeepReadonly,
} from './seatConfirmationState';
import {
  SeatLayerPickerRemovalState, seatLayerPickerConfirmCardModel, type SeatLayerPickerConfirmCardModel,
} from './seatConfirmationRemoval';
import type { SeatLayerPickerStyles } from './styles';

type ConfirmSlots = Pick<SeatLayerPickerStyles,
  'confirmCardContainer' | 'confirmCardIdentityText' | 'confirmCardPrimaryButton' |
  'confirmCardPrimaryButtonText' | 'confirmCardSecondaryButton' | 'confirmCardSecondaryButtonText'>;

/** Horizontal only: this fixed sheet does not claim vertical safe-area space. */
export interface SeatLayerConfirmCardInsets { readonly right?: number; readonly left?: number; }
export type SeatLayerConfirmCardActionEvent = SeatLayerPickerConfirmationActionEvent;
export interface SeatLayerConfirmCardProps extends SeatLayerPickerConfirmationActions {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: ConfirmSlots;
  readonly safeAreaInsets?: SeatLayerConfirmCardInsets;
  /** Internal composition hook: records where a confirmed card should fly from. */
  readonly onConfirmOrigin?: (origin: Readonly<{ x: number; y: number }>) => void;
  /**
   * The band the card covers, measured from the foot of what it stands in
   * (§3.8.2). The layout folds it into `picker.frameSeat` so the map pans out
   * from under the card.
   */
  readonly onBandChange?: (band: number) => void;
  /**
   * The most height the card may take. Past it the card goes without its view,
   * and then its words scroll. Without it, 72% of the window.
   */
  readonly maxHeight?: number;
  /**
   * Opens the seat's passport. With it, what the 3D model of the seat is based
   * on is a button; without it, it is plain text.
   */
  readonly onSeatConfidence?: (seat: SeatLayerPickerDeepReadonly<SelectedSeat>) => void | Promise<void>;
}

/**
 * §3.8 — the picker's one native moment, at the foot of the screen.
 *
 * It asks about the pressed seat, and about the free ones beside it where the
 * page offers them (`seats-together-v1`), or whether to give back a seat that is
 * in the cart. It has ONE home, on every tap and for every seat: keeping the
 * seat and its card together is the map's job (§3.8.2), never the card's.
 */
export function SeatLayerConfirmCard(props: SeatLayerConfirmCardProps): React.ReactElement | null {
  const sides = React.useMemo(() => insets(props.safeAreaInsets), [props.safeAreaInsets]);
  const card = (model: SeatLayerPickerConfirmCardModel) =>
    <ConfirmSeatCard model={model} nodeID="seatLayerConfirmCard" props={{ ...props, sides }} />;
  return <>
    <SeatLayerPickerConfirmationState {...props}>
      {(model) => card(seatLayerPickerConfirmCardModel(model))}
    </SeatLayerPickerConfirmationState>
    <SeatLayerPickerRemovalState {...props}>{card}</SeatLayerPickerRemovalState>
  </>;
}

function insets(value: unknown): Readonly<{ left: number; right: number }> {
  const read = (key: 'left' | 'right'): number => {
    try {
      const descriptor = value && typeof value === 'object' && !Array.isArray(value)
        ? Object.getOwnPropertyDescriptor(value, key) : undefined;
      const number = descriptor && 'value' in descriptor ? descriptor.value : undefined;
      return typeof number === 'number' && Number.isFinite(number) ? Math.max(0, number) : 0;
    } catch { return 0; }
  };
  return { left: read('left'), right: read('right') };
}
