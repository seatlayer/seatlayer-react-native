import React from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const device = vi.hoisted(() => ({
  announced: [] as string[], focused: [] as string[], keyboard: new Map<string, () => void>(), reader: false, scrolled: [] as unknown[],
  window: { width: 390, height: 844, fontScale: 1 },
}));

vi.mock('react-native', async () => {
  const { createElement, forwardRef, useImperativeHandle } = await import('react');
  const still = { start: (done?: (result: { finished: boolean }) => void) => done?.({ finished: true }), stop: () => {} };
  const flat = (value: unknown): object => Array.isArray(value) ? Object.assign({}, ...value.map(flat)) : value as object ?? {};
  return {
    AccessibilityInfo: {
      addEventListener: () => ({ remove: () => {} }), announceForAccessibility: (text: string) => { device.announced.push(text); },
      isBoldTextEnabled: async () => false, isReduceMotionEnabled: async () => false, isScreenReaderEnabled: async () => device.reader,
      setAccessibilityFocus: () => { device.focused.push('reader'); },
    },
    ActivityIndicator: 'ActivityIndicator',
    Animated: {
      View: 'Animated.View', Value: class { interpolate() { return 1; } setValue() {} },
      delay: () => still, loop: () => still, sequence: () => still, timing: () => still,
    },
    Easing: { bezier: () => 'easing', inOut: () => 'inOut', ease: 'ease' },
    I18nManager: { isRTL: false }, Image: 'Image',
    Keyboard: {
      addListener: (name: string, listener: () => void) => { device.keyboard.set(name, listener); return { remove: () => device.keyboard.delete(name) }; },
      dismiss: () => { device.focused.push('nothing'); },
    },
    KeyboardAvoidingView: 'KeyboardAvoidingView', Modal: 'Modal', PixelRatio: { getFontScale: () => 1 }, Platform: { OS: 'ios' }, Pressable: 'Pressable',
    ScrollView: forwardRef((props: object, ref) => {
      useImperativeHandle(ref, () => ({ scrollTo: (to: unknown) => device.scrolled.push(to), scrollToEnd: () => device.scrolled.push('end') }));
      return createElement('ScrollView', props);
    }),
    StyleSheet: { create: <T,>(value: T) => value, flatten: flat, hairlineWidth: 1, absoluteFill: {} },
    Text: 'Text',
    TextInput: forwardRef((props: { testID: string }, ref) => {
      useImperativeHandle(ref, () => ({ focus: () => device.focused.push(props.testID.replace('seatLayerSuiteInput-', '')) }));
      return createElement('TextInput', props);
    }),
    View: 'View', findNodeHandle: () => 7, useWindowDimensions: () => device.window,
  };
});

let scope: Record<string, any>;
vi.mock('../src/picker/SeatLayerPickerScope', () => ({
  SeatLayerPickerScopeReprovider: ({ children }: { children: React.ReactNode }) => children,
  useSeatLayerPickerScope: () => scope,
}));

import { SeatLayerPickerPromptOwnership } from '../src/picker/promptOwnership';
import { SeatLayerSuiteRequestCard, type SeatLayerSuiteRequestCardProps } from '../src/picker/SeatLayerSuiteRequestCard';
import { createSeatLayerPickerStringResolver } from '../src/picker/locale';
import { seatLayerSuiteFormLowRoom } from '../src/picker/suiteRequestForm';
import { resolveSeatLayerPickerTheme } from '../src/picker/theme';
import { suitePage, suiteSent } from './fixtures/suiteRequest';

type Page = Awaited<ReturnType<typeof suitePage>>;
let page: Page;
let tree: ReactTestRenderer;
let cues: string[];
let back: () => void;
let bands: number[];

/** The part of the picker's scope the card uses, over a real controller. */
function Picker(props: SeatLayerSuiteRequestCardProps): React.ReactElement {
  const snapshot = React.useSyncExternalStore(page.controller.subscribe, page.controller.getSnapshot);
  const [prompt, setPrompt] = React.useState<unknown>(null);
  const prompts = React.useRef(new SeatLayerPickerPromptOwnership()).current;
  back = () => { if (prompts.dismissActive()) setPrompt(null); };
  const claimPrompt = React.useCallback((owner: string, kind: string, context: unknown) => {
    const lease = prompts.claim(owner, kind, context);
    return lease && {
      dismiss: () => { if (prompts.dismiss(lease)) setPrompt(null); return true; }, lease,
      open: () => { setPrompt(prompts.asPresentation(lease)); return true; },
    };
  }, [prompts]);
  scope = {
    ...scope, claimPrompt, controller: page.controller, presentation: { prompt, sheet: 'collapsed' }, snapshot,
    emitHaptic: (cue: string) => { cues.push(cue); },
  };
  return React.createElement(SeatLayerSuiteRequestCard, { onBandChange: (band) => bands.push(band), ...props });
}

