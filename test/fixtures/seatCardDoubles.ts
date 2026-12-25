/** What the seat card's tests put in the place of React Native, and what they record of it. */

export type Motion = Readonly<{ delay: number; duration: number; toValue: number }>;

interface Double {
  /** What `useSeatLayerPickerScope` gives the card. */
  scope: any;
  window: { width: number; height: number; fontScale: number };
  /** The buyer asked for less movement. */
  reduced: boolean;
  /** Every motion that was started, and every one that would never end. */
  readonly started: Motion[];
  loops: number;
  /** With `waits`, a motion ends when the test says so. */
  waits: boolean;
  readonly waiting: (() => void)[];
  focused: number;
  readonly said: string[];
  readonly nativeSide: { isRTL: boolean };
  reset(): void;
}

export const seatCardDouble: Double = {
  scope: undefined,
  window: { width: 390, height: 844, fontScale: 1 },
  reduced: false,
  started: [],
  loops: 0,
  waits: false,
  waiting: [],
  focused: 0,
  said: [],
  nativeSide: { isRTL: false },
  reset() {
    this.window = { width: 390, height: 844, fontScale: 1 };
    this.reduced = false;
    this.started.length = 0;
    this.loops = 0;
    this.waits = false;
    this.waiting.length = 0;
    this.focused = 0;
    this.said.length = 0;
    this.nativeSide.isRTL = false;
  },
};

/** React Native without a screen. A motion is over at once unless the test makes it wait. */
export function seatCardNative(): Record<string, unknown> {
  class Value {
    constructor(public value: number) {}
    setValue(next: number): void { this.value = next; }
    stopAnimation(): void { /* nothing runs */ }
    interpolate({ inputRange = [0, 1], outputRange }: { inputRange?: number[]; outputRange: (number | string)[] }): number | string {
      const end = Math.max(1, inputRange.findIndex((edge) => this.value <= edge));
      const [from, to] = [outputRange[end - 1], outputRange[end]];
      if (typeof from !== 'number' || typeof to !== 'number') return to!;
      const [low, high] = [inputRange[end - 1]!, inputRange[end]!];
      return from + (to - from) * (this.value - low) / (high - low);
    }
  }
  type Done = (result: { finished: boolean }) => void;
  const timing = (value: Value, config: { delay?: number; duration?: number; toValue: number }) => {
    let live = true;
    return {
      start: (done?: Done) => {
        seatCardDouble.started.push({ delay: config.delay ?? 0, duration: config.duration ?? 0, toValue: config.toValue });
        const end = () => { if (!live) return; live = false; value.setValue(config.toValue); done?.({ finished: true }); };
        if (seatCardDouble.waits) seatCardDouble.waiting.push(end); else end();
      },
      stop: () => { live = false; },
    };
  };
  return {
    AccessibilityInfo: {
      addEventListener: () => ({ remove: () => undefined }),
      announceForAccessibility: (words: string) => { seatCardDouble.said.push(words); },
      isBoldTextEnabled: async () => false,
      isReduceMotionEnabled: async () => seatCardDouble.reduced,
      setAccessibilityFocus: () => { seatCardDouble.focused += 1; },
    },
    Animated: {
      Text: 'Animated.Text', View: 'Animated.View', Value, timing, spring: timing,
      loop: () => { seatCardDouble.loops += 1; return { start: () => undefined, stop: () => undefined }; },
    },
    BackHandler: { addEventListener: () => ({ remove: () => undefined }) },
    Easing: { bezier: () => (value: number) => value, linear: (value: number) => value },
    I18nManager: seatCardDouble.nativeSide,
    Image: 'Image', Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView', Text: 'Text', TextInput: 'TextInput', View: 'View',
    PixelRatio: { get: () => 2, getFontScale: () => seatCardDouble.window.fontScale, roundToNearestPixel: (value: number) => value },
    Platform: { OS: 'ios', select: (choice: Record<string, unknown>) => choice.ios ?? choice.default },
    StyleSheet: {
      absoluteFill: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }, create: <T>(value: T) => value,
      flatten: (value: unknown) => Object.assign({}, ...[value].flat(9).filter(Boolean)), hairlineWidth: 1,
    },
    findNodeHandle: () => 7,
    useColorScheme: () => 'light',
    useWindowDimensions: () => seatCardDouble.window,
  };
}
