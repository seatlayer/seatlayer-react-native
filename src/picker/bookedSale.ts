import { SeatLayerPickerBookedDetector } from './holdOwnership';
import type { SeatLayerPickerCheckoutHandoff } from './models';

export type SeatLayerPickerBookedListener = (
  handoff: SeatLayerPickerCheckoutHandoff,
) => void;

/** A listener cannot break the call that booked, or the other listeners. */
function contained(run: () => void): void {
  try {
    run();
  } catch {
    // Its own failure.
  }
}

/** The sale the page reported: who is told of it, and whether its thank-you is still up. */
export class SeatLayerPickerBookedSale extends SeatLayerPickerBookedDetector {
  private readonly listeners = new Set<SeatLayerPickerBookedListener>();
  private readonly views = new Set<() => void>();

  /** Hears each sale once, with the handoff that became it. */
  subscribe(listener: SeatLayerPickerBookedListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Hears a sale, and that its thank-you was put away. */
  subscribeView(listener: () => void): () => void {
    this.views.add(listener);
    return () => {
      this.views.delete(listener);
    };
  }

  report(handoff: SeatLayerPickerCheckoutHandoff): void {
    if (!this.said(handoff)) return;
    for (const listener of [...this.listeners]) contained(() => listener(handoff));
    this.redraw();
  }

  /** The buyer is done with the thank-you; the sale stays one. */
  dismiss(): void {
    if (this.dismissBooked()) this.redraw();
  }

  dispose(): void {
    this.listeners.clear();
    this.views.clear();
  }

  private redraw(): void {
    for (const view of [...this.views]) contained(view);
  }
}