async function open(options: Parameters<typeof suitePage>[0] = {}, props: SeatLayerSuiteRequestCardProps = {}): Promise<void> {
  page = await suitePage(options);
  await act(async () => { tree = create(React.createElement(Picker, props), { createNodeMock: () => ({}) }); });
  await act(async () => { page.ask(); });
}

const last = <T,>(list: readonly T[]): T | undefined => list[list.length - 1];
const native = (type: string): ReactTestInstance[] => tree.root.findAll((node) => (node.type as unknown) === type);
const words = (node: ReactTestInstance | string): string => typeof node === 'string' ? node : node.children.map(words).join('');
const texts = (): string[] => native('Text').map(words).filter(Boolean);
const button = (label: string): ReactTestInstance | undefined => native('Pressable').find((node) => node.props.accessibilityLabel === label);
const press = async (label: string) => { await act(async () => { button(label)!.props.onPress(); }); };
const byId = (id: string): ReactTestInstance => tree.root.findAll((node) => node.props.testID === id && typeof node.type === 'string')[0]!;
const card = () => byId('seatLayerSuiteRequestCard');
const form = () => native('Modal')[0];
const input = (field: string) => byId(`seatLayerSuiteInput-${field}`);
const type = async (field: string, text: string) => { await act(async () => { input(field).props.onChangeText(text); }); };
const style = (node: ReactTestInstance): Record<string, unknown> => Object.assign({}, ...[node.props.style].flat(9));
const layout = (height: number, width = 390, y = 0) => ({ nativeEvent: { layout: { height, width, x: 0, y } } });
const wait = async (ms: number) => { await act(async () => { await new Promise((resolve) => { setTimeout(resolve, ms); }); }); };

beforeEach(() => {
  device.announced.length = 0; device.focused.length = 0; device.scrolled.length = 0; device.reader = false;
  device.window = { width: 390, height: 844, fontScale: 1 };
  cues = []; bands = [];
  scope = {
    clearError: () => {}, isBusy: false, isReady: true, readOnly: false, reportError: vi.fn(), sessionId: 1, styles: {},
    resolvedTheme: resolveSeatLayerPickerTheme({ mode: 'light' } as never),
    strings: createSeatLayerPickerStringResolver({ locale: 'en' }),
  };
});
afterEach(() => { act(() => tree.unmount()); page.controller.dispose(); });

