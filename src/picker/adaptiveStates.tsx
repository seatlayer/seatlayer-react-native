import React from 'react';

import { renderSeatLayerPickerAdaptivePart as part } from './adaptiveParts';
import { useSeatLayerPickerBookedHandoff } from './bookedSaleHooks';
import type { SeatLayerPickerBuilders } from './builders';
import { seatLayerPickerAccessPanel } from './buyerStates';
import { SeatLayerPickerAccessPanel } from './SeatLayerPickerAccessPanel';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { SeatLayerPickerBookedOverlay, SeatLayerPickerSoldOutOverlay } from './SeatLayerPickerStateOverlays';

export interface SeatLayerPickerAdaptiveStatesProps {
  readonly builders?: SeatLayerPickerBuilders;
  readonly hostOwnsAccessRecovery: boolean;
  readonly onClose?: () => void | Promise<void>;
  readonly showBookedOverlay: boolean;
  /** On a phone the sold-out statement covers the map alone and is drawn there. */
  readonly showSoldOut: boolean;
}

/**
 * What stands over the whole picker. The ready-made parts draw nothing while
 * they have nothing to say; an app's own is asked for only while they do.
 */
export function SeatLayerPickerAdaptiveStates(props: SeatLayerPickerAdaptiveStatesProps): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const booked = useSeatLayerPickerBookedHandoff(scope.controller) !== undefined;
  const closed = seatLayerPickerAccessPanel(scope.snapshot) !== undefined;
  return <>
    {props.showSoldOut ? <SeatLayerPickerSoldOutOverlay /> : null}
    {props.showBookedOverlay
      ? part(booked ? props.builders : undefined, scope, 'bookedOverlay', <SeatLayerPickerBookedOverlay onBackToMap={props.onClose} />)
      : null}
    {part(closed ? props.builders : undefined, scope, 'accessPanel', <SeatLayerPickerAccessPanel hostOwnsRecovery={props.hostOwnsAccessRecovery} />)}
  </>;
}
