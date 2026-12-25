import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
  type LayoutChangeEvent, type TextStyle,
} from 'react-native';

import { seatLayerPickerFocusOn } from './a11y';
import { seatLayerPickerBoldStyles } from './boldText';
import { SeatLayerPickerCardScroll, type SeatLayerPickerCardMeasures } from './cardScroll';
import { seatLayerPickerColorAlpha } from './colors';
import { seatLayerPickerMarkContrast, seatLayerPickerReadableAccent } from './confirmCardIdentity';
import { seatLayerPickerLineStart, seatLayerPickerScreenSides } from './drawnShape';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerPickerTabletShortestSide } from './options';
import {
  SeatLayerPickerPromptAnswers, SeatLayerPickerPromptButton, type SeatLayerPickerPromptAnswerStyles,
} from './promptAnswers';
import { SeatLayerPickerPromptModal } from './promptModal';
import { normalizeSeatLayerPickerSafeAreaInsets, type SeatLayerPickerSafeAreaInsetInput } from './safeAreaInsets';
import type { SeatLayerConfirmCardProps } from './SeatLayerConfirmCard';
import { useSeatLayerPickerScope } from './SeatLayerPickerScope';
import { resolveSeatLayerPickerStyles } from './styles';
import type { SeatLayerPickerSuiteRequest, SeatLayerSuiteRequestField } from './suiteRequest';
import { SeatLayerSuiteField, type SeatLayerSuiteFieldInput } from './suiteRequestField';
import type { SeatLayerSuiteFormState, SeatLayerSuiteFormStore } from './suiteRequestFormState';
import { seatLayerPickerTokens } from './tokens.g';
import { SeatLayerPickerUiGlyph } from './uiGlyph';

const { radius, size } = seatLayerPickerTokens;

/** How wide the form is in the middle of a large window, and at the foot of a small one. */
const dialogWidth = 440;
const sheetWidth = 640;
/** The room a dialog keeps around it. */
const dialogInset = 24;
/** The one side padding of the form. */
const side = 18;
/** How high its buttons are. */
const answerHeight = 48;
/**
 * Under this much room, a phone on its side over its keyboard, the buttons
 * scroll with the fields: standing still, they would leave no field in sight.
 */
export const seatLayerSuiteFormLowRoom = 300;
/** A modal's window takes the keyboard only a moment after Android has shown it. */
const windowReadyMs = 100;
const order: readonly SeatLayerSuiteRequestField[] = ['name', 'email', 'phone', 'message'];

type FormProps = Readonly<{
  request: SeatLayerPickerSuiteRequest;
  safeAreaInsets?: SeatLayerPickerSafeAreaInsetInput;
  slots?: SeatLayerConfirmCardProps['slots'];
  state: SeatLayerSuiteFormState;
  store: SeatLayerSuiteFormStore;
}>;

/**
 * §3.13.19 — the form that asks the organizer for a suite: a sheet at the foot
 * of a phone, a dialog on a tablet, and "Your request is sent" in its place.
 *
 * It is a modal of its own, so the system's Back brings the card again.
 */
