import { seatLayerSeatListCapability } from "../bridge/protocol";
import type { SeatLayerPickerController } from "./controller";

/** A native control requires readiness, every capability, and every command. */
export function supportsSeatLayerPickerSurface(
  controller: SeatLayerPickerController,
  capabilities: readonly string[],
  commands: readonly string[],
): boolean {
  return controller.mapController.isReady &&
    capabilities.every((capability) =>
      controller.mapController.supportsPickerCapability(capability)
    ) &&
    commands.every((command) =>
      controller.mapController.supportsPickerCommand(command)
    );
}

export function supportsSeatLayerPickerNativeChrome(
  controller: SeatLayerPickerController,
): boolean {
  return supportsSeatLayerPickerSurface(
    controller,
    ["native-chrome-contract-v1"],
    [],
  );
}

/** What the page must name before it is asked for `view`: the map is the way back from 3D and from the list. */
export function seatLayerPickerViewCapability(view: string, supportsVenue3D: boolean): string {
  return view === "list" || (view === "map" && !supportsVenue3D) ? seatLayerSeatListCapability : "venue-3d-v1";
}
