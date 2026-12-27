import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, View, type LayoutChangeEvent } from 'react-native';

import { resolveSeatLayerPickerMotion } from './motion';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';

/**
 * The place one card or one seat of the cart stands in (spec §3.10.2).
 *
 * It closes when its ticket has gone, and says so by `onClosed`; a ticket that
 * is back before the end opens it again. A place that gets other tickets goes to
 * its new height instead of jumping there.
 */
export function SeatLayerCartPlaceView({ across = false, children, gone, holds = '', onClosed }: Readonly<{
  /** Closes in its width: a seat between other seats. */
  across?: boolean;
  children: ReactNode;
  /** Whether the ticket has gone. */
  gone: boolean;
  /** What stands in it, in words: other words, another height. */
  holds?: string;
  onClosed: () => void;
}>): React.ReactElement {
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const room = useRef(new Animated.Value(0)).current;
  const ink = useRef(new Animated.Value(1)).current;
  const inner = useRef<React.ComponentRef<typeof View>>(null);
  // The room its contents want, and what it holds while it stands still.
  const natural = useRef(0);
  const [settled, setSettled] = useState({ gone: false, holds });
  const moves = !reducedMotion && natural.current > 0 && (gone || settled.gone || settled.holds !== holds);
  const moving = useRef(moves);
  moving.current = moves;
  const closed = useRef(onClosed);
  closed.current = onClosed;
  // Takes the movement to another height, for contents that get one on the way.
  const way = useRef<((size: number) => void) | undefined>(undefined);

  useEffect(() => {
    if (!moves) {
      if (gone) {
        closed.current();
        return undefined;
      }
      setSettled((last) => (last.gone === gone && last.holds === holds ? last : { gone, holds }));
      return undefined;
    }
    const { curve, durationMs } = resolveSeatLayerPickerMotion('sheet', false, 'easeEnter');
    const [x1, y1, x2, y2] = curve.cubicBezier;
    let animation: Animated.CompositeAnimation | undefined;
    let live = true;
    const go = (size: number) => {
      if (!live) return;
      const timing = { duration: durationMs, easing: Easing.bezier(x1, y1, x2, y2), useNativeDriver: false };
      animation = Animated.parallel([
        Animated.timing(room, { ...timing, toValue: size }),
        Animated.timing(ink, { ...timing, toValue: gone ? 0 : 1 }),
      ]);
      animation.start(({ finished }) => {
        if (!finished || !live) return;
        if (gone) closed.current();
        else setSettled({ gone: false, holds });
      });
    };
    way.current = gone || across ? undefined : go;
    if (gone) go(0);
    else if (inner.current?.measure) {
      inner.current.measure((_x, _y, width, height) => go(across ? width : height));
    } else go(natural.current);
    // It has been open or closing: until it is open again it is not at rest.
    if (gone) setSettled((last) => (last.gone ? last : { ...last, gone: true }));
    return () => { live = false; way.current = undefined; animation?.stop(); };
  }, [across, gone, holds, ink, moves, room]);

  return (
    <Animated.View
      accessibilityElementsHidden={gone}
      importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'}
      pointerEvents={gone ? 'none' : 'box-none'}
      style={[
        across ? { flexDirection: 'row' } : undefined,
        // At rest it is as large as what stands in it, and a card under the
        // finger may reach past it.
        moves ? { [across ? 'width' : 'height']: room, opacity: ink, overflow: 'hidden' } : undefined,
      ]}
    >
      <View
        collapsable={false}
        onLayout={({ nativeEvent: { layout } }: LayoutChangeEvent) => {
          const before = natural.current;
          natural.current = across ? layout.width : layout.height;
          if (!moving.current) room.setValue(natural.current);
          else if (before !== natural.current) way.current?.(natural.current);
        }}
        pointerEvents="box-none"
        ref={inner}
      >
        {children}
      </View>
    </Animated.View>
  );
}