export function SeatLayerSuiteFormModal({ request, safeAreaInsets, slots, state, store }: FormProps): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const { colors } = scope.resolvedTheme;
  const viewport = useWindowDimensions();
  const dialog = Math.min(viewport.width, viewport.height) >= seatLayerPickerTabletShortestSide;
  const insets = normalizeSeatLayerPickerSafeAreaInsets(safeAreaInsets);
  const keyboardUp = useKeyboardUp();
  const [room, setRoom] = useState<number>();
  const resolved = resolveSeatLayerPickerStyles(scope.styles, slots);
  const answerStyles: SeatLayerPickerPromptAnswerStyles = {
    primary: [styles.answer, resolved.confirmCardPrimaryButton],
    primaryText: resolved.confirmCardPrimaryButtonText,
    secondary: [styles.answer, resolved.confirmCardSecondaryButton],
    secondaryText: resolved.confirmCardSecondaryButtonText,
  };
  const leave = useCallback(() => store.close(), [store]);
  const shown = useRef<(() => void) | undefined>(undefined);
  const top = dialog ? side : size.minimumHitTarget;
  const parts = { answerStyles, leave, request, state, store };
  return <SeatLayerPickerPromptModal onBack={leave} onShow={() => shown.current?.()} visible>
    <View style={styles.fill}>
      <Pressable
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onPress={leave}
        style={[StyleSheet.absoluteFill, { backgroundColor: seatLayerPickerColorAlpha(colors.text, .45) }]}
        testID="seatLayerSuiteFormBeside"
      />
      {/* It fills the modal's window, so it lifts the form over the keyboard
          whether the window keeps its size under the keyboard or not. */}
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={styles.fill}>
        <View pointerEvents="box-none" style={[styles.fill, {
          paddingBottom: dialog ? dialogInset + (keyboardUp ? 0 : insets.bottom) : 0,
          paddingTop: insets.top + (dialog ? dialogInset : side),
          ...seatLayerPickerScreenSides(insets, dialog ? dialogInset : 0),
        }]}>
          <View
            onLayout={(event: LayoutChangeEvent) => {
              const next = event.nativeEvent.layout.height;
              if (next > 0) setRoom((current) => current !== undefined && Math.abs(current - next) < .5 ? current : next);
            }}
            pointerEvents="box-none"
            style={[styles.fill, dialog ? styles.middle : styles.foot]}
            testID="seatLayerSuiteFormRoom"
          >
            <View
              accessibilityViewIsModal
              style={[styles.box, dialog ? styles.dialog : styles.sheet, {
                backgroundColor: colors.surface,
                borderColor: colors.divider,
                // The keyboard covers the home bar.
                paddingBottom: dialog || keyboardUp ? 0 : insets.bottom,
              }]}
              testID={dialog ? 'seatLayerSuiteFormDialog' : 'seatLayerSuiteFormSheet'}
            >
              {/* Android draws the ground of a view with a border and round corners a
                  pixel short of every edge. The sheet has a border at its head only, so
                  the page showed at its sides and its foot. */}
              {dialog ? null : <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface }]}
                testID="seatLayerSuiteFormGround"
              />}
              {dialog ? null : <Pressable
                accessibilityLabel={state.answer.sent ? request.form.done : request.form.back}
                accessibilityRole="button"
                onPress={leave}
                style={styles.handleTarget}
              ><View accessible={false} style={[styles.handle, { backgroundColor: colors.divider }]} /></Pressable>}
              {state.answer.sent ? <Sent {...parts} /> : <Fields
                {...parts}
                low={room !== undefined && room - top - (dialog || keyboardUp ? 0 : insets.bottom) < seatLayerSuiteFormLowRoom}
                shown={shown}
              />}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  </SeatLayerPickerPromptModal>;
}

type PartProps = Readonly<{
  answerStyles: SeatLayerPickerPromptAnswerStyles;
  leave: () => void;
  request: SeatLayerPickerSuiteRequest;
  state: SeatLayerSuiteFormState;
  store: SeatLayerSuiteFormStore;
}>;