describe('the card of a suite without a price', () => {
  it('says the suite in the page’s words, and no price', async () => {
    await open();
    const said = texts();
    const lines = (id: string) => words(byId(id));
    expect(['seatLayerConfirmPlace', 'seatLayerConfirmTitle', 'seatLayerConfirmPrice', 'seatLayerSuiteRequestAsk'].map(lines))
      .toEqual(['Whole suite · 12 guests', 'Suite 4', 'Price on request', 'Ask for this suite']);
    expect(said).toEqual(expect.arrayContaining(['Rows A–B, seats 1–6', 'Private bar and parking', 'Look around']));
    expect(said.join('|')).not.toMatch(/€|EUR/);
    // The words that stand where a price would are no figure, and not as loud as one.
    const [name, price] = ['seatLayerConfirmTitle', 'seatLayerConfirmPrice'].map((id) => style(byId(id)) as { fontSize: number; fontVariant?: unknown });
    expect(price!.fontSize).toBeLessThan(name!.fontSize);
    expect(price!.fontVariant).toBeUndefined();
    expect(byId('seatLayerConfirmTick')).toBeUndefined();
    expect(byId('seatLayerConfirmTogether')).toBeUndefined();
    expect(style(byId('seatLayerConfirmDot')).backgroundColor).toBe('rgba(51, 102, 153, 1)');
    expect(card().props.accessibilityLabel).toBe('Suite 4 · Whole suite · 12 guests · Price on request');
    expect(cues).toEqual(['cardArrived']);
  });

  it('waits behind the view from a seat, with what was typed', async () => {
    await open();
    await press('Ask for this suite');
    await type('name', 'Ada');
    await press('Back');
    await act(async () => { page.event('seatView.changed', { seatView: { seatId: 's4-2' } }); });
    expect(tree.toJSON()).toBeNull();
    await act(async () => { page.event('seatView.changed', { seatView: null }); });
    await press('Ask for this suite');
    expect(input('name').props.defaultValue).toBe('Ada');
    expect(cues).toEqual(['cardArrived']);
  });

  it('draws nothing without a suite, and in a picker to look at only', async () => {
    await open();
    await act(async () => { await page.controller.dismissSuiteRequest(); });
    expect(tree.toJSON()).toBeNull();
    scope = { ...scope, readOnly: true };
    await act(async () => { page.ask(); });
    expect(tree.toJSON()).toBeNull();
  });

  it('leaves by ×, by Back and by the reader’s own action, and gives the suite back', async () => {
    await open();
    const leave = [
      () => button('Cancel')!.props.onPress(),
      () => back(),
      () => card().props.onAccessibilityAction({ nativeEvent: { actionName: 'cancel' } }),
    ];
    for (const [index, way] of leave.entries()) {
      cues = [];
      if (index > 0) await act(async () => { page.ask(); });
      expect(card()).toBeDefined();
      await act(async () => { way(); });
      expect(page.controller.getSuiteRequest()).toBeNull();
      expect(tree.toJSON()).toBeNull();
      expect(last(cues)).toBe('cardCancelled');
      expect(page.givenBack()).toHaveLength(index + 1);
    }
  });

  it('looks at the suite in 3D, and in 3D from its seat', async () => {
    await open();
    await press('Look around');
    expect(page.commands.find(({ type: name }) => name === 'picker.setBuyerView')?.payload).toMatchObject({ view: 'venue3d', flyToSeatId: 's4-2' });
    await act(async () => { page.show({ buyerView: 'venue3d' }); });
    expect(button('Look around')).toBeUndefined();
    await press('View from this seat');
    expect(page.commands.find(({ type: name }) => name === 'picker.openSeatView')?.payload).toEqual({ seatId: 's4-2' });
  });

  it('offers the view from its seat where the venue is not shown in 3D', async () => {
    await open({}, { show3D: false });
    expect(button('Look around')).toBeUndefined();
    expect(button('View from this seat')).toBeDefined();
    await act(async () => { tree.update(React.createElement(Picker, { show3D: false, showSeatView: false })); });
    expect(button('View from this seat')).toBeUndefined();
    expect(button('Ask for this suite')).toBeDefined();
  });

  it('tells the layout what it covers, and starts again for another suite', async () => {
    await open();
    act(() => { card().props.onLayout(layout(180)); });
    expect(last(bands)).toBeGreaterThan(180);
    await act(async () => { page.ask({ id: 'sec5', name: 'Suite 5', seatId: 's5-1', seatIds: ['s5-1'] }); });
    expect(words(byId('seatLayerConfirmTitle'))).toBe('Suite 5');
    expect(cues).toEqual(['cardArrived', 'cardArrived']);
    expect(page.givenBack()).toEqual([]);
  });
});

