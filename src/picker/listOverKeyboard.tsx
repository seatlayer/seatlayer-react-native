import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

/**
 * Ends the map's page over the keyboard while the list is up.
 *
 * The page has the list's search field and scrolls its rows itself, so rows
 * under the keyboard can not be reached. Measured once the keyboard stands: an
 * app that makes room for it by itself has done so by then, and nothing is left
 * to give.
 */
export function SeatLayerPickerListOverKeyboard({ children, list }: Readonly<{
  children: React.ReactNode;
  /** Whether the page shows the list now. The map keeps its size. */
  list: boolean;
}>): React.ReactElement {
  const place = useRef<React.ComponentRef<typeof View>>(null);
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    if (!list) return undefined;
    let up = true;
    const shown = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => {
      place.current?.measureInWindow((_x, y, _width, height) => {
        const under = y + height - endCoordinates.screenY;
        if (up) setCovered(Number.isFinite(under) ? Math.min(Math.max(0, under), height) : 0);
      });
    });
    const hidden = Keyboard.addListener('keyboardWillHide', () => setCovered(0));
    // Android names only the end of it.
    const gone = Keyboard.addListener('keyboardDidHide', () => setCovered(0));
    return () => {
      up = false;
      shown.remove();
      hidden.remove();
      gone.remove();
      setCovered(0);
    };
  }, [list]);
  return (
    <View collapsable={false} ref={place} style={styles.fill} testID="seatlayer-list-room">
      <View collapsable={false} style={[styles.fill, covered > 0 ? { marginBottom: covered } : null]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
