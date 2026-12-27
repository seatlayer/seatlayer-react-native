import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SelectedSeat } from '../types';
import { seatLayerPickerAnswerBegins } from './answersInFlight';
import { invokeSeatLayerPickerCallback } from './callback';
import { seatLayerPickerCategoryDot } from './chartColor';
import { ConfidenceTeaser } from './confidenceTeaser';
import type { ConfirmCardLook } from './confirmCardAnswers';
import { ConfirmCardHead } from './confirmCardFace';
import { seatLayerPickerFactSeparator, seatLayerPickerGuestsOf } from './confirmCardIdentity';
import { seatLayerPickerConfirmMotionPlan } from './confirmCardMotion';
import { ConfirmCardBox, ConfirmCardGuidance, ConfirmSeatNotes, ConfirmSeatsTogether } from './confirmCardParts';
import { useConfirmSeatView } from './confirmCardSeatView';
import { ConfirmCardShell, type ConfirmCardView } from './confirmCardShell';
import { seatLayerConfirmSuiteWords, type SeatLayerConfirmSuiteWords } from './confirmCardSuite';
import { seatLayerPickerConfirmCardTheme, type ConfirmCardTheme } from './confirmCardTheme';
import { seatLayerPickerSeatCardNames } from './confirmCardWords';
import type { SeatLayerPickerHapticCue } from './haptics';
import { seatLayerPriceOfferOf } from './offer';
import { useSeatLayerPickerOutsideAnswer } from './promptOutside';
import { useSeatLayerPickerReducedMotion } from './reducedMotion';
import { resolveSeatLayerSeatCardOptions, seatLayerSeatCardWords } from './seatCardOptions';
import {
  seatLayerPickerConfirmationPrice, seatLayerPickerMayShowVenue3D,
  type SeatLayerPickerConfirmationActions, type SeatLayerPickerDeepReadonly,
} from './seatConfirmationState';
import { useSeatLayerPickerSeatEvidence, type SeatLayerPickerConfirmCardModel } from './seatConfirmationRemoval';
import { seatLayerPickerResaleNotes, seatLayerPickerSeatNotes } from './seatNotes';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { seatLayerPickerPartyVaries, seatLayerPickerPartyWords } from './tableParty';
import { seatLayerPickerTierGuidance } from './tierGuidance';
import { SeatLayerPickerTierRow } from './tierRow';
import { seatLayerPickerTokens } from './tokens.g';

/** What the card about a seat says and does, over the map, in 3D and beside its seat. */

export interface ConfirmSeatCardProps extends SeatLayerPickerConfirmationActions {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: SeatLayerPickerStyles;
  readonly sides?: Readonly<{ left: number; right: number }>;
  readonly maxHeight?: number;
  readonly onConfirmOrigin?: (origin: Readonly<{ x: number; y: number }>) => void;
  readonly onBandChange?: (band: number) => void;
  readonly onSeatConfidence?: (seat: SeatLayerPickerDeepReadonly<SelectedSeat>) => void | Promise<void>;
}

