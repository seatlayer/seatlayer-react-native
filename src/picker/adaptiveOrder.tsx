import React from 'react';
import { View } from 'react-native';

import { seatLayerPickerReadingOrderId, type SeatLayerPickerReadingRung } from './a11y';
import { seatLayerPickerAdaptiveStyles as styles } from './adaptiveStyles';

/**
 * §4.10 — one reading order, declared once at the composition root.
 *
 * React Native has no per-node sort key, so the root names the `nativeID`s it
 * walks in and each surface carries its own. The wrapper is a plain box for a
 * column child and an absolute fill for an overlay, so nothing moves on screen:
 * the order the picker is READ in and the order it is PAINTED in are allowed to
 * disagree, and here they do.
 */
export function ordered(
  rung: SeatLayerPickerReadingRung,
  child: React.ReactNode,
  options?: Readonly<{
    suffix?: string; overlay?: boolean; hidden?: boolean; shrinks?: boolean; fills?: boolean;
    /** Out of sight, and still read out. */
    veiled?: boolean;
    /** Nothing in it can be pressed while a card asks. */
    waits?: boolean;
    dimmed?: boolean;
  }>,
): React.ReactElement | null {
  if (child === null || child === undefined || child === false) return null;
  const nativeID = seatLayerPickerReadingOrderId(rung, options?.suffix);
  if (options?.overlay === true) {
    return <View collapsable={false} nativeID={nativeID} pointerEvents={options.veiled === true ? 'none' : 'box-none'} style={options.veiled === true ? styles.veiled : styles.phoneOverlays} {...underDialog(options.hidden)}>{child}</View>;
  }
  const box = options?.fills === true ? styles.fills : options?.shrinks === true ? styles.shrinks : undefined;
  const style = options?.dimmed === true ? [box, styles.waiting] : box;
  return <View collapsable={false} nativeID={nativeID} pointerEvents={options?.waits === true ? 'none' : 'auto'} style={style} {...underDialog(options?.hidden)}>{child}</View>;
}

/**
 * §4.10 — what a modal route does to the page under it.
 *
 * While a decision surface is up, everything painted before it — the header,
 * the prices, the map, its chrome, the dock — is hidden from assistive
 * technology. The toasts and the cart are painted after and stay audible on
 * purpose: a toast is the answer to the press, and the cart is what the seat
 * is being added to.
 */
export function underDialog(hidden: boolean | undefined): Readonly<Record<string, unknown>> {
  return hidden === true
    ? { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' }
    : {};
}
