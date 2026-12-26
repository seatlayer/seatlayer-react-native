import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { seatLayerRendererAllowsNavigation } from '../rendererMessageSource';
import { seatLayerMobileOrigin, seatLayerMobilePageUrl } from '../types';

/** The map's files stay fresh in the web view's cache for an hour. */
const freshMs = 55 * 60_000;
/** The page runs its files once in this time, so the next one starts from what the system keeps of that. */
const settleMs = 2_000;
/** A page that has not come by now is no help any more. */
const giveUpMs = 30_000;

let freshUntil = 0;

/** @internal For tests. */
export function resetSeatLayerPickerPrewarm(): void {
  freshUntil = 0;
}

/**
 * Prepares the picker while the buyer reads the screen before it. Render it once
 * on that screen, anywhere: it takes no room, shows nothing and is not read out.
 *
 * It opens the map's own page in a web view nobody sees, which starts the
 * system's web engine and puts the map's files into the web view's own cache,
 * where the picker finds them. `SeatLayerRuntimePrewarm` can't do either: what
 * JavaScript fetches lands in another cache. The page hears no event key, no
 * publishable key and no token, and the web view is gone two seconds after the
 * page has come. Within the next hour another one does nothing.
 */
export function SeatLayerPickerPrewarm(): React.ReactElement | null {
  const [state, setState] = useState<'loading' | 'loaded' | 'done'>(() =>
    Date.now() < freshUntil ? 'done' : 'loading',
  );

  useEffect(() => {
    if (state === 'done') return undefined;
    const timer = setTimeout(() => setState('done'), state === 'loaded' ? settleMs : giveUpMs);
    return () => clearTimeout(timer);
  }, [state]);

  if (state === 'done') return null;
  const drop = (): void => setState('done');
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      pointerEvents='none'
      style={styles.unseen}
    >
      <WebView
        source={{ uri: seatLayerMobilePageUrl }}
        originWhitelist={[seatLayerMobileOrigin]}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode='never'
        allowFileAccess={false}
        allowUniversalAccessFromFileURLs={false}
        setSupportMultipleWindows={false}
        onLoad={() => {
          freshUntil = Date.now() + freshMs;
          setState('loaded');
        }}
        onError={drop}
        onHttpError={() => {
          freshUntil = 0;
          drop();
        }}
        onContentProcessDidTerminate={drop}
        onRenderProcessGone={drop}
        onShouldStartLoadWithRequest={(request) =>
          seatLayerRendererAllowsNavigation(undefined, request.url)
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  unseen: {
    height: 1,
    opacity: 0,
    overflow: 'hidden',
    position: 'absolute',
    width: 1,
  },
});
