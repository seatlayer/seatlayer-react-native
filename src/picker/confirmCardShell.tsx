import React from 'react';
import {
  Animated, StyleSheet, View, useWindowDimensions,
  type GestureResponderEvent, type StyleProp, type ViewStyle,
} from 'react-native';

import { seatLayerPickerAnnounce, seatLayerPickerFocusOn, seatLayerPickerScaledExtent } from './a11y';
import type { SeatLayerPickerBlockedRegionBinding } from './blockedRegionsContext';
import { useSeatLayerPickerBesideSeat, useSeatLayerPickerBesideSeatRoom } from './besideSeat';
import type { SeatLayerPickerHeldCard } from './cardPresence';
import { SeatLayerPickerCardScroll } from './cardScroll';
import { ConfirmCardClose, ConfirmCardGo, type ConfirmAnswer, type ConfirmCardLook } from './confirmCardAnswers';
import { useSeatLayerPickerCardDrag } from './confirmCardDrag';
import { ConfirmCardSurface } from './confirmCardFace';
import { SeatLayerPickerCardPlaceContext, seatLayerPickerCardViewHeight } from './confirmCardRoom';
import { ConfirmSeatViewLead, useConfirmViewFold, type ConfirmSeatView } from './confirmCardSeatView';
import type { ConfirmCardTheme } from './confirmCardTheme';
import { seatLayerPickerScreenSides } from './drawnShape';
import { seatLayerPickerLineWidth } from './lineWidth';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import type { resolveSeatLayerPickerStyles } from './styles';
import { seatLayerPickerTokens } from './tokens.g';

/** What every card about a seat stands in: its box, its way out, its view, its words and its answers. */

const size = seatLayerPickerTokens.size;
const clamp = seatLayerPickerTokens.type.scaleClamp.card;

/** The share of the window a card may take where nothing says what room it has. */
export const seatLayerPickerConfirmCardMaxHeightShare = 0.72;

/** The view on top of a card, and what a press on it does. */
export interface ConfirmCardView {
  readonly picture: ConfirmSeatView;
  /** What a screen reader calls the picture. */
  readonly name: string;
  readonly sightline: string | undefined;
  readonly onPress: () => void;
}

export interface ConfirmCardShellProps {
  /** `Surface`, `Body` and `Answers` are added to it for the card's parts. */
  readonly nodeID: string;
  readonly answersNodeID?: string;
  readonly theme: ConfirmCardTheme;
  readonly styles: Pick<ReturnType<typeof resolveSeatLayerPickerStyles>,
    'confirmCardContainer' | 'confirmCardPrimaryButton' | 'confirmCardPrimaryButtonText' |
    'confirmCardSecondaryButton' | 'confirmCardSecondaryButtonText'>;
  /** The host's own style for this one card. */
  readonly style?: StyleProp<ViewStyle>;
  /** The card beside its seat on a wide layout: it does not follow a finger down. */
  readonly wide?: boolean;
  /** Room kept clear at the sides of a card that floats. */
  readonly sides?: Readonly<{ left: number; right: number }>;
  /** The most height the host gives the card. */
  readonly maxHeight?: number;
  /** Whether the seat is on the map behind the card, which leaves a strip of it in sight. */
  readonly overMap: boolean;
  /** The card in one sentence. */
  readonly spoken: string;
  /** Its name, which is said again when it changes. */
  readonly title: string;
  readonly closeLabel: string;
  /** Nothing on the card can be pressed now. */
  readonly busy: boolean;
  /** The picker is busy with something else, and the buttons say so. */
  readonly resting: boolean;
  readonly presence: Pick<SeatLayerPickerHeldCard<unknown>, 'leaving' | 'moves'>;
  readonly head: (besideClose: boolean) => React.ReactNode;
  readonly parts: readonly React.ReactNode[];
  readonly view?: ConfirmCardView;
  readonly look?: ConfirmCardLook;
  /** A second answer, beside the first one whether or not the card has a view. */
  readonly other?: ConfirmCardLook;
  readonly answer: ConfirmAnswer;
  readonly onClose: () => void;
  readonly onBandChange?: (band: number) => void;
  readonly cardRef?: React.Ref<View>;
  /** Tells the page the place of the card's box, for a map that keeps its touches beside it. */
  readonly region?: SeatLayerPickerBlockedRegionBinding;
  readonly primaryRef: React.RefObject<View | null>;
}

