import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import type { SeatLayerPickerController } from './controller';
import { useSeatLayerSuiteFormOpen } from './suiteRequestFormState';

/** How long the keyboard may take to leave after the form has gone. */
const keyboardLeavesMs = 700;

type Size = Readonly<{ width: number; height: number }>;

/**
 * Keeps the picker at its size while the form that asks for a suite is over it.
 *
 * The keyboard takes room from the app's own screen as well, on Android by the
 * window and on iOS by a `KeyboardAvoidingView` around the picker. The map
 * would fit itself to the strip that is left, and back again, behind the form.
 */
export function SeatLayerPickerStillSize({ children, controller }: Readonly<{
  children: React.ReactNode;
  controller: SeatLayerPickerController;
}>): React.ReactElement {
  const still = useSeatLayerSuiteFormOpen(controller);
  const [held, setHeld] = useState(still);
  if (still && !held) setHeld(true);
  const room = useRef<Size | undefined>(undefined);
  const [kept, setKept] = useState<Size | undefined>(undefined);
  useEffect(() => {
    if (still || !held) return undefined;
    const timer = setTimeout(() => { setHeld(false); setKept(undefined); }, keyboardLeavesMs);
    return () => clearTimeout(timer);
  }, [held, still]);
  // The size is taken as the form opens, before the keyboard has moved anything.
  const size = held || still ? kept ?? room.current : undefined;
  return <View
    onLayout={(event: LayoutChangeEvent) => {
      const { height, width } = event.nativeEvent.layout;
      if (!(height > 0) || !(width > 0)) return;
      room.current = { height, width };
      if (size === undefined) return;
      // Turned on its side, or grown: a size of its own, not the keyboard's.
      setKept(Math.abs(width - size.width) < .5 && height <= size.height ? size : room.current);
    }}
    style={styles.room}
    testID="seatlayer-still-room"
  >
    <View collapsable={false} style={size ?? styles.fill}>{children}</View>
  </View>;
}

const styles = StyleSheet.create({
  room: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
});
