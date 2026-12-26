import type * as ReactTypes from 'react';

import { pickerBridgeProfile } from '../../src/bridge/profile';
import { seatLayerPickerSnapshotSchema } from '../../src/picker/models';

type Raw = Record<string, any>;
export type WholePickerFrame = Readonly<{ k: string; t: string; id?: string; p?: any }>;

/** What the doubles read and record, for the whole ready-made picker with nothing else replaced. */
export const wholePicker = {
  window: { width: 390, height: 844, fontScale: 1 },
  /** Every map page that was opened, in order. */
  pages: [] as WholePickerPage[],
  /** Who asked to hear that the app went to the background, or came back. */
  appState: new Set<(state: string) => void>(),
  /** What the pages can do beside what every one of them can: capabilities, and commands. */
  speaks: { capabilities: [] as string[], commands: [] as string[] },
  /** What a ref to a view holds: nothing is laid out here, so a test says what is measured. */
  node: null as unknown,
  /** Every sentence that a screen reader was given. */
  said: [] as string[],
  /** Who hears the Back button of the phone, the last one first. */
  back: [] as (() => boolean)[],
};

/** React Native without a screen: host names for its parts, and motion that is over at once. */
export function nativeDouble(): Record<string, unknown> {
  const quiet = { remove: () => undefined };
  class Value {
    private readonly listeners = new Map<string, (event: { value: number }) => void>();
    constructor(public value: number) {}
    setValue(value: number): void {
      this.value = value;
      for (const listener of this.listeners.values()) listener({ value });
    }
    interpolate(): number { return 1; }
    stopAnimation(done?: (value: number) => void): void { done?.(this.value); }
    addListener(listener: (event: { value: number }) => void): string {
      const id = String(this.listeners.size + 1);
      this.listeners.set(id, listener);
      return id;
    }
    removeListener(id: string): void { this.listeners.delete(id); }
  }
  type Motion = Readonly<{ start: (done?: (result: { finished: boolean }) => void) => void; stop: () => void }>;
  const motion = (run: () => void): Motion => ({
    start: (done) => { run(); done?.({ finished: true }); }, stop: () => undefined,
  });
  const same = (value: number) => value;
  const to = (target: Value, config: { toValue: number }) => motion(() => target.setValue(config.toValue));
  return {
    AccessibilityInfo: {
      addEventListener: () => quiet, announceForAccessibility: (words: string) => { wholePicker.said.push(words); }, isBoldTextEnabled: async () => false,
      isReduceMotionEnabled: async () => false, isScreenReaderEnabled: async () => false, setAccessibilityFocus: () => undefined,
    },
    ActivityIndicator: 'ActivityIndicator',
    Animated: {
      Image: 'Animated.Image', ScrollView: 'Animated.ScrollView', Text: 'Animated.Text', View: 'Animated.View', Value,
      delay: () => motion(() => undefined), loop: () => motion(() => undefined), spring: to, timing: to,
      parallel: (all: Motion[]) => motion(() => all.forEach((one) => one.start())),
      sequence: (all: Motion[]) => motion(() => all.forEach((one) => one.start())),
    },
    AppState: {
      currentState: 'active',
      addEventListener: (_type: string, listener: (state: string) => void) => {
        wholePicker.appState.add(listener);
        return { remove: () => { wholePicker.appState.delete(listener); } };
      },
    },
    BackHandler: {
      addEventListener: (_type: string, listener: () => boolean) => {
        wholePicker.back.unshift(listener);
        return { remove: () => { wholePicker.back = wholePicker.back.filter((item) => item !== listener); } };
      },
    },
    Dimensions: { get: () => wholePicker.window },
    Easing: { bezier: () => same, cubic: same, ease: same, inOut: () => same, linear: same, out: () => same },
    I18nManager: { isRTL: false },
    Image: 'Image', KeyboardAvoidingView: 'KeyboardAvoidingView', Modal: 'Modal', Pressable: 'Pressable', SafeAreaView: 'SafeAreaView',
    ScrollView: 'ScrollView', StatusBar: 'StatusBar', Text: 'Text', TextInput: 'TextInput', View: 'View',
    Keyboard: { addListener: () => quiet, dismiss: () => undefined },
    PanResponder: { create: () => ({ panHandlers: {} }) },
    PixelRatio: { get: () => 2, getFontScale: () => 1, roundToNearestPixel: (value: number) => value },
    Platform: { OS: 'ios', select: (choice: Raw) => choice.ios ?? choice.default },
    StyleSheet: {
      absoluteFill: { position: 'absolute' }, absoluteFillObject: { position: 'absolute' }, create: <T>(value: T) => value,
      flatten: (value: unknown) => Object.assign({}, ...[value].flat(9).filter(Boolean)), hairlineWidth: 1,
    },
    findNodeHandle: () => null, useColorScheme: () => 'light', useWindowDimensions: () => wholePicker.window,
  };
}