describe('the form that asks for it', () => {
  const ask = () => press('Ask for this suite');

  it('names its fields, their keyboards, what the system fills in and how much they take', async () => {
    await open();
    await ask();
    expect(form()!.props.visible).toBe(true);
    expect(texts()).toEqual(expect.arrayContaining(['Ask for Suite 4', '12 guests · Suite level', 'Name', 'Email', 'Phone (optional)', 'Message (optional)', 'Back', 'Send request']));
    expect(input('name').props).toMatchObject({ accessibilityLabel: 'Name', autoCapitalize: 'words', autoComplete: 'name', maxLength: 12, returnKeyType: 'next', textContentType: 'name' });
    expect(input('email').props).toMatchObject({ autoCapitalize: 'none', autoComplete: 'email', keyboardType: 'email-address', maxLength: 254, textContentType: 'emailAddress' });
    expect(input('phone').props).toMatchObject({ autoComplete: 'tel', keyboardType: 'phone-pad', maxLength: 40, textContentType: 'telephoneNumber' });
    expect(input('message').props).toMatchObject({ maxLength: 1000, multiline: true });
    for (const field of ['name', 'email', 'phone', 'message']) expect(style(input(field)).minHeight).toBeGreaterThanOrEqual(48);
    // One thing to read for each field.
    for (const text of ['Name', 'Email']) expect(native('Text').find((node) => words(node) === text)!.props.accessible).toBe(false);
  });

  it('starts in the name, and with a screen reader at the title', async () => {
    await open();
    await ask();
    device.focused.length = 0;
    await act(async () => { form()!.props.onShow(); });
    await wait(130);
    expect(device.focused).toEqual(['name']);
    await act(async () => { form()!.props.onRequestClose(); });
    device.reader = true;
    await ask();
    device.focused.length = 0;
    await act(async () => { form()!.props.onShow(); });
    await wait(130);
    expect(device.focused).toEqual(['reader']);
  });

  it('goes from field to field with the keyboard', async () => {
    await open();
    await ask();
    device.focused.length = 0;
    for (const field of ['name', 'email', 'phone']) input(field).props.onSubmitEditing();
    expect(device.focused).toEqual(['email', 'phone', 'message']);
    expect(input('message').props.onSubmitEditing).toBeUndefined();
  });

  it.each(['light', 'dark'])('steps the page back behind it in %s colours', async (mode) => {
    scope = { ...scope, resolvedTheme: resolveSeatLayerPickerTheme({ mode } as never) };
    await open();
    await ask();
    expect(style(byId('seatLayerSuiteFormBeside')).backgroundColor).toBe('rgba(0, 0, 0, 0.45)');
  });

  it('keeps what was typed when the buyer looks at the card again, as long as the card is', async () => {
    await open();
    for (const way of [() => press('Back'), () => act(async () => { form()!.props.onRequestClose(); }), () => act(async () => { byId('seatLayerSuiteFormBeside').props.onPress(); })]) {
      await ask();
      await type('name', 'Ada');
      await way();
      expect(form()).toBeUndefined();
      expect(card()).toBeDefined();
    }
    await ask();
    expect(input('name').props.defaultValue).toBe('Ada');
    // A letter typed since does not start the field again.
    await type('name', 'Ada L');
    expect(input('name').props.defaultValue).toBe('Ada');
    await press('Back');
    await press('Cancel');
    await act(async () => { page.ask(); });
    await ask();
    expect(input('name').props.defaultValue).toBe('');
  });

  it('says what is wrong beside each field, and is sent once right', async () => {
    await open({
      answer: ({ email, name }) => ({
        sent: name !== '' && email !== '', fields: { ...(name === '' ? { name: 'Add your name' } : {}), ...(email === '' ? { email: 'Add your email address' } : {}) },
      }),
    });
    await ask();
    device.focused.length = 0;
    await press('Send request');
    expect(texts()).toEqual(expect.arrayContaining(['Add your name', 'Add your email address']));
    expect(device.focused).toEqual(['name']);
    const { error } = scope.resolvedTheme.colors;
    expect(style(input('name')).borderColor).toBe(error);
    expect(input('name').props.accessibilityLabel).toBe('Name, Add your name');
    await type('name', '  Ada ');
    expect(texts()).not.toContain('Add your name');
    expect(texts()).toContain('Add your email address');
    await press('Send request');
    expect(last(device.focused)).toBe('email');
    await type('email', 'ada@example.com');
    await type('phone', '+49 30');
    await type('message', 'A cake, please');
    await press('Send request');
    expect(last(page.requests())).toEqual({ suiteId: 'sec4', name: 'Ada', email: 'ada@example.com', phone: '+49 30', message: 'A cake, please' });
    expect(texts()).toEqual(expect.arrayContaining(['Suite 4', suiteSent, 'Done']));
    expect(native('TextInput')).toHaveLength(0);
    expect(last(cues)).toBe('seatConfirmed');
    // Said once, after what the card said of itself when it came.
    expect(device.announced).toEqual(['Suite 4 · Whole suite · 12 guests · Price on request', suiteSent]);
    await press('Done');
    expect(tree.toJSON()).toBeNull();
    expect(page.givenBack()).toEqual(['s4-2']);
    // Nothing of it is in the next one.
    await act(async () => { page.ask({ id: 'sec5', name: 'Suite 5', seatId: 's5-1', seatIds: [] }); });
    await ask();
    for (const field of ['name', 'email', 'phone', 'message']) expect(input(field).props.defaultValue).toBe('');
    expect(texts()).toContain('Ask for Suite 5');
  });

  it('waits for the answer once, and tells it even after Back', async () => {
    let answer!: (value: unknown) => void;
    await open({ answer: () => new Promise((resolve) => { answer = resolve; }) });
    await ask();
    await type('name', 'Ada');
    await press('Send request');
    expect(button('Send request')!.props).toMatchObject({ accessibilityState: { busy: true, disabled: true }, disabled: true });
    expect(native('ActivityIndicator')).toHaveLength(1);
    await press('Send request');
    expect(page.requests()).toHaveLength(1);
    await press('Back');
    expect(form()).toBeUndefined();
    await act(async () => { answer({ sent: true }); await Promise.resolve(); });
    await wait(1);
    expect(texts()).toContain(suiteSent);
    // Back closes the form and the card: the organizer has the request.
    await act(async () => { form()!.props.onRequestClose(); });
    expect(tree.toJSON()).toBeNull();
  });

  it('says why a request was refused, and that a line was lost', async () => {
    let lost = false;
    await open({ answer: () => { if (lost) throw new Error('no answer'); return { sent: false, messageText: 'This suite is taken.' }; } });
    await ask();
    await press('Send request');
    expect(texts()).toContain('This suite is taken.');
    expect(last(device.announced)).toBe('This suite is taken.');
    lost = true;
    await press('Send request');
    expect(texts()).toContain('Check your connection and try again.');
    expect(texts()).not.toContain('This suite is taken.');
    expect(scope.reportError).not.toHaveBeenCalled();
    expect(button('Send request')!.props.disabled).toBe(false);
  });

  it('goes with the page it was for', async () => {
    await open();
    await ask();
    await act(async () => { await page.hello(); });
    expect(tree.toJSON()).toBeNull();
  });

  it('scrolls its buttons with the fields on a phone on its side, and no field starts again', async () => {
    device.window = { width: 844, height: 390, fontScale: 1 };
    await open();
    await ask();
    const inBody = (label: string) => byId('seatLayerSuiteFormBody').findAll((node) => node.props.accessibilityLabel === label).length > 0;
    const before = input('email');
    act(() => { byId('seatLayerSuiteFormRoom').props.onLayout(layout(seatLayerSuiteFormLowRoom + 60)); });
    expect(inBody('Send request')).toBe(false);
    act(() => { byId('seatLayerSuiteFormRoom').props.onLayout(layout(170)); });
    expect(inBody('Send request')).toBe(true);
    expect(input('email')).toBe(before);
    // The field that is typed in is brought back into the strip that is left.
    act(() => {
      byId('seatLayerSuiteField-email').props.onLayout(layout(80, 390, 150));
      input('email').props.onFocus();
      byId('seatLayerSuiteFormBody').props.onLayout(layout(126));
    });
    expect(device.scrolled).toContainEqual({ animated: true, y: 114 });
    expect(style(input('email'))).toMatchObject({ borderColor: scope.resolvedTheme.colors.accent, borderWidth: 2 });
  });

  it('is a sheet on a phone, clear of the home bar until the keyboard covers it, and a dialog on a tablet', async () => {
    await open({}, { safeAreaInsets: { bottom: 34, left: 0, right: 0, top: 47 } });
    await ask();
    expect(byId('seatLayerSuiteFormDialog')).toBeUndefined();
    expect(style(byId('seatLayerSuiteFormSheet'))).toMatchObject({ maxWidth: 640, paddingBottom: 34 });
    // Painted to the edges of the screen by a view without a border.
    expect(style(byId('seatLayerSuiteFormGround')).backgroundColor)
      .toBe(style(byId('seatLayerSuiteFormSheet')).backgroundColor);
    expect(native('KeyboardAvoidingView')[0]!.props.behavior).toBe('padding');
    act(() => device.keyboard.get('keyboardDidShow')!());
    expect(style(byId('seatLayerSuiteFormSheet')).paddingBottom).toBe(0);
    act(() => device.keyboard.get('keyboardDidHide')!());
    expect(style(byId('seatLayerSuiteFormSheet')).paddingBottom).toBe(34);
    device.window = { width: 1024, height: 768, fontScale: 1 };
    await press('Back');
    await ask();
    expect(byId('seatLayerSuiteFormSheet')).toBeUndefined();
    expect(byId('seatLayerSuiteFormGround')).toBeUndefined();
    expect(style(byId('seatLayerSuiteFormDialog')).maxWidth).toBe(440);
  });

  it('grows with the text', async () => {
    device.window = { width: 390, height: 844, fontScale: 2 };
    await open();
    await ask();
    expect(style(input('name')).minHeight).toBeGreaterThanOrEqual(70);
    const drawn = byId('seatLayerSuiteFormBody').findAll((child) => (child.type as unknown) === 'Text');
    expect(drawn).toHaveLength(6);
    for (const node of drawn) {
      expect(node.props.numberOfLines).toBeUndefined();
      expect(node.props.maxFontSizeMultiplier).toBeUndefined();
    }
  });
});
