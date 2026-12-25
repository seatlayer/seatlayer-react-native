import type { SeatLayerPickerViewportInsets } from './models';

export type SeatLayerPickerViewportInsetBand =
  | 'header'
  | 'dock'
  | 'sheet'
  | 'confirmation'
  | 'immersive'
  | (string & {});

export type SeatLayerPickerViewportInsetInput = Readonly<Partial<SeatLayerPickerViewportInsets>>;

export interface SeatLayerPickerAnimationFrameScheduler {
  requestAnimationFrame(callback: () => void): unknown;
  cancelAnimationFrame(handle: unknown): void;
}

export interface SeatLayerPickerViewportInsetCoordinator {
  setBand(band: SeatLayerPickerViewportInsetBand, insets: SeatLayerPickerViewportInsetInput): void;
  removeBand(band: SeatLayerPickerViewportInsetBand): void;
  dispose(): void;
}

const zeroInsets: SeatLayerPickerViewportInsets = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

function clampInset(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
}

function normalizeInsets(insets: SeatLayerPickerViewportInsetInput): SeatLayerPickerViewportInsets {
  const width = clampInset(insets.corner?.width);
  const height = clampInset(insets.corner?.height);
  return Object.freeze({
    top: clampInset(insets.top),
    right: clampInset(insets.right),
    bottom: clampInset(insets.bottom),
    left: clampInset(insets.left),
    ...(height > 0 ? { corner: Object.freeze({ width, height }) } : {}),
  });
}

export function sameSeatLayerPickerInsets(
  left: SeatLayerPickerViewportInsets | undefined,
  right: SeatLayerPickerViewportInsets,
): boolean {
  return left !== undefined
    && left.top === right.top
    && left.right === right.right
    && left.bottom === right.bottom
    && left.left === right.left
    && left.corner?.width === right.corner?.width
    && left.corner?.height === right.corner?.height;
}

function resolveInsets(bands: ReadonlyMap<string, SeatLayerPickerViewportInsets>): SeatLayerPickerViewportInsets {
  let top = 0;
  let right = 0;
  let bottom = 0;
  let left = 0;
  let width = 0;
  let height = 0;
  for (const insets of bands.values()) {
    top = Math.max(top, insets.top);
    right = Math.max(right, insets.right);
    bottom = Math.max(bottom, insets.bottom);
    left = Math.max(left, insets.left);
    width = Math.max(width, insets.corner?.width ?? 0);
    height = Math.max(height, insets.corner?.height ?? 0);
  }
  return top === 0 && right === 0 && bottom === 0 && left === 0 && height === 0
    ? zeroInsets
    : normalizeInsets({ top, right, bottom, left, corner: { width, height } });
}

/**
 * Coordinates independently-owned native overlay bands. It only reports
 * insets; animation, layout application, capabilities, and commands remain
 * with the calling surface.
 */
export function createSeatLayerPickerViewportInsetCoordinator(
  scheduler: SeatLayerPickerAnimationFrameScheduler,
  onInsets: (insets: SeatLayerPickerViewportInsets) => void,
): SeatLayerPickerViewportInsetCoordinator {
  const bands = new Map<string, SeatLayerPickerViewportInsets>();
  let disposed = false;
  let scheduled = false;
  let scheduledHandle: unknown;
  let delivered: SeatLayerPickerViewportInsets | undefined;

  const flush = () => {
    scheduled = false;
    const resolved = resolveInsets(bands);
    if (!disposed && !sameSeatLayerPickerInsets(delivered, resolved)) {
      delivered = resolved;
      onInsets(resolved);
    }
  };

  const schedule = () => {
    if (disposed || scheduled) return;
    scheduled = true;
    scheduledHandle = scheduler.requestAnimationFrame(flush);
  };

  return {
    setBand(band, insets) {
      if (disposed) return;
      const normalized = normalizeInsets(insets);
      const key = String(band);
      if (sameSeatLayerPickerInsets(bands.get(key), normalized)) return;
      bands.set(key, normalized);
      schedule();
    },
    removeBand(band) {
      if (disposed || !bands.delete(String(band))) return;
      schedule();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      bands.clear();
      if (scheduled) scheduler.cancelAnimationFrame(scheduledHandle);
      scheduled = false;
    },
  };
}
