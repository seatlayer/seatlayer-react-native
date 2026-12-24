import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether a screen reader is on. False until the platform has answered. */
export function useSeatLayerPickerScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    let told = false;
    const tell = (enabled: unknown) => { if (live && typeof enabled === 'boolean') setOn(enabled); };
    let subscription: { remove?: () => void } | undefined;
    try {
      subscription = AccessibilityInfo.addEventListener('screenReaderChanged', (enabled) => { told = true; tell(enabled); });
    } catch { /* Not every platform tells of a change. */ }
    try {
      // An answer that comes after a change is older than the change.
      void AccessibilityInfo.isScreenReaderEnabled().then((enabled) => { if (!told) tell(enabled); }, () => undefined);
    } catch { /* A platform that cannot say has none. */ }
    return () => {
      live = false;
      try { subscription?.remove?.(); } catch { /* Best effort. */ }
    };
  }, []);
  return on;
}
