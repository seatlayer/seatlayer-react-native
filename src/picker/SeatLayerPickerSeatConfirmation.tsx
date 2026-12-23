import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';

import { blendSeatLayerPickerColor, parseSeatLayerPickerColor, pickerColor } from './colors';
import { SeatLayerPickerSeatTierSelector } from './SeatLayerPickerDecisionPrompts';
import { ConfirmSeatNotes } from './confirmCardParts';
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
import { resolveSeatLayerPickerStyles, sanitizeSeatLayerPickerStyle, type SeatLayerPickerStyles } from './styles';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerLineWidth } from './lineWidth';
import { seatLayerPickerLineStart } from './drawnShape';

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
  const [parentWidth, setParentWidth] = useState<number | undefined>(undefined);
  const { scope, seat, candidate, tierId, setTierId, busy, inspection, run } = model;
  useSeatLayerPickerOutsideAnswer(() => { if (!busy) run('cancel'); });
  const styles = resolveSeatLayerPickerStyles(scope.styles, props.slots);
  const category = scope.snapshot?.categories.find((item) => item.key === seat.categoryKey);
  const categoryColor = pickerColor(
    parseSeatLayerPickerColor(category?.color) ? category?.color : undefined,
    scope.resolvedTheme.colors.accent,
  );
  // A seat of a whole suite stands for all of it.
  const suite = seatLayerConfirmSuiteWords(scope, seat, clean(category?.label) ?? '');
  const bandName = suite?.bandName ?? clean(category?.label);
  const fields = suite?.cells.map((cell) => ({ label: cell.key, value: cell.value })) ?? identityFields(seat);
  // §3.8.9 — the tap card is the COMPACT form of the one row model. It used
  // to keep its own subset (one limited-view line, a wheelchair notice titled
  // "Accessibility and view", the organizer's sentence with no mark to explain
  // it), which is exactly the drift the model exists to end.
  const notes = suite?.notes ?? seatLayerPickerSeatNotes(seat, scope.strings);
  const notePalette = seatLayerPickerSeatNotePalette(scope.resolvedTheme.colors, scope.resolvedTheme.themeMode);
  const selectedPrice = seatLayerPickerConfirmationPrice(seat, tierId);
  const price = suite !== undefined ? suite.price : selectedPrice
    ? scope.formatMoney(selectedPrice.amount, selectedPrice.currency ?? scope.snapshot?.currency ?? 'USD')
    : undefined;
  const stackInspection = parentWidth !== undefined && parentWidth < 330;
  // A suite's answer is a sentence, too long for half of a narrow card: there
  // it stands over Cancel at full width.
  const stackAnswers = suite !== undefined && stackInspection;
  const cancel = <Action key="cancel" label={scope.strings.translate('cancel')} busy={busy} onPress={() => run('cancel')} scope={scope} styles={styles} secondary />;
  const add = <Action key="confirm" label={suite?.addLabel ?? scope.strings.translate('select')} busy={busy} onPress={() => run('confirm')} scope={scope} styles={styles} />;
  return <View pointerEvents="box-none" style={nativeStyles.center}><View onLayout={(event) => setParentWidth(layoutWidth(event))} style={[nativeStyles.hit, { maxHeight: Math.max(0, height * .72) }]}><View style={[nativeStyles.card, { backgroundColor: scope.resolvedTheme.colors.surface, borderColor: scope.resolvedTheme.colors.divider, borderRadius: seatLayerPickerTokens.radius.card }, styles.confirmCardContainer, sanitizeSeatLayerPickerStyle(props.style)]}>
    <ScrollView contentContainerStyle={nativeStyles.scroll}>
      <View style={[nativeStyles.grid, { borderColor: scope.resolvedTheme.colors.divider }]}>{fields.map((field, index) => <View key={`${index}:${field.value}`} style={[nativeStyles.field, { borderColor: scope.resolvedTheme.colors.divider }]}>{field.label ? <Text numberOfLines={1} style={[nativeStyles.fieldLabel, { color: scope.resolvedTheme.colors.mutedText, fontFamily: scope.resolvedTheme.fontFamily }]}>{field.label}</Text> : null}<Text accessibilityRole="header" numberOfLines={1} ellipsizeMode="tail" style={[nativeStyles.fieldValue, { color: scope.resolvedTheme.colors.text, fontFamily: scope.resolvedTheme.fontFamily }, styles.confirmCardIdentityText]}>{field.value}</Text></View>)}</View>
      <View style={[nativeStyles.categoryBand, { backgroundColor: blendSeatLayerPickerColor(categoryColor, scope.resolvedTheme.colors.surface, .1, scope.resolvedTheme.colors.surface), borderColor: categoryColor }]}><View style={[nativeStyles.categoryDot, { backgroundColor: categoryColor, borderColor: scope.resolvedTheme.colors.text }]} />{bandName ? <Text numberOfLines={1} ellipsizeMode="tail" style={[nativeStyles.categoryLabel, { color: scope.resolvedTheme.colors.text, fontFamily: scope.resolvedTheme.fontFamily }]}>{bandName}</Text> : <View style={nativeStyles.categorySpacer} />}{price ? <Text numberOfLines={1} ellipsizeMode="clip" style={[nativeStyles.price, { color: scope.resolvedTheme.colors.text, fontFamily: scope.resolvedTheme.fontFamily }]}>{price}</Text> : null}</View>
      {/* Full-bleed BANDS, so they sit outside the body's own gutter and
          directly under the category band. */}
      <ConfirmSeatNotes compact fontFamily={scope.resolvedTheme.fontFamily} palette={notePalette} rows={notes} />
      <View style={nativeStyles.body}>{candidate ? <SeatLayerPickerSeatTierSelector candidate={candidate} value={tierId} onValueChange={setTierId} slots={props.slots} /> : null}
        {inspection.length ? <View testID="seatConfirmationInspection" style={[nativeStyles.inspection, { flexDirection: stackInspection ? 'column' : 'row' }]}>{inspection.map((action) => <Action key={action.kind} label={action.label} busy={busy} onPress={() => run(action.kind)} scope={scope} styles={styles} secondary />)}</View> : null}
        <View testID="seatConfirmationAnswers" style={[nativeStyles.actions, stackAnswers ? { flexDirection: 'column' } : null]}>{stackAnswers ? [add, cancel] : [cancel, add]}</View>
      </View>
    </ScrollView>
  </View></View></View>;
}

