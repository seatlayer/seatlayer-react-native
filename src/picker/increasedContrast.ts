import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

interface Subscription { remove(): void; }

/** The platform's readings, both optional: neither is on every React Native this SDK runs on. */
export interface SeatLayerPickerIncreasedContrastSource {
  /** iOS "Increase Contrast". */
  isDarkerSystemColorsEnabled?: () => Promise<boolean>;
  /** Android "High contrast text". */
  isHighTextContrastEnabled?: () => Promise<boolean>;
  addEventListener?: (event: string, listener: (enabled: boolean) => void) => Subscription | undefined;
}

const readings = [
  { event: 'darkerSystemColorsChanged', read: 'isDarkerSystemColorsEnabled' },
  { event: 'highTextContrastChanged', read: 'isHighTextContrastEnabled' },
] as const;

/**
 * Whether the platform is asked for more contrast.
 *
 * One subscription serves every reader. A platform without a reading stays at
 * false.
 */
export class SeatLayerPickerIncreasedContrastStore {
  private readonly on = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private subscriptions: Subscription[] = [];
  private generation = 0;
  constructor(private readonly source: () => SeatLayerPickerIncreasedContrastSource | undefined) {}

  getSnapshot = (): boolean => this.on.size > 0;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) this.start();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.stop();
    };
  };

  private start(): void {
    const generation = ++this.generation;
    let source: SeatLayerPickerIncreasedContrastSource | undefined;
    try { source = this.source(); } catch { return; }
    for (const { event, read } of readings) {
      const apply = (enabled: unknown) => {
        if (typeof enabled !== 'boolean' || generation !== this.generation || this.on.has(read) === enabled) return;
        const before = this.getSnapshot();
        if (enabled) this.on.add(read); else this.on.delete(read);
        if (before !== this.getSnapshot()) for (const listener of [...this.listeners]) listener();
      };
      try {
        // A platform that does not know the setting may refuse to be asked.
        if (typeof source?.[read] !== 'function') continue;
        const subscription = source.addEventListener?.(event, apply);
        if (subscription) this.subscriptions.push(subscription);
        void source[read]?.().then(apply, () => {});
      } catch { /* The reading stays at false. */ }
    }
  }

  private stop(): void {
    this.generation += 1;
    for (const subscription of this.subscriptions) {
      try { subscription.remove(); } catch { /* The platform has let go of it already. */ }
    }
    this.subscriptions = [];
  }
}

const store = new SeatLayerPickerIncreasedContrastStore(
  () => AccessibilityInfo as unknown as SeatLayerPickerIncreasedContrastSource,
);

export function useSeatLayerPickerIncreasedContrast(): boolean {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
