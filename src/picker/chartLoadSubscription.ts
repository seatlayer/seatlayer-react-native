import type { ReadyInfo } from '../types';
import {
  decodeSeatLayerChartLoadEvent,
  SeatLayerChartLoadAttempt,
  type SeatLayerChartLoad,
  type SeatLayerChartLoadClock,
  type SeatLayerChartLoadTrace,
} from './chartLoad';

export type SeatLayerChartLoadListener = (load: SeatLayerChartLoad) => unknown;

const maxChartLoadsBeforeReady = 4;

/** Delivers advertised chart-load events without replaying them to later listeners. */
export class SeatLayerPickerChartLoadSubscriptions {
  private readonly listeners = new Set<SeatLayerChartLoadListener>();
  private readonly attempt: SeatLayerChartLoadAttempt;
  private waitsForReady = false;
  private beforeReady: SeatLayerChartLoadTrace[] = [];
  private disposed = false;

  constructor(
    private readonly supported: () => boolean,
    clock?: SeatLayerChartLoadClock,
  ) {
    this.attempt = new SeatLayerChartLoadAttempt(clock);
  }

  begin(startedAt?: number): void {
    if (this.disposed) return;
    this.waitsForReady = true;
    this.beforeReady = [];
    this.attempt.begin(startedAt);
  }

  markReady(info: ReadyInfo | undefined): void {
    if (this.disposed) return;
    this.attempt.markReady(info);
    this.waitsForReady = false;
    const waiting = this.beforeReady;
    this.beforeReady = [];
    for (const trace of waiting) this.publish(trace);
  }

  subscribe(listener: SeatLayerChartLoadListener): () => void {
    if (this.disposed || typeof listener !== 'function') return () => undefined;
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  accept(payload: unknown): void {
    if (this.disposed || !this.supported()) return;
    const trace = decodeSeatLayerChartLoadEvent(payload);
    if (trace === undefined) return;
    // The page reports the load it drew just before it says it is ready. The
    // wait is known only then, so a successful load waits for it.
    if (trace.succeeded && this.waitsForReady) {
      if (this.beforeReady.length === maxChartLoadsBeforeReady) this.beforeReady.shift();
      this.beforeReady.push(trace);
      return;
    }
    this.publish(trace);
  }

  private publish(trace: SeatLayerChartLoadTrace): void {
    const load = this.attempt.merge(trace);
    for (const listener of this.listeners) {
      try {
        const result = listener(load);
        void Promise.resolve(result).catch(() => undefined);
      } catch {
        // Observer failures cannot affect the controller or another observer.
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    this.beforeReady = [];
    this.listeners.clear();
  }
}