/** One seat card, whatever it asks. */
export function ConfirmCardShell(props: ConfirmCardShellProps): React.ReactElement {
  const { answer, busy, look, theme } = props;
  const { leaving, moves } = props.presence;
  const window = useWindowDimensions();
  const place = React.useContext(SeatLayerPickerCardPlaceContext);
  const beside = useSeatLayerPickerBesideSeat();
  const besideRoom = useSeatLayerPickerBesideSeatRoom();
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const wide = props.wide === true || beside;
  const docked = !wide && place?.docked === true;
  const inert = busy || leaving;

  // Never less than its first lines, one more and its button need, and never
  // more than there is.
  const least = seatLayerPickerScaledExtent(size.minimumHitTarget * 4, clamp);
  const room = Math.min(place?.room?.most ?? Number.POSITIVE_INFINITY, Math.max(
    least, besideRoom ?? props.maxHeight ?? place?.room?.words ?? window.height * seatLayerPickerConfirmCardMaxHeightShare,
  ));
  const viewRoom = props.overMap && props.maxHeight === undefined && !beside
    ? place?.room?.withView ?? Number.POSITIVE_INFINITY : Number.POSITIVE_INFINITY;

  /** The heights of the answers and the words, on the card with its view. */
  const [measured, setMeasured] = React.useState<Readonly<{ foot?: number; words?: number }>>({});
  /** The room in which the view had no place beside the words. In more than that it is tried again. */
  const [noViewIn, setNoViewIn] = React.useState<number>();
  const given = Math.min(room, viewRoom);
  // The line all round a card that stands on its own is a part of its height.
  const lines = docked ? 0 : seatLayerPickerLineWidth * 2;
  const full: number = wide ? size.confirmViewWideHeight : size.confirmPhotoHeight;
  const { foot, words } = measured;
  const squeezed = noViewIn !== undefined && given <= noViewIn;
  const height = foot === undefined || words === undefined || squeezed ? full
    : seatLayerPickerCardViewHeight({ foot, height: full, room: room - lines, viewRoom: viewRoom - lines, words });
  const noRoom = props.view !== undefined && !squeezed && height === 0;
  // Its button moves beside the other one then, and the words begin elsewhere:
  // the card keeps to that, or it would be measured in turns.
  React.useLayoutEffect(() => { if (noRoom) setNoViewIn(given); }, [given, noRoom]);
  const view = squeezed || noRoom ? undefined : props.view;
  const fold = useConfirmViewFold(view !== undefined, squeezed || noRoom);
  const lastHeight = React.useRef(full);
  if (view !== undefined) lastHeight.current = height;
  const viewUp = React.useRef(false);
  viewUp.current = view !== undefined;
  const measure = (key: 'foot' | 'words', next: number) => {
    // Without the view the way to look is among the answers, and the way out
    // beside the words: those heights say nothing about a card that has it.
    if (!viewUp.current || !(next > 0)) return;
    setMeasured((current) => Math.abs((current[key] ?? -1) - next) < .5 ? current : { ...current, [key]: next });
  };

  const drag = useSeatLayerPickerCardDrag({ busy: inert, onClose: props.onClose, reducedMotion });

  // The focus lands on the answer the card exists to collect, not on the way
  // out, and the card says what it asks about.
  const { primaryRef, spoken, title } = props;
  const said = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    if (leaving) return;
    if (said.current === undefined) {
      seatLayerPickerFocusOn(primaryRef.current);
      seatLayerPickerAnnounce(spoken);
    } else if (said.current !== title) seatLayerPickerAnnounce(title);
    said.current = title;
  }, [leaving, primaryRef, spoken, title]);

  const { onBandChange } = props;
  const rest = docked ? 0 : size.confirmCardRestInset;
  const maxWidth = docked ? size.confirmSheetMaxWidth : wide ? size.confirmCardWideMaxWidth : size.confirmCardMaxWidth;
  const sides = docked || beside ? null
    : seatLayerPickerScreenSides(props.sides ?? { left: 0, right: 0 }, size.confirmCardGutter);
  const { nodeID } = props;
  return <Animated.View
    accessibilityActions={[
      Object.freeze({ label: answer.label, name: 'activate' }),
      Object.freeze({ label: props.closeLabel, name: 'cancel' }),
    ]}
    accessibilityLabel={spoken}
    accessibilityViewIsModal={!leaving}
    collapsable={false}
    onAccessibilityAction={(event: { nativeEvent: { actionName: string } }) => {
      if (inert) return;
      if (event.nativeEvent.actionName === 'activate') answer.onPress();
      if (event.nativeEvent.actionName === 'cancel') props.onClose();
    }}
    onLayout={(event: { nativeEvent: { layout: { height: number } } }) => onBandChange?.(event.nativeEvent.layout.height + rest)}
    {...(wide ? {} : {
      onStartShouldSetResponderCapture: (event: GestureResponderEvent) => { drag.begin(event); return false; },
      ...drag.responder,
    })}
    // A press beside the card's own box is one on what is behind it.
    pointerEvents={leaving ? 'none' : 'box-none'}
    ref={props.cardRef as never}
    role="dialog"
    style={[
      styles.card, sides, { maxHeight: room }, moves, wide ? null : { transform: [...transformsOf(moves), { translateY: drag.offset }] },
    ]}
    testID={nodeID}
  >
    <ConfirmCardSurface
      docked={docked}
      nodeID={`${nodeID}Surface`}
      region={props.region}
      style={[props.styles.confirmCardContainer, props.style, { maxWidth }]}
      theme={theme}
    >
      <ConfirmSeatViewLead
        busy={inert} fold={fold} height={view === undefined ? lastHeight.current : height} look={look}
        name={props.view?.name ?? ''} onPress={() => props.view?.onPress()} resting={props.resting}
        sightline={props.view?.sightline} theme={theme} view={view?.picture}
      />
      <SeatLayerPickerCardScroll
        ground={theme.surface}
        nodeID={`${nodeID}Body`}
        onMeasures={({ content }) => measure('words', content)}
      >
        <View style={styles.words}>
          <Animated.View style={{
            height: fold.share.interpolate({ inputRange: [0, 1], outputRange: [size.confirmBodyPadTopBare, size.confirmBodyPadTop] }),
          }} />
          {props.head(view === undefined)}
          {props.parts.map((part, index) => part === null ? null : <View key={index} style={styles.part}>{part}</View>)}
        </View>
      </SeatLayerPickerCardScroll>
      <ConfirmCardGo
        answer={answer}
        bottom={docked ? Math.max((place?.bottom ?? 0) + size.confirmActionPadTop, size.confirmActionPadBottom) : undefined}
        buttonRef={primaryRef}
        look={props.other ?? (view === undefined ? look : undefined)}
        lookBusy={inert}
        lookResting={props.resting}
        nodeID={props.answersNodeID ?? `${nodeID}Answers`}
        onLayout={(event) => measure('foot', event.nativeEvent.layout.height)}
        paintStyle={props.styles.confirmCardPrimaryButton}
        textStyle={props.styles.confirmCardPrimaryButtonText}
        theme={theme}
      />
      <ConfirmCardClose
        busy={inert}
        name={props.closeLabel}
        nodeID="seatLayerConfirmCancel"
        onPicture={view !== undefined}
        onPress={props.onClose}
        paintStyle={props.styles.confirmCardSecondaryButton}
        resting={props.resting}
        textStyle={props.styles.confirmCardSecondaryButtonText}
        theme={theme}
      />
    </ConfirmCardSurface>
  </Animated.View>;
}

/** The card's own travel, which the finger that pulls it down adds to. */
function transformsOf(moves: object | undefined): readonly object[] {
  const { transform } = (moves ?? {}) as { transform?: readonly object[] };
  return transform ?? [];
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', alignSelf: 'center', width: '100%' },
  words: { paddingBottom: size.confirmBodyPadBottom, paddingHorizontal: size.confirmBodyPadX },
  part: { marginTop: size.confirmBodyGap },
});