export function ConfirmSeatCard({ answersNodeID, model, nodeID, props, wide = false }: Readonly<{
  answersNodeID?: string;
  model: SeatLayerPickerConfirmCardModel;
  nodeID: string;
  props: ConfirmSeatCardProps;
  /** The card beside its seat on a wide layout: a device that has no touch of the phone's own. */
  wide?: boolean;
}>): React.ReactElement {
  const { answering, busy, inspection, mode, presence, run, scope, seat, seats, setTierId, together } = model;
  const { formatMoney, snapshot, strings } = scope;
  const { translate } = strings;
  const reducedMotion = useSeatLayerPickerReducedMotion();
  const shows = resolveSeatLayerSeatCardOptions(props.seatCard);
  const theme = seatLayerPickerConfirmCardTheme(scope);
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const remove = mode === 'remove';

  // A seat of a whole suite stands for all of it.
  const suite = seatLayerConfirmSuiteWords(scope, seat);
  const category = snapshot?.categories.find((item) => item.key === seat.categoryKey);
  const names = seatLayerPickerSeatCardNames(scope, seats, {
    category: shows.showCategory ? suite?.kind ?? category?.label : undefined,
    // The remove card asks about a line in the cart: a party table names its party.
    inCart: remove,
    suite: suite?.suite,
  });
  const { change, party } = model;
  /** A table that is sold as one, to one party. */
  const table = suite === undefined && seat.objectType === 'table' && Boolean(seat.bookingMode);
  const guests = party?.guests ?? seatLayerPickerGuestsOf(seat);
  const said = (count: number) => translate('guestCount', { count, values: { count } });
  /** The buyer says how many come. */
  const chooses = party !== undefined && seatLayerPickerPartyVaries(party);
  const { one, price } = shows.showPrice
    ? pricesOf(seats, table ? guests : undefined, model.tierId, suite, (amount, currency) => formatMoney(amount, currency ?? snapshot?.currency ?? 'USD'))
    : nothing;
  const notes = suite?.notes ?? [
    ...seatLayerPickerResaleNotes(seats[0], seats.length, strings),
    ...seatLayerPickerSeatNotes(seat, strings, { showEntrance: shows.showEntrance }),
  ];
  const own = seatLayerSeatCardWords(shows, model.observedSeat, mode);

  const immersive = snapshot?.map.buyerView === 'venue3d';
  const seated = immersive && snapshot?.map.view3DTargetSeatId === seat.id;
  const evidence = useSeatLayerPickerSeatEvidence(scope, seat);
  const mayView = inspection.some((action) => action.kind === 'seatView');
  const mayFly = seatLayerPickerMayShowVenue3D(scope, props);
  // One way to look, and only one: around the seat in 3D, or else the view from
  // it. On a phone's map that is offered only where the venue has a photograph.
  const look: ConfirmCardLook | undefined = mayFly && !seated ? {
    icon: 'cube', label: translate('lookAround'), name: translate('lookAround'),
    nodeID: 'seatLayerConfirm3dSquare', onPress: () => run('venue3d'),
  } : mayView && (immersive || wide || evidence.photoReference !== undefined) ? {
    icon: 'eye', label: translate('viewFromHere'), name: translate('viewFromThisSeat'),
    nodeID: 'seatLayerConfirmSeatView', onPress: () => run('seatView'),
  } : undefined;
  // A buyer who already looks from this very seat has the view itself.
  const showsView = shows.showView && mayView && !seated;
  const picture = useConfirmSeatView({
    evidence, scope, seat,
    photo: showsView && !(suite !== undefined && immersive),
    still: showsView && suite === undefined && mayFly
      && (immersive ? scope.controller.supportsSeatStill : scope.controller.supportsSeatStillOnMap),
  });
  const view: ConfirmCardView | undefined = picture === undefined ? undefined : {
    name: translate('viewFromThisSeat'),
    // The photograph opens, and a drawn picture is a flight to the seat.
    onPress: picture.kind === 'photo' ? () => run('seatView') : () => look?.onPress(),
    picture,
    sightline: evidence.sightlineMetres === undefined ? undefined
      : translate('sightline', { values: { m: String(evidence.sightlineMetres) } }),
  };

  const cue = (name: SeatLayerPickerHapticCue) => {
    if (wide) return;
    try { scope.emitHaptic(name); } catch { /* a cue is advisory */ }
  };
  // Once the card is on the screen: a phone that buzzes before that answers a
  // press whose result nobody can see yet.
  React.useEffect(() => { cue('cardArrived'); }, []);

  const cardRef = React.useRef<View>(null);
  const primaryRef = React.useRef<View>(null);
  // Pressed, and the place of the card is being measured: that is an answer already.
  const pressed = React.useRef<(() => void) | undefined>(undefined);
  React.useEffect(() => () => pressed.current?.(), []);
  const close = () => {
    if (busy || pressed.current !== undefined) return;
    cue('cardCancelled');
    run('cancel');
  };
  const { onConfirmOrigin, onSeatConfidence } = props;
  const answer = () => {
    if (busy) return;
    cue(remove && change === undefined ? 'ticketRemoved' : 'seatConfirmed');
    if (change !== undefined) { change(); return; }
    const card = cardRef.current;
    const flies = !remove && onConfirmOrigin !== undefined && seatLayerPickerConfirmMotionPlan(reducedMotion).flight;
    if (card === null || !flies) { run('confirm'); return; }
    pressed.current?.();
    pressed.current = seatLayerPickerAnswerBegins(scope.controller);
    card.measureInWindow((x, y, width, height) => {
      if ([x, y, width, height].every(Number.isFinite) && width > 0 && height > 0) {
        onConfirmOrigin(Object.freeze({ x: x + width / 2, y: y + height / 2 }));
      }
      run('confirm');
      pressed.current?.();
      pressed.current = undefined;
    });
  };
  useSeatLayerPickerOutsideAnswer(close);

  const resting = busy && !answering;
  const tableAnswer = () => {
    if (!remove) return chooses ? translate('addTableFor', { values: { count: guests } }) : translate('addTable');
    if (change === undefined) return translate('removeTable');
    return translate(guests === party?.had ? 'keepGuests' : 'changeGuests', { values: { guests: said(guests) } });
  };
  const label = seats.length > 1 ? translate(remove ? 'removeSeats' : 'addSeats', { count: seats.length })
    : table ? tableAnswer()
    : remove ? suite?.removeLabel ?? translate('removeSeat')
      : suite?.addLabel ?? translate(seat.objectType === 'seat' || seat.objectType === undefined ? 'addSeat' : 'select');
  const passport = immersive ? evidence.confidence : undefined;
  const card = <ConfirmCardShell
    answer={{
      added: model.added, addedLabel: remove ? undefined : translate('added'), busy, label, nodeID: 'seatLayerConfirmPrimary',
      onPress: answer, quiet: remove && change === undefined, resting: resting || (remove && busy && !presence.leaving),
    }}
    answersNodeID={answersNodeID}
    busy={busy}
    cardRef={cardRef}
    closeLabel={translate('cancel')}
    head={(besideClose) => <ConfirmCardHead
      besideClose={besideClose}
      color={shows.showCategory ? seatLayerPickerCategoryDot(category?.color, theme.accent) : undefined}
      each={one === undefined ? undefined : translate('priceEach', { values: { price: one } })}
      identityStyle={styles.confirmCardIdentityText}
      names={names}
      price={price}
      theme={theme}
    />}
    look={look}
    other={change === undefined ? undefined : {
      label: translate('removeTable'), name: translate('removeTable'), nodeID: 'seatLayerConfirmRemoveTable',
      onPress: () => { cue('ticketRemoved'); run('confirm'); },
    }}
    maxHeight={props.maxHeight}
    nodeID={nodeID}
    onBandChange={props.onBandChange}
    onClose={close}
    overMap={!immersive}
    parts={[
      notes.length === 0 ? null : <ConfirmSeatNotes rows={notes} theme={theme} />,
      suite !== undefined ? null : ticketTypes({ busy, model, scope, seat, setTierId, showPrice: shows.showPrice, theme }),
      passport === undefined ? null : <ConfidenceTeaser
        confidence={passport}
        disabled={busy}
        onOpen={onSeatConfidence === undefined ? undefined
          : () => invokeSeatLayerPickerCallback(onSeatConfidence, model.observedSeat, scope.reportError)}
        passportLabel={translate('passport')}
        theme={theme}
      />,
      own[0] === undefined ? null : <ConfirmCardBox detail={own[1]} nodeID="seatLayerConfirmOwnWords" theme={theme} title={own[0]} />,
      !table || chooses ? null : <ConfirmCardBox
        detail={translate('wholeTableNote', { values: { guests: said(guests) } })} nodeID="seatLayerConfirmWholeTable"
        theme={theme} title={translate('wholeTable')}
      />,
      party === undefined || !chooses ? null : <ConfirmSeatsTogether
        count={party.guests}
        chooses
        detail={seatLayerPickerPartyWords(party, party.guests, scope)}
        labels={{ fewer: translate('fewerGuests'), more: translate('moreGuests'), title: translate('guestsWord') }}
        least={party.least}
        most={party.most}
        nodeID="seatLayerPlaces"
        onStep={resting ? undefined : party.step}
        theme={theme}
      />,
      together === undefined ? null : <ConfirmSeatsTogether
        count={together.count}
        labels={{ fewer: translate('fewerSeats'), more: translate('moreSeats'), title: translate('seatsTogether') }}
        most={together.most}
        onStep={resting ? undefined : together.step}
        theme={theme}
      />,
    ]}
    presence={presence}
    primaryRef={primaryRef}
    resting={resting}
    sides={props.sides}
    // One sentence instead of a name, a colour, a word and an amount.
    spoken={translate('seatIdentity', {
      values: { parts: [names.title, names.place, price].filter(Boolean).join(seatLayerPickerFactSeparator) },
    })}
    style={sanitizeSeatLayerPickerStyle(props.style)}
    styles={styles}
    theme={theme}
    title={names.title}
    view={view}
    wide={wide}
  />;
  // A card on its way out stays as it was when it was answered, whatever the
  // page says about its seats meanwhile.
  const last = React.useRef(card);
  if (!presence.leaving) { last.current = card; return card; }
  const { answer: asked } = last.current.props;
  return React.cloneElement(last.current, {
    answer: { ...asked, added: model.added, busy: true }, busy: true, presence,
  });
}