function Action({ label, busy, onPress, secondary, scope, styles }: Readonly<{ label: string; busy: boolean; onPress: () => void; secondary?: boolean; scope: SeatLayerPickerConfirmationModel['scope']; styles: ReturnType<typeof resolveSeatLayerPickerStyles> }>): React.ReactElement {
  const button = secondary ? styles.confirmCardSecondaryButton : styles.confirmCardPrimaryButton;
  const text = secondary ? styles.confirmCardSecondaryButtonText : styles.confirmCardPrimaryButtonText;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={onPress} style={nativeStyles.actionHit}><View style={[nativeStyles.actionPaint, { backgroundColor: secondary ? scope.resolvedTheme.colors.surface : scope.resolvedTheme.colors.accent, borderColor: secondary ? scope.resolvedTheme.colors.divider : scope.resolvedTheme.colors.accent, borderRadius: seatLayerPickerTokens.radius.button, opacity: busy ? .5 : 1 }, button]}><Text numberOfLines={1} style={[nativeStyles.actionText, { color: secondary ? scope.resolvedTheme.colors.text : scope.resolvedTheme.colors.onAccent, fontFamily: scope.resolvedTheme.fontFamily }, text]}>{label}</Text></View></Pressable>;
}
function identityFields(seat: SeatLayerPickerConfirmationModel['seat']): readonly Readonly<{ label?: string; value: string }>[] {
  const section = clean(seat.sectionLabel);
  const row = clean(seat.rowLabel);
  const rowHeading = clean(seat.displayType);
  const place = clean(seat.seatNumber ?? seat.displayLabel ?? seat.label);
  return Object.freeze([
    ...(section ? [Object.freeze({ value: section })] : []),
    ...(row ? [Object.freeze({ ...(rowHeading ? { label: rowHeading } : {}), value: row })] : []),
    ...(place ? [Object.freeze({ value: place })] : []),
  ]);
}
function clean(value: unknown): string | undefined { return typeof value === 'string' && value.trim() ? value.trim() : undefined; }
function layoutWidth(event: unknown): number | undefined {
  try {
    const width = event && typeof event === 'object' && 'nativeEvent' in event && event.nativeEvent && typeof event.nativeEvent === 'object' && 'layout' in event.nativeEvent && event.nativeEvent.layout && typeof event.nativeEvent.layout === 'object' && 'width' in event.nativeEvent.layout ? event.nativeEvent.layout.width : undefined;
    return typeof width === 'number' && Number.isFinite(width) && width >= 0 ? width : undefined;
  } catch { return undefined; }
}
const nativeStyles = seatLayerPickerBoldStyles(StyleSheet.create({
  // As wide as the map, or the card is only as wide as its longest word; and
  // open to a tap, as the room beside the card is the map's.
  center: { alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center', padding: 12 }, hit: { width: '100%', maxWidth: 430, minHeight: seatLayerPickerTokens.size.minimumHitTarget }, card: { borderWidth: seatLayerPickerLineWidth, overflow: 'hidden', maxHeight: '100%' }, scroll: { flexGrow: 1 }, grid: { flexDirection: 'row', borderBottomWidth: seatLayerPickerLineWidth }, field: { flex: 1, minHeight: 62, padding: 10, borderEndWidth: seatLayerPickerLineWidth, justifyContent: 'center' }, fieldLabel: { ...seatLayerPickerLineStart, fontSize: 11, fontWeight: '800' }, fieldValue: { ...seatLayerPickerLineStart, fontSize: 15, fontWeight: '900' }, categoryBand: { minHeight: 58, alignItems: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 16, borderBottomWidth: seatLayerPickerLineWidth }, categoryDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1 }, categorySpacer: { flex: 1 }, categoryLabel: { ...seatLayerPickerLineStart, flex: 1, fontSize: 16, fontWeight: '800' }, price: { fontSize: 19, fontWeight: '900' }, body: { gap: 10, padding: 16 }, inspection: { gap: 8 }, actions: { flexDirection: 'row', gap: 10 }, actionHit: { flex: 1, minHeight: seatLayerPickerTokens.size.minimumHitTarget, justifyContent: 'center' }, actionPaint: { height: seatLayerPickerTokens.size.confirmActionHeight, borderWidth: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 }, actionText: { fontSize: 14, fontWeight: '800' },
}));
