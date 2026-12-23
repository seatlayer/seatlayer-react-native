import React from 'react';
import { StatusBar } from 'react-native';

import { useSeatLayerPickerScope } from './SeatLayerPickerScope';

/**
 * Scope-driven system bar adapter; it owns no viewport space or navigation.
 *
 * The bars stand over the header and under the cart, which keep the picker's
 * own look over the 3D venue, so the bars keep it too.
 */
export function SeatLayerPickerSystemStatusBar(): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const theme = scope.resolvedTheme;
  return (
    <StatusBar
      backgroundColor={theme.colors.background}
      barStyle={theme.themeMode === 'dark' ? 'light-content' : 'dark-content'}
    />
  );
}