function Fields({ answerStyles, leave, low, request, shown, state, store }: PartProps & Readonly<{
  /** The buttons scroll with the fields. */
  low: boolean;
  /** Called once the form is on screen. */
  shown: React.MutableRefObject<(() => void) | undefined>;
}>): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const { colors, fontFamily } = scope.resolvedTheme;
  const { form } = request;
  const { answer, sending, typed } = state;
  const title = useRef<Text>(null);
  const inputs = useRef<Partial<Record<SeatLayerSuiteRequestField, SeatLayerSuiteFieldInput | null>>>({});
  const focus = (field: SeatLayerSuiteRequestField) => inputs.current[field]?.focus();

  // Whoever listens starts at the title. Everyone else came to type.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let live = true;
    const start = (reader: boolean) => {
      if (!live) return;
      if (reader) { seatLayerPickerFocusOn(title.current); return; }
      if (typed.name === '') timer = setTimeout(() => focus('name'), windowReadyMs);
    };
    shown.current = () => {
      shown.current = undefined;
      try { void AccessibilityInfo.isScreenReaderEnabled().then(start, () => start(false)); } catch { start(false); }
    };
    return () => { live = false; shown.current = undefined; if (timer !== undefined) clearTimeout(timer); };
  }, []);

  // The field that is typed in stays in sight, however little the keyboard leaves.
  const scroller = useRef<ScrollView>(null);
  const measures = useRef<SeatLayerPickerCardMeasures>({ content: 0, offset: 0, viewport: 0 });
  const places = useRef<Partial<Record<SeatLayerSuiteRequestField, Readonly<{ y: number; height: number }>>>>({});
  const focused = useRef<SeatLayerSuiteRequestField | undefined>(undefined);
  const reveal = () => {
    const at = focused.current === undefined ? undefined : places.current[focused.current];
    const { offset, viewport } = measures.current;
    if (at === undefined || !(viewport > 0)) return;
    const end = at.y + at.height + seen;
    const y = end > offset + viewport ? Math.min(at.y, end - viewport) : at.y < offset ? at.y : undefined;
    if (y !== undefined) scroller.current?.scrollTo?.({ animated: true, y });
  };
  const atEnd = useRef(false);
  const measure = (next: SeatLayerPickerCardMeasures) => {
    const before = measures.current;
    measures.current = next;
    if (atEnd.current && next.content !== before.content) { atEnd.current = false; scroller.current?.scrollToEnd?.(); return; }
    if (next.viewport !== before.viewport) reveal();
  };

  const wasSending = useRef(sending);
  useLayoutEffect(() => {
    const answered = wasSending.current && !sending;
    wasSending.current = sending;
    if (!answered) return;
    if (answer.nameText !== null) focus('name');
    else if (answer.emailText !== null) focus('email');
    else if (answer.messageText !== null && low) {
      // The sentence stands over the buttons, which may be out of sight.
      atEnd.current = true;
      scroller.current?.scrollToEnd?.();
    }
  }, [answer, low, sending]);

  const ink = { color: colors.text, fontFamily };
  const muted = { color: colors.mutedText ?? colors.text, fontFamily };
  const answers = <View key="answers" style={styles.answers}>
    {answer.messageText === null ? null : <Text
      style={[styles.failed, { color: colors.error ?? colors.accent, fontFamily }]} testID="seatLayerSuiteFormFailed"
    >{answer.messageText}</Text>}
    <SeatLayerPickerPromptAnswers
      primary={{ busy: sending, disabled: sending, label: form.send, onPress: () => { void store.send(scope); }, ring: sending }}
      scope={scope}
      secondary={{ busy: false, disabled: false, label: form.back, onPress: leave }}
      styles={answerStyles}
    />
  </View>;
  return <>
    <SeatLayerPickerCardScroll
      ground={colors.surface} nodeID="seatLayerSuiteFormBody" onMeasures={measure} scroller={scroller} typing
    >
      <View key="fields" style={styles.fields}>
        <Text accessibilityRole="header" ref={title} style={[styles.title, ink]}>{form.title}</Text>
        {form.about === '' ? null : <Text style={[styles.about, muted]}>{form.about}</Text>}
        {order.map((field, index) => <SeatLayerSuiteField
          input={(input) => { inputs.current[field] = input; }}
          key={field}
          kind={field}
          label={form[field]}
          limit={form.limits[field]}
          onChange={(text) => store.type(field, text)}
          onFocus={() => { focused.current = field; reveal(); }}
          onLayout={(event) => {
            const { height, y } = event.nativeEvent.layout;
            places.current[field] = { height, y };
            if (focused.current === field) reveal();
          }}
          onNext={order[index + 1] === undefined ? undefined : () => focus(order[index + 1]!)}
          theme={scope.resolvedTheme}
          typed={typed[field]}
          wrong={field === 'name' ? answer.nameText : field === 'email' ? answer.emailText : null}
        />)}
      </View>
      {low ? answers : null}
    </SeatLayerPickerCardScroll>
    {low ? null : answers}
  </>;
}

