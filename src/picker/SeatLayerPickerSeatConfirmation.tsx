import React from 'react';
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';

import { useSeatLayerPickerBesideSeat, useSeatLayerPickerBesideSeatRoom } from './besideSeat';
import { SeatLayerPickerCardScroll } from './cardScroll';
import { chartSeatLayerPickerColor } from './chartColor';
import { parseSeatLayerPickerColor } from './colors';
import { SeatLayerPickerSeatTierSelector } from './SeatLayerPickerDecisionPrompts';
import { ConfirmCardAnswers, ConfirmPrimaryAnswer, type ConfirmCardLook } from './confirmCardAnswers';
import { ConfirmCardHead, ConfirmCardSurface } from './confirmCardFace';
import {
  seatLayerPickerConfirmCardSentence, seatLayerPickerConfirmPlace, seatLayerPickerSeatSectionId,
} from './confirmCardIdentity';
import { ConfirmSeatNotes, seatLayerPickerConfirmCardTheme } from './confirmCardParts';
import { seatLayerConfirmSuiteWords } from './confirmCardSuite';
import { seatLayerPickerSeatNotePalette, seatLayerPickerSeatNotes } from './seatNotes';
import {
  SeatLayerPickerConfirmationState,
  seatLayerPickerConfirmationPrice,
  type SeatLayerPickerConfirmationActionEvent,
  type SeatLayerPickerConfirmationActions,
  type SeatLayerPickerConfirmationModel,
} from './seatConfirmationState';
import { useSeatLayerPickerOutsideAnswer } from './promptOutside';
import { useSeatLayerPickerSelectionFocus } from './selectionFocusEffect';
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { seatLayerPickerHasTierContent } from './tierGuidance';
import { seatLayerPickerTokens } from './tokens.g';

type WideSlots = Pick<SeatLayerPickerStyles,
  'confirmCardContainer' | 'confirmCardIdentityText' | 'confirmCardPrimaryButton' |
  'confirmCardPrimaryButtonText' | 'confirmCardSecondaryButton' | 'confirmCardSecondaryButtonText'>;

export interface SeatLayerPickerSeatConfirmationProps extends SeatLayerPickerConfirmationActions {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: WideSlots;
}
export type SeatLayerPickerSeatConfirmationActionEvent = SeatLayerPickerConfirmationActionEvent;

/** Wide picker confirmation presentation; the action workflow remains shared with ConfirmCard. */
export function SeatLayerPickerSeatConfirmation(props: SeatLayerPickerSeatConfirmationProps): React.ReactElement | null {
  return <SeatLayerPickerConfirmationState {...props}>{(model) => <WideCard model={model} props={props} />}</SeatLayerPickerConfirmationState>;
}

