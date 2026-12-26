import React, {
  createContext, useContext, useLayoutEffect, useRef, type MutableRefObject, type PropsWithChildren, type RefObject,
} from 'react';
import type { View } from 'react-native';

/**
 * A press beside a seat card takes the card away. One on the way back from a
 * seat to the venue, which stands there too, only goes back: a buyer who looked
 * from the seat still has its question to answer.
 */

/** Where a finger was, on the page. */
export interface SeatLayerPickerPressPoint { readonly x: number; readonly y: number }

type PressAt = (at: SeatLayerPickerPressPoint, beside: () => void) => void;

/** Presses the control under a point, and calls `beside` where none stands. */
export const SeatLayerPickerPressedThroughCardContext =
  createContext<MutableRefObject<PressAt | undefined> | undefined>(undefined);

/** Around the cards and the controls of one picker. */
export function SeatLayerPickerPressedThroughCardProvider({ children }: PropsWithChildren): React.ReactElement {
  const control = useRef<PressAt | undefined>(undefined);
  return <SeatLayerPickerPressedThroughCardContext.Provider value={control}>
    {children}
  </SeatLayerPickerPressedThroughCardContext.Provider>;
}

/** Makes the view that gets the returned ref such a control. */
export function useSeatLayerPickerPressedThroughCard(press: (() => void) | undefined): RefObject<View | null> {
  const holder = useContext(SeatLayerPickerPressedThroughCardContext);
  const view = useRef<View | null>(null);
  const latest = useRef(press);
  useLayoutEffect(() => { latest.current = press; });
  useLayoutEffect(() => {
    if (holder === undefined) return undefined;
    const entry: PressAt = (at, beside) => {
      const drawn = view.current;
      if (drawn === null) return beside();
      drawn.measure((_x, _y, width, height, left, top) => {
        const on = at.x >= left && at.x <= left + width && at.y >= top && at.y <= top + height;
        // The control may be drawn and have nothing to do right now.
        if (on) latest.current?.();
        else beside();
      });
      return undefined;
    };
    holder.current = entry;
    return () => { if (holder.current === entry) holder.current = undefined; };
  }, [holder]);
  return view;
}
