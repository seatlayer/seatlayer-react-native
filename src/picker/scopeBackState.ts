import { seatLayerPickerViewOf } from './buyerViews';
import type { SeatLayerPickerController } from './controller';
import { planSeatLayerVenue3DAction } from './immersiveChrome';
import {
  reduceSeatLayerPickerPresentationState,
  type SeatLayerPickerPresentationState,
} from './presentationState';
import type { PendingConfirmationState } from './pendingConfirmationState';
import { seatLayerPickerViewCapability, supportsSeatLayerPickerSurface } from './surfaces';

/** What stands over the map: the view from a seat, over everything, or another view of the venue. */
function viewOverTheMap(controller: SeatLayerPickerController): 'seatView' | 'venue3d' | 'list' | undefined {
  if (controller.supportsSeatViewClose && controller.getSeatView() !== undefined) return 'seatView';
  const view = seatLayerPickerViewOf(controller.getSnapshot());
  return view !== undefined && view !== 'map' && supportsSeatLayerPickerSurface(
    controller,
    ['native-chrome-contract-v1', seatLayerPickerViewCapability(view, controller.supportsVenue3D)],
    ['picker.setBuyerView'],
  ) ? view : undefined;
}

/** Derives a synchronous Back view from renderer truth without dispatching. */
export function resolveSeatLayerPickerBackState(
  presentation: SeatLayerPickerPresentationState,
  controller: SeatLayerPickerController,
  pending: PendingConfirmationState['pending'],
): SeatLayerPickerPresentationState {
  const snapshot = controller.getSnapshot();
  const synced = snapshot === undefined ? presentation :
    reduceSeatLayerPickerPresentationState(presentation, {
      type: 'syncSnapshot',
      rung: snapshot.map.rung,
      focusedSectionId: snapshot.map.focusedSectionId ?? snapshot.map.focusedSection?.id ?? null,
    });
  const view = viewOverTheMap(controller);
  const rendererState = view === undefined ? synced : { ...synced, isOverview: false };
  // The view from a seat covers the card that asks about it, so it is the first to go.
  if (view === 'seatView') return { ...rendererState, pendingConfirmation: null };
  return pending === null || rendererState.pendingConfirmation !== null
    ? rendererState
    : { ...rendererState, pendingConfirmation: { context: pending } };
}

/**
 * One step back: out of the view from a seat, out of 3D as its own way back goes, from the
 * rows of the list to its sections and to the map, and on the map one level out, from a
 * seat to its section and to the venue.
 */
export async function seatLayerPickerStepBack(controller: SeatLayerPickerController): Promise<void> {
  const view = viewOverTheMap(controller);
  if (view === undefined) await controller.zoomOut();
  else if (view === 'seatView') await controller.closeSeatView();
  else if (view === 'list' && controller.getSnapshot()?.map.listSectionId !== undefined) await controller.overview();
  else {
    const plan = planSeatLayerVenue3DAction('back', controller.getSnapshot());
    await controller.setBuyerView(plan?.view ?? 'map', plan?.options);
  }
}
