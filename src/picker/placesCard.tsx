import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { SeatLayerPickerHeldCard } from './cardPresence';
import { seatLayerPickerCategoryDot } from './chartColor';
import { ConfirmCardHead } from './confirmCardFace';
import { seatLayerPickerFactSeparator, seatLayerTableName } from './confirmCardIdentity';
import { ConfirmCardGuidance, ConfirmSeatNotes, ConfirmSeatsTogether } from './confirmCardParts';
import { ConfirmCardShell } from './confirmCardShell';
import { seatLayerPickerConfirmCardTheme, type ConfirmCardTheme } from './confirmCardTheme';
import type { SeatLayerPickerGADecision, SeatLayerPickerTableDecision } from './decisionPrompts';
import { seatLayerPickerLineStart } from './drawnShape';
import type { SeatLayerPickerHapticCue } from './haptics';
import { seatLayerPriceOfferOf } from './offer';
import { seatLayerPickerLimitWords } from './pageMessages';
import { useSeatLayerPickerOutsideAnswer } from './promptOutside';
import type { SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import { seatLayerPickerSeatNotes, type SeatLayerPickerSeatNote } from './seatNotes';
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { seatLayerPickerPartyRange, seatLayerPickerPartyVaries, seatLayerPickerPartyWords } from './tableParty';
import { seatLayerPickerTierGuidance } from './tierGuidance';
import { SeatLayerPickerTierRow } from './tierRow';
import { seatLayerPickerTokens } from './tokens.g';

/**
 * The card that asks how many: places of a standing area, or guests at a table.
 * It is the seat card with another question on it.
 */

const size = seatLayerPickerTokens.size;
const clamp = seatLayerPickerTokens.type.scaleClamp.card;

type Decision = SeatLayerPickerGADecision | SeatLayerPickerTableDecision;

/** What the card says about `decision`. */
interface PlacesWords {
  /** What it is: "General admission", or a table's category. */
  readonly kind: string;
  readonly title: string;
  readonly price: string | undefined;
  /** What one of the guests costs, over the price for all of them. */
  readonly each?: string;
  /** The price says "per guest", and is a sentence. */
  readonly priceQuiet: boolean;
  readonly notes: readonly SeatLayerPickerSeatNote[];
  readonly ask: string;
  readonly detail: string | undefined;
  readonly answer: string;
}

/** `guests` is a party: a table, or an area that is sold as one box. */
export function seatLayerPickerPlacesWords(
  scope: Pick<SeatLayerPickerScopeValue, 'formatMoney' | 'snapshot' | 'strings'>, decision: Decision, held: boolean,
): PlacesWords {
  const { snapshot, strings } = scope;
  const { translate } = strings;
  const { quantity } = decision;
  const place = decision.kind === 'ga' ? decision.area : decision.seat;
  const tier = decision.kind === 'ga' ? decision.area.tiers?.find((item) => item.id === decision.tierId) : undefined;
  const money = (amount: number) => scope.formatMoney(amount, tier?.currency ?? place.currency ?? snapshot?.currency ?? 'USD');
  const one = tier?.price ?? place.price;
  const guests = decision.kind === 'table' || decision.area.bookingMode === 'whole' || decision.area.bookingMode === 'variable';
  const price = one === undefined ? undefined : guests ? translate('perGuestPrice', { values: { price: money(one) } }) : money(one);
  const total = one === undefined ? undefined : money(one * quantity);
  const title = decision.kind === 'ga' ? decision.area.displayLabel ?? decision.area.label
    : seatLayerTableName(decision.seat.displayLabel ?? decision.seat.label, translate);
  const category = snapshot?.categories.find((item) => item.key === place.categoryKey);
  const kind = decision.kind === 'ga' ? decision.area.displayType ?? translate('generalAdmission') : category?.label ?? '';
  const range = translate('chooseMinMaxGuests', { values: { min: decision.minimum, max: decision.maximum } });
  const answer = (...parts: readonly (string | undefined)[]) => parts.filter(Boolean).join(seatLayerPickerFactSeparator);
  const common = {
    kind: title === undefined ? '' : kind, price, priceQuiet: guests, title: title ?? kind,
  };
  if (decision.kind === 'table') {
    return {
      ...common,
      // The words of the seat card, which asks the same in the ready-made picker.
      ...(one === undefined ? {} : { each: translate('priceEach', { values: { price: money(one) } }), price: total, priceQuiet: false }),
      notes: seatLayerPickerSeatNotes(decision.seat as never, strings),
      ask: translate('guestsWord'),
      detail: seatLayerPickerPartyWords(seatLayerPickerPartyRange(snapshot, decision.seat as never), quantity, scope),
      answer: held
        ? translate(quantity === decision.seat.quantity ? 'keepGuests' : 'changeGuests', {
          values: { guests: translate('guestCount', { count: quantity, values: { count: quantity } }) },
        })
        : translate('addTableFor', { values: { count: quantity } }),
    };
  }
  const { area } = decision;
  const notes = areaNotes(area, strings);
  if (area.bookingMode === 'whole') {
    return { ...common, notes, ask: translate('numberOfGuests'), detail: undefined, answer: answer(translate('bookWholeArea'), total) };
  }
  if (guests) {
    return {
      ...common, notes, ask: translate('numberOfGuests'), detail: range,
      answer: answer(translate('bookWord'), total),
    };
  }
  // How many are left is said until the order's own limit is what stops the buyer.
  const limited = quantity === decision.maximum && decision.available > decision.maximum;
  return {
    ...common, notes, ask: translate('howManyTickets'),
    detail: (limited ? seatLayerPickerLimitWords(snapshot?.maxSelection, strings) : undefined)
      ?? translate('seatsLeft', { values: { count: decision.available } }),
    answer: total === undefined ? translate('addTickets')
      : translate('addTicketsFor', { count: quantity, values: { count: quantity, price: total } }),
  };
}

/** What a lone ticket type has to say for itself. */
function guidance(
  scope: SeatLayerPickerScopeValue, tier: Parameters<typeof seatLayerPickerTierGuidance>[1] | undefined, theme: ConfirmCardTheme,
): React.ReactElement | null {
  const words = tier === undefined ? undefined : seatLayerPickerTierGuidance(scope, tier);
  return words === undefined ? null : <ConfirmCardGuidance theme={theme}>{words}</ConfirmCardGuidance>;
}

function areaNotes(
  area: SeatLayerPickerGADecision['area'], strings: SeatLayerPickerScopeValue['strings'],
): readonly SeatLayerPickerSeatNote[] {
  const { translate } = strings;
  const places = area.wheelchairPlaces ?? 0;
  return [
    ...(places > 0 ? [{
      iconKey: 'wheelchair', key: 'access:wheelchair', tone: 'access' as const,
      note: translate('seatsLeft', { values: { count: area.wheelchairAvailable ?? 0 } }), title: strings.accessNeed('wheelchair'),
    }] : []),
    ...(area.entrance === undefined || area.entrance.trim() === '' ? [] : [{
      iconKey: 'entrance', key: 'place:entrance', note: area.entrance.trim(), title: translate('entrance'), tone: 'place' as const,
    }]),
  ];
}

export function SeatLayerPickerPlacesCard(props: Readonly<{
  /** An answer is on its way. */
  busy: boolean;
  decision: Decision;
  held: boolean;
  /** Why the last answer was refused. */
  refused: string | undefined;
  onClose: () => void;
  onConfirm: () => void;
  onQuantity: (value: number) => void;
  /** Takes a table off the buyer's hold. */
  onRemove: (() => void) | undefined;
  onTier: (value: string) => void;
  presence: Pick<SeatLayerPickerHeldCard<unknown>, 'leaving' | 'moves'>;
  scope: SeatLayerPickerScopeValue;
  slots: SeatLayerPickerStyles | undefined;
  style: StyleProp<ViewStyle> | undefined;
  wide: boolean;
}>): React.ReactElement {
  const { busy, decision, presence, scope } = props;
  const { translate } = scope.strings;
  const theme = seatLayerPickerConfirmCardTheme(scope);
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const words = seatLayerPickerPlacesWords(scope, decision, props.held);
  const tiers = decision.kind === 'ga' ? decision.area.tiers ?? [] : [];
  const place = decision.kind === 'ga' ? decision.area : decision.seat;
  const category = scope.snapshot?.categories.find((item) => item.key === place.categoryKey);
  const cue = (name: SeatLayerPickerHapticCue) => {
    try { scope.emitHaptic(name); } catch { /* a cue is advisory */ }
  };
  React.useEffect(() => { cue('cardArrived'); }, []);
  const close = () => {
    if (busy) return;
    cue('cardCancelled');
    props.onClose();
  };
  useSeatLayerPickerOutsideAnswer(close);
  const primaryRef = React.useRef<View>(null);
  const table = decision.kind === 'table';
  const party = decision.kind === 'table' ? seatLayerPickerPartyRange(scope.snapshot, decision.seat as never) : undefined;
  const guests = table || words.ask === translate('numberOfGuests');
  return <ConfirmCardShell
    answer={{
      busy, label: words.answer, nodeID: 'seatLayerPlacesPrimary', resting: busy,
      onPress: () => { if (!busy) { cue('seatConfirmed'); props.onConfirm(); } },
    }}
    busy={busy}
    closeLabel={translate('cancel')}
    head={(besideClose) => <ConfirmCardHead
      besideClose={besideClose}
      color={seatLayerPickerCategoryDot(category?.color, theme.accent)}
      each={words.each}
      identityStyle={styles.confirmCardIdentityText}
      names={{ place: words.kind, title: words.title }}
      price={words.price}
      priceQuiet={words.priceQuiet}
      theme={theme}
    />}
    look={props.onRemove === undefined ? undefined : {
      label: translate('removeTable'), name: translate('removeTable'), nodeID: 'seatLayerPlacesRemove', onPress: props.onRemove,
    }}
    nodeID={table ? 'seatLayerTableCard' : 'seatLayerAreaCard'}
    onClose={close}
    overMap={scope.snapshot?.map.buyerView !== 'venue3d'}
    parts={[
      words.notes.length === 0 ? null : <ConfirmSeatNotes rows={words.notes} theme={theme} />,
      tiers.length < 2 ? guidance(scope, tiers[0], theme) : <View
        accessibilityLabel={translate('ticketType')} accessibilityRole="radiogroup" style={own.tiers} testID="seatlayer-prompt-tiers"
      >
        {tiers.map((tier) => <SeatLayerPickerTierRow
          clamp={clamp}
          disabled={busy}
          guidance={seatLayerPickerTierGuidance(scope, tier)}
          key={tier.id}
          name={tier.name}
          offer={seatLayerPriceOfferOf(scope.snapshot, place.categoryKey, tier.id)}
          onPress={() => props.onTier(tier.id)}
          price={scope.formatMoney(tier.price, tier.currency ?? place.currency ?? scope.snapshot?.currency ?? 'USD')}
          selected={decision.kind === 'ga' && tier.id === decision.tierId}
          theme={scope.resolvedTheme}
        />)}
      </View>,
      <ConfirmSeatsTogether
        chooses={party === undefined ? undefined : seatLayerPickerPartyVaries(party)}
        count={decision.quantity}
        detail={words.detail}
        labels={{
          fewer: translate(guests ? 'fewerGuests' : 'fewerTickets'), more: translate(guests ? 'moreGuests' : 'moreTickets'), title: words.ask,
        }}
        least={decision.minimum}
        most={decision.maximum}
        nodeID="seatLayerPlaces"
        onStep={busy ? undefined : (by) => {
          const next = decision.quantity + by;
          props.onQuantity(next);
          return next;
        }}
        theme={theme}
      />,
      props.refused === undefined ? null : <Text
        accessibilityLiveRegion="assertive"
        maxFontSizeMultiplier={clamp}
        style={[own.refused, { color: scope.resolvedTheme.colors.error, fontFamily: theme.fontFamily }]}
        testID="seatLayerPlacesRefused"
      >{props.refused}</Text>,
    ]}
    presence={presence}
    primaryRef={primaryRef}
    resting={busy}
    spoken={translate('seatIdentity', {
      values: { parts: [words.title, words.kind, words.price].filter(Boolean).join(seatLayerPickerFactSeparator) },
    })}
    style={sanitizeSeatLayerPickerStyle(props.style)}
    styles={styles}
    theme={theme}
    title={words.title}
    wide={props.wide}
  />;
}

const own = StyleSheet.create({
  refused: { ...seatLayerPickerLineStart, fontSize: size.confirmNoteFontSize, lineHeight: size.confirmNoteFontSize * 1.4 },
  tiers: { gap: size.confirmTierGap },
});