function WideCard({ model, props }: Readonly<{ model: SeatLayerPickerConfirmationModel; props: SeatLayerPickerSeatConfirmationProps }>): React.ReactElement {
  const { height } = useWindowDimensions();
  const beside = useSeatLayerPickerBesideSeat();
  const room = useSeatLayerPickerBesideSeatRoom();
  const [typesScroll, setTypesScroll] = React.useState(false);
  const { scope, seat, candidate, tierId, setTierId, busy, inspection, run } = model;
  const { translate } = scope.strings;
  useSeatLayerPickerOutsideAnswer(() => { if (!busy) run('cancel'); });
  useSeatLayerPickerSelectionFocus(scope.controller, seat.id);
  const theme = seatLayerPickerConfirmCardTheme(scope);
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const category = scope.snapshot?.categories.find((item) => item.key === seat.categoryKey);
  const categoryName = category?.label?.trim() ?? '';
  // A seat of a whole suite stands for all of it.
  const suite = seatLayerConfirmSuiteWords(scope, seat, categoryName);
  const sectionId = seatLayerPickerSeatSectionId(scope, seat);
  const place = suite?.place ?? seatLayerPickerConfirmPlace(seat, sectionId, translate);
  const selectedPrice = seatLayerPickerConfirmationPrice(seat, tierId);
  const price = suite !== undefined ? suite.price : selectedPrice
    ? scope.formatMoney(selectedPrice.amount, selectedPrice.currency ?? scope.snapshot?.currency ?? 'USD')
    : undefined;
  const tierContent = seatLayerPickerHasTierContent(scope, candidate);
  const notes = suite?.notes ?? seatLayerPickerSeatNotes(seat, scope.strings);
  const notePalette = seatLayerPickerSeatNotePalette(scope.resolvedTheme.colors, scope.resolvedTheme.themeMode);
  const view = inspection.find((action) => action.kind === 'seatView');
  const venue = inspection.find((action) => action.kind === 'venue3d');
  const viewLook: ConfirmCardLook | undefined = view && {
    icon: 'eye', label: view.label, name: view.label, onPress: () => run('seatView'), nodeID: 'seatLayerConfirmSeatView',
  };
  const venueLook: ConfirmCardLook | undefined = venue && {
    icon: 'cube', label: translate('seeItIn3D'), name: translate('seeItIn3D'), onPress: () => run('venue3d'),
    nodeID: 'seatLayerConfirm3dSquare',
  };
  const addLabel = suite?.addLabel ?? translate(seat.objectType === 'seat' || seat.objectType === undefined ? 'addSeat' : 'select');
  return <View pointerEvents="box-none" style={beside ? nativeStyles.beside : nativeStyles.center}>
    <View
      accessibilityLabel={suite?.sentence ?? seatLayerPickerConfirmCardSentence(seat, sectionId, translate, [categoryName, price])}
      accessibilityViewIsModal
      style={[nativeStyles.hit, { maxHeight: Math.max(0, room ?? height * .72) }]}
      testID="seatLayerWideConfirmCard"
    >
      <ConfirmCardSurface
        style={[nativeStyles.card, styles.confirmCardContainer, sanitizeSeatLayerPickerStyle(props.style)]}
        nodeID="seatLayerWideConfirmCardSurface"
        theme={theme}
      >
        <ConfirmCardHead
          categoryName={suite?.bandName ?? categoryName}
          color={chartSeatLayerPickerColor(parseSeatLayerPickerColor(category?.color) ? category?.color : undefined, theme.accent)}
          identityStyle={styles.confirmCardIdentityText}
          place={place}
          // Several ticket types carry a price each, and the first line none,
          // unless some of them are out of view.
          price={candidate !== undefined && (seat.tiers?.length ?? 0) > 1 && !typesScroll ? undefined : price}
          spoken={translate('seatIdentity', { values: { parts: [place.section, place.place].filter(Boolean).join(' \u00b7 ') } })}
          theme={theme}
        />
        {notes.length === 0 && !tierContent ? null : <SeatLayerPickerCardScroll
          ground={theme.surface} nodeID="seatLayerWideConfirmCardBody" onOverflow={setTypesScroll}
        >
          {notes.length === 0 ? null : <View style={nativeStyles.part}>
            <ConfirmSeatNotes compact fontFamily={theme.fontFamily} palette={notePalette} rows={notes} />
          </View>}
          {tierContent ? <View style={nativeStyles.tiers}>
            <SeatLayerPickerSeatTierSelector candidate={candidate} value={tierId} onValueChange={setTierId} slots={props.slots} />
          </View> : null}
        </SeatLayerPickerCardScroll>}
        <ConfirmCardAnswers
          busy={busy}
          closeLabel={translate('cancel')}
          closePaintStyle={styles.confirmCardSecondaryButton}
          closeTextStyle={styles.confirmCardSecondaryButtonText}
          // The venue in 3D has its words; the view from the seat is the
          // square beside it where both exist.
          extra={venueLook === undefined ? undefined : viewLook}
          look={venueLook ?? viewLook}
          onClose={() => run('cancel')}
          primary={<ConfirmPrimaryAnswer
            busy={busy} label={addLabel} onPress={() => run('confirm')} paintStyle={styles.confirmCardPrimaryButton}
            nodeID="seatLayerConfirmPrimary" textStyle={styles.confirmCardPrimaryButtonText} theme={theme}
          />}
          primaryLabels={[addLabel]}
          primaryTextStyle={styles.confirmCardPrimaryButtonText}
          nodeID="seatConfirmationAnswers"
          theme={theme}
        />
      </ConfirmCardSurface>
    </View>
  </View>;
}

const nativeStyles = StyleSheet.create({
  // As wide as the map, or the card is only as wide as its longest word; and
  // open to a tap, as the room beside the card is the map's.
  center: { alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center', padding: 12 },
  beside: { alignSelf: 'stretch' },
  hit: { maxWidth: seatLayerPickerTokens.size.confirmCardWideMaxWidth, width: '100%' },
  card: { flexShrink: 1 },
  part: { marginTop: seatLayerPickerTokens.size.confirmHeadGapBelow },
  tiers: { paddingHorizontal: 10, paddingTop: seatLayerPickerTokens.size.confirmHeadGapBelow },
});