/** In the form's place once the organizer has it: who answers, and how. */
function Sent({ answerStyles, leave, request }: PartProps): React.ReactElement {
  const scope = useSeatLayerPickerScope();
  const { colors, fontFamily } = scope.resolvedTheme;
  // The keyboard has nothing left to type in.
  useEffect(() => { Keyboard.dismiss(); }, []);
  const middle: TextStyle = { textAlign: 'center' };
  return <ScrollView alwaysBounceVertical={false} contentContainerStyle={styles.sent} style={styles.shrinks} testID="seatLayerSuiteFormSent">
    <View style={[styles.disc, { backgroundColor: seatLayerPickerColorAlpha(colors.accent, .14) }]}>
      <SeatLayerPickerUiGlyph
        color={seatLayerPickerReadableAccent(
          colors.accent, colors.surface, colors.background, colors.text, seatLayerPickerMarkContrast,
        )}
        name="check"
        size={28}
      />
    </View>
    <Text accessibilityRole="header" style={[styles.title, middle, { color: colors.text, fontFamily }]}>{request.name}</Text>
    <Text style={[styles.about, styles.sentWords, middle, { color: colors.mutedText ?? colors.text, fontFamily }]}>{request.form.sent}</Text>
    <SeatLayerPickerPromptButton
      busy={false} disabled={false} label={request.form.done} onPress={leave} primary scope={scope} styles={answerStyles} whole
    />
  </ScrollView>;
}

/** Whether the keyboard is up, or on its way. */
function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const on = (event: Parameters<typeof Keyboard.addListener>[0], next: boolean) => Keyboard.addListener(event, () => setUp(next));
    // Android tells only once it has happened; iOS as it starts.
    const listening = [
      on('keyboardWillShow', true), on('keyboardDidShow', true), on('keyboardWillHide', false), on('keyboardDidHide', false),
    ];
    return () => { for (const listener of listening) listener.remove(); };
  }, []);
  return up;
}

/** What stays in sight under the field that is typed in. */
const seen = 10;

const styles = seatLayerPickerBoldStyles(StyleSheet.create({
  fill: { flex: 1 },
  foot: { alignItems: 'center', justifyContent: 'flex-end' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  box: { flexShrink: 1, overflow: 'hidden', width: '100%' },
  sheet: {
    borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, borderTopWidth: seatLayerPickerLineWidth,
    maxWidth: sheetWidth,
  },
  dialog: { borderRadius: radius.card, borderWidth: seatLayerPickerLineWidth, maxWidth: dialogWidth, paddingTop: side },
  handleTarget: { alignItems: 'center', alignSelf: 'center', height: size.minimumHitTarget, justifyContent: 'center', paddingHorizontal: 24 },
  handle: { borderRadius: radius.pill, height: size.sheetGrabberHeight, width: size.sheetGrabberWidth },
  shrinks: { flexGrow: 0, flexShrink: 1 },
  fields: { paddingBottom: 4, paddingHorizontal: side },
  title: { ...seatLayerPickerLineStart, fontSize: 18, fontWeight: '800', lineHeight: 22.5 },
  about: { ...seatLayerPickerLineStart, fontSize: 13, lineHeight: 19, marginTop: 4 },
  answers: { paddingBottom: side, paddingHorizontal: side },
  answer: { minHeight: answerHeight },
  failed: { ...seatLayerPickerLineStart, fontSize: 13, fontWeight: '600', lineHeight: 18, marginTop: 10 },
  sent: { paddingBottom: side, paddingHorizontal: side, paddingTop: 6 },
  disc: { alignItems: 'center', alignSelf: 'center', borderRadius: 26, height: 52, justifyContent: 'center', marginBottom: 14, width: 52 },
  sentWords: { fontSize: 14, lineHeight: 20, marginBottom: side },
}));
