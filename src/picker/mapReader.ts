import { useEffect, useRef, useSyncExternalStore } from 'react';

import type { SeatLayerPickerController } from './controller';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import { useSeatLayerPickerScreenReader } from './screenReader';

/** Which controllers have a page with its buttons up: the chart tells, and what stands around it follows. */
class MapReaderStore {
  private up = false;
  private readonly listeners = new Set<() => void>();

  readonly get = (): boolean => this.up;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  set(up: boolean): void {
    if (this.up === up) return;
    this.up = up;
    for (const listener of [...this.listeners]) listener();
  }
}

const stores = new WeakMap<SeatLayerPickerController, MapReaderStore>();

function storeOf(controller: SeatLayerPickerController): MapReaderStore {
  let store = stores.get(controller);
  if (store === undefined) stores.set(controller, store = new MapReaderStore());
  return store;
}

/** Tells the page about the screen reader: when the page is ready, and when the reader goes on or off. */
export function useSeatLayerPickerMapReader(scope: SeatLayerPickerScopeValue): void {
  const { controller, isReady } = scope;
  const session = scope.snapshot?.sessionId;
  const on = useSeatLayerPickerScreenReader();
  // A page that was never told of one has nothing to take away.
  const told = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!isReady || session === undefined || controller.supportsScreenReader !== true) return undefined;
    if (!on && told.current !== session) return undefined;
    told.current = session;
    const store = storeOf(controller);
    let live = true;
    // Without the buttons the map stays one named region: a failure is nothing to act on.
    controller.setScreenReaderEnabled(on).then(() => { if (live) store.set(on); }, () => undefined);
    return () => { live = false; store.set(false); };
  }, [controller, isReady, on, session]);
}

/**
 * Whether a screen reader goes into the page now. The list of seats always has its
 * buttons; 3D and the view from a seat have no places in them.
 */
export function useSeatLayerPickerMapReadable(scope: SeatLayerPickerScopeValue, onMap: boolean): boolean {
  const store = storeOf(scope.controller);
  const up = useSyncExternalStore(store.subscribe, store.get, store.get);
  return onMap && (up || scope.snapshot?.map.buyerView === 'list');
}