const nothing: Readonly<{ price?: string; one?: string }> = Object.freeze({});

/** What the seats cost together, and one of them where they all cost the same. Nothing where a price is missing. */
function pricesOf(
  seats: readonly SelectedSeat[],
  /** Who comes to a table that is sold as one: it has its price for each of them, as in the cart. */
  guests: number | undefined,
  tierId: string | null | undefined,
  suite: SeatLayerConfirmSuiteWords | undefined,
  money: (amount: number, currency: string | undefined) => string,
): Readonly<{ price?: string; one?: string }> {
  if (suite !== undefined) return { price: suite.price };
  const prices = seats.flatMap((seat) =>
    Array.from({ length: guests ?? 1 }, () => seatLayerPickerConfirmationPrice(seat, tierId)));
  const [first] = prices;
  if (first === undefined || prices.some((price) => price === undefined)) return nothing;
  const same = prices.every((price) => price?.amount === first.amount);
  return {
    one: prices.length > 1 && same ? money(first.amount, first.currency) : undefined,
    price: money(prices.reduce((sum, price) => sum + (price?.amount ?? 0), 0), first.currency),
  };
}

/** A row for each ticket type, or the guidance of a lone one, or null where there is nothing to say. */
function ticketTypes({ busy, model, scope, seat, setTierId, showPrice, theme }: Readonly<{
  busy: boolean;
  model: Pick<SeatLayerPickerConfirmCardModel, 'candidate' | 'mode' | 'tierId'>;
  scope: SeatLayerPickerScopeValue;
  seat: SelectedSeat;
  setTierId: (value: string) => void;
  showPrice: boolean;
  theme: ConfirmCardTheme;
}>): React.ReactElement | null {
  const tiers = model.mode === 'remove' ? [] : seat.tiers ?? [];
  const [first] = tiers;
  if (first === undefined) return null;
  if (tiers.length === 1) {
    const guidance = seatLayerPickerTierGuidance(scope, first);
    return guidance === undefined ? null : <ConfirmCardGuidance theme={theme}>{guidance}</ConfirmCardGuidance>;
  }
  const chosen = model.tierId ?? seat.tierId ?? first.id;
  return <View
    accessibilityLabel={scope.strings.translate('ticketType')}
    accessibilityRole="radiogroup"
    style={nativeStyles.tiers}
    testID="seatLayerConfirmTiers"
  >
    {tiers.map((tier) => <SeatLayerPickerTierRow
      clamp={seatLayerPickerTokens.type.scaleClamp.card}
      disabled={busy}
      guidance={seatLayerPickerTierGuidance(scope, tier)}
      key={tier.id}
      name={tier.name}
      offer={seatLayerPriceOfferOf(scope.snapshot, seat.categoryKey, tier.id)}
      onPress={() => setTierId(tier.id)}
      price={showPrice ? scope.formatMoney(tier.price, tier.currency ?? seat.currency ?? scope.snapshot?.currency ?? 'USD') : undefined}
      selected={tier.id === chosen}
      theme={scope.resolvedTheme}
    />)}
  </View>;
}

const nativeStyles = StyleSheet.create({ tiers: { gap: seatLayerPickerTokens.size.confirmTierGap } });