/** The web view: each one mounted is a page of its own. */
export function webViewDouble(React: typeof ReactTypes): Record<string, unknown> {
  return {
    WebView: class extends React.Component<Raw> {
      private readonly page: WholePickerPage;
      constructor(props: Raw) {
        super(props);
        this.page = new WholePickerPage((name, event) => this.props[name]({ nativeEvent: { url: this.props.source.uri, ...event } }));
        wholePicker.pages.push(this.page);
      }
      injectJavaScript(script: string): void {
        this.page.sent(JSON.parse(JSON.parse(/recv\((".*")\); true;$/s.exec(script)![1]!) as string) as WholePickerFrame);
      }
      override render(): ReactTypes.ReactNode { return React.createElement('web-view'); }
    },
  };
}

const profile = pickerBridgeProfile({ config: { enable3D: true, enableSeatView: true } });
const hello = {
  protocol: { min: 2, max: 2 },
  capabilities: [
    ...profile.requiredCapabilities, 'access-needs-v1', 'availability-refresh-v1', 'ga', 'hold-mark-booked-v1',
    'native-chrome-contract-v1', 'native-seat-view-chrome-v1', 'suite-ask-v1', 'tiers', 'venue-3d-controls-v1',
    'venue-3d-places-v1', 'viewport-insets-v1', 'zoom',
  ],
  commands: [
    ...profile.requiredCommands, 'picker.markBooked', 'picker.refreshAvailability', 'picker.requestSuite',
    'picker.setViewportInsets', 'refreshAccess',
  ],
  events: ['sys.ready', 'ga.click', 'picker.notice', 'picker.snapshot', 'seat.retap', 'seatView.changed', 'suite.ask'],
};

/** A map page that answers every command, with the event it is told to have. */
export class WholePickerPage {
  readonly frames: WholePickerFrame[] = [];
  /** What the page says to a command, beside its snapshot. */
  readonly answers: Record<string, (payload: Raw) => Raw | Promise<Raw>> = {};
  private now: Raw = {};
  private count = 0;

  constructor(private readonly tell: (name: string, event: Raw) => void) {}

  sent(frame: WholePickerFrame): void {
    this.frames.push(frame);
    if (frame.k !== 'cmd') return;
    void Promise.resolve().then(() => this.answers[frame.t]?.(frame.p ?? {})).then(
      (answer) => this.say({ sl: 1, k: 'res', t: frame.t, id: frame.id, p: { snapshot: this.snapshot(), ...answer } }),
      (error: Raw) => this.say({ sl: 1, k: 'err', t: frame.t, id: frame.id, p: { code: error.code, message: error.message } }),
    );
  }

  /** How often the picker sent `command`. */
  asked(command: string): number {
    return this.frames.filter((frame) => frame.t === command).length;
  }

  /** What the picker said with `command`, in order. */
  told(command: string): any[] {
    return this.frames.filter((frame) => frame.t === command).map((frame) => frame.p);
  }

  hello(): void {
    const { capabilities, commands } = wholePicker.speaks;
    this.say({ sl: 1, k: 'hello', t: 'hello', p: {
      ...hello, capabilities: [...hello.capabilities, ...capabilities], commands: [...hello.commands, ...commands],
    } });
  }

  ready(state: Raw = {}): void {
    this.now = state;
    this.event('sys.ready', { protocol: 2, snapshot: this.snapshot() });
  }

  /** `more` stands over what the page said before, from its next answer on. */
  has(more: Raw): void { this.now = { ...this.now, ...more }; }

  /** The page has something new, and says so. */
  show(more: Raw): void {
    this.has(more);
    this.event('picker.snapshot', this.snapshot());
  }

  event(type: string, payload: unknown): void {
    this.count += 1;
    this.say({ sl: 1, k: 'evt', t: type, n: this.count, p: payload });
  }

  /** The page could not be loaded. */
  failed(): void { this.tell('onError', { description: 'no route to the host' }); }

  private say(frame: Raw): void { this.tell('onMessage', { data: JSON.stringify(frame) }); }

  private snapshot(): Raw {
    this.count += 1;
    return {
      schema: seatLayerPickerSnapshotSchema, sessionId: 'session', revision: this.count, branding: {},
      event: { key: 'ev', name: 'Event', currency: 'EUR' }, catalog: wholePickerCatalog, map: { buyerView: 'map' },
      features: { accessibilityFilter: true, ga: true, seatView: true, tiers: true, venue3d: true }, selection: { seats: [] }, cart: { items: [] }, hold: {}, access: {},
      ...this.now,
    };
  }
}

export const wholePickerCatalog = {
  categories: [{ key: 'standard', label: 'Standard', color: '#336699', price: 70, available: 40 }],
  sections: [{ id: 'stalls', label: 'Stalls', seatsLeft: 40 }],
};

export const wholePickerSeat = (id: string, more: Raw = {}): Raw => ({
  id, label: id, objectId: id, objectType: 'seat', categoryKey: 'standard', price: 70, currency: 'EUR', ...more,
});

export const wholePickerTicket = (id: string): Raw => ({
  lineKey: id, label: id, objectId: id, seatId: id, objectType: 'seat', categoryKey: 'standard', unitPrice: 70, currency: 'EUR', quantity: 1,
});
