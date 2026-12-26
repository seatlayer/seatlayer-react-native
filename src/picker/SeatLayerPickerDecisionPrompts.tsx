import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { seatLayerPickerAnswerBegins } from './answersInFlight';
import type { SeatLayerPickerPromptLease } from './promptOwnership';
import { useSeatLayerPickerHeldCard, type SeatLayerPickerHeldCard } from './cardPresence';
import { SeatLayerPickerCardPlaceContext } from './confirmCardRoom';
import { SeatLayerPickerPlacesCard } from './placesCard';
import { useSeatLayerPickerReadyMadePlaces } from './placesPart';
import { seatLayerPickerCardVeil } from './SpotlightGlass';
import { SeatLayerPickerPromptModal } from './promptModal';
import { useSeatLayerPickerAreaRefusal } from './refusedPresses';
import { useSeatLayerPickerScope, type SeatLayerPickerScopeValue } from './SeatLayerPickerScope';
import {
  resolveSeatLayerPickerStyles,
  sanitizeSeatLayerPickerStyle,
  type SeatLayerPickerStyles,
} from './styles';
import {
  normalizeSeatLayerPickerDecisionPromptInsets,
  type SeatLayerPickerDecisionPromptInsetInput,
} from './decisionPromptInputs';
import {
  SeatLayerPickerDecisionCoordinator,
  createSeatLayerPickerGACandidate,
  projectSeatLayerPickerDecision,
  type SeatLayerPickerDecision,
  type SeatLayerPickerDecisionCandidate,
  type SeatLayerPickerDecisionKind,
  type SeatLayerPickerDecisionScope,
  type SeatLayerPickerTableRemovalOperation,
} from './decisionPrompts';
import { seatLayerPickerBuyerError } from './errorWords';
import { seatLayerPriceOfferOf } from './offer';
import { seatLayerPickerTierGuidance } from './tierGuidance';
import { SeatLayerPickerTierRow } from './tierRow';
import { seatLayerPickerTokens } from './tokens.g';
import { seatLayerPickerBoldStyles } from './boldText';
import { seatLayerPickerLineStart, seatLayerPickerScreenSides } from './drawnShape';

type PromptKind = Extract<SeatLayerPickerDecisionKind, 'ga' | 'table'>;
type PromptSlots = Pick<SeatLayerPickerStyles,
  'confirmCardContainer' | 'confirmCardIdentityText' | 'confirmCardPrimaryButton' |
  'confirmCardPrimaryButtonText' | 'confirmCardSecondaryButton' | 'confirmCardSecondaryButtonText'>;
type DecisionPromptStyles = Readonly<{
  card: StyleProp<ViewStyle> | undefined;
  title: StyleProp<TextStyle> | undefined;
}>;

export interface SeatLayerPickerDecisionObservation {
  readonly decision: SeatLayerPickerDecision;
}
export interface SeatLayerPickerGAPromptProps {
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: PromptSlots;
  readonly safeAreaInsets?: SeatLayerPickerDecisionPromptInsetInput;
  readonly onDismiss?: (event: SeatLayerPickerDecisionObservation) => void;
  readonly onConfirm?: (event: SeatLayerPickerDecisionObservation) => void;
}
export interface SeatLayerPickerTablePromptProps extends SeatLayerPickerGAPromptProps {
  readonly candidate: SeatLayerPickerDecisionCandidate | undefined;
  /** Explicit operational replacement for picker.removeCartLine; observers never control it. */
  readonly onRemoveTable?: SeatLayerPickerTableRemovalOperation;
  readonly onRemoved?: (event: SeatLayerPickerDecisionObservation) => void;
}
export interface SeatLayerPickerSeatTierSelectorProps {
  readonly candidate: SeatLayerPickerDecisionCandidate | undefined;
  readonly style?: StyleProp<ViewStyle>;
  readonly slots?: Pick<PromptSlots, 'confirmCardContainer' | 'confirmCardIdentityText'>;
  readonly value?: string | null;
  readonly onValueChange?: (value: string | null) => void;
}

type LeaseHandle = Readonly<{
  lease: SeatLayerPickerPromptLease;
  dismiss: () => boolean;
}>;
type ActivePrompt = Readonly<{
  candidate: SeatLayerPickerDecisionCandidate;
  sourceKey: string;
  handle: LeaseHandle;
  completed: { current: boolean };
  close: () => void;
  isCurrent: () => boolean;
}>;
type DecisionCallbacks = Readonly<{
  dismiss?: (event: SeatLayerPickerDecisionObservation) => void;
  confirm?: (event: SeatLayerPickerDecisionObservation) => void;
  removed?: (event: SeatLayerPickerDecisionObservation) => void;
}>;

function candidateKey(candidate: SeatLayerPickerDecisionCandidate | undefined): string {
  return candidate === undefined ? '' : JSON.stringify([
    candidate.kind, candidate.scopeSessionId, candidate.snapshotSessionId, candidate.epoch, candidate.id,
  ]);
}
function promptMatches(scope: SeatLayerPickerScopeValue, active: ActivePrompt, kind: PromptKind): boolean {
  return scope.presentation.prompt?.kind === `${kind}Decision` &&
    scope.presentation.prompt.context === active.handle.lease.context;
}
function observe(callback: ((event: SeatLayerPickerDecisionObservation) => void) | undefined, decision: SeatLayerPickerDecision): void {
  try { void Promise.resolve(callback?.(Object.freeze({ decision }))).catch(() => undefined); } catch { /* Observation cannot change picker ownership. */ }
}
function decisionScope(scope: SeatLayerPickerScopeValue): SeatLayerPickerDecisionScope {
  return Object.freeze({ controller: scope.controller, snapshot: scope.snapshot, sessionId: scope.sessionId, readOnly: scope.readOnly, isBusy: scope.isBusy });
}
function decisionStyles(scope: SeatLayerPickerScopeValue, slots: unknown): DecisionPromptStyles {
  const styles = resolveSeatLayerPickerStyles(scope.styles, slots as SeatLayerPickerStyles);
  return Object.freeze({
    card: styles.confirmCardContainer,
    title: styles.confirmCardIdentityText,
  });
}

function useCoordinator(): Readonly<{
  scope: SeatLayerPickerScopeValue;
  coordinator: SeatLayerPickerDecisionCoordinator;
  state: ReturnType<SeatLayerPickerDecisionCoordinator['getState']>;
}> {
  const scope = useSeatLayerPickerScope();
  const committedScope = useRef<SeatLayerPickerScopeValue>(scope);
  useLayoutEffect(() => { committedScope.current = scope; }, [scope]);
  const coordinatorRef = useRef<SeatLayerPickerDecisionCoordinator | undefined>(undefined);
  if (!coordinatorRef.current) coordinatorRef.current = new SeatLayerPickerDecisionCoordinator(
    () => decisionScope(committedScope.current),
    (error) => { committedScope.current.reportError(error); },
  );
  const coordinator = coordinatorRef.current;
  const state = useSyncExternalStore(coordinator.subscribe, coordinator.getState, coordinator.getState);
  useLayoutEffect(() => {
    coordinator.reset();
    return () => coordinator.reset();
  }, [coordinator, scope.controller, scope.sessionId]);
  useEffect(() => () => coordinator.dispose(), [coordinator]);
  return Object.freeze({ scope, coordinator, state });
}

function usePromptLease(
  kind: PromptKind,
  sourceKey: string,
  resolveCandidate: (scope: SeatLayerPickerScopeValue) => SeatLayerPickerDecisionCandidate | undefined,
  clearExact: (candidate: SeatLayerPickerDecisionCandidate) => void,
  callbacks: React.MutableRefObject<DecisionCallbacks>,
  coordinator: SeatLayerPickerDecisionCoordinator,
  scope: SeatLayerPickerScopeValue,
): ActivePrompt | undefined {
  const [active, setActive] = useState<ActivePrompt | undefined>(undefined);
  const decisionState = useSyncExternalStore(coordinator.subscribe, coordinator.getState, coordinator.getState);
  const dismissedKey = useRef<string | undefined>(undefined);
  const activeRef = useRef<ActivePrompt | undefined>(undefined);
  const committedSourceKey = useRef(sourceKey);
  useLayoutEffect(() => { activeRef.current = active; }, [active]);
  useLayoutEffect(() => { committedSourceKey.current = sourceKey; }, [sourceKey]);
  const retire = (value: ActivePrompt, reportDismissal = true) => {
    const decision = projectSeatLayerPickerDecision(decisionScope(scope), value.candidate);
    coordinator.dismiss(value.candidate.epoch);
    value.handle.dismiss();
    value.close();
    clearExact(value.candidate);
    if (reportDismissal && decision) observe(callbacks.current.dismiss, decision);
    if (activeRef.current === value) setActive(undefined);
  };
  useEffect(() => {
    const prior = activeRef.current;
    if (prior?.completed.current) {
      setActive(undefined);
      return;
    }
    // The answer to this very question is on its way: the snapshots that come
    // before it are of what it did, and no reason to take the question away.
    if (prior?.sourceKey === sourceKey && coordinator.getState().inFlight) return;
    if (dismissedKey.current !== undefined && dismissedKey.current !== sourceKey) dismissedKey.current = undefined;
    if (sourceKey && dismissedKey.current === sourceKey) return;
    const next = resolveCandidate(scope);
    const viable = next !== undefined && next.kind === kind &&
      projectSeatLayerPickerDecision(decisionScope(scope), next) !== undefined;
    if (prior && (!viable || candidateKey(prior.candidate) !== candidateKey(next))) {
      // A newer typed click is a replacement prompt, not an update to the old
      // command. Invalidate its generation before releasing only its lease.
      if (coordinator.getState().inFlight) coordinator.reset();
      // Runtime invalidation and a newer click are not buyer dismissals.
      retire(prior, false);
    }
    if (!next || !viable || activeRef.current || !coordinator.open(next)) return;
    const context = Object.freeze({ sourceKey, candidateEpoch: next.epoch });
    const claimed = scope.claimPrompt(`seatlayer-picker-${kind}-${candidateKey(next)}`, `${kind}Decision`, context);
    if (!claimed || !claimed.open()) {
      coordinator.dismiss(next.epoch);
      return;
    }
    const completed = { current: false };
    setActive(Object.freeze({
      candidate: next,
      sourceKey,
      handle: Object.freeze({ lease: claimed.lease, dismiss: claimed.dismiss }),
      completed,
      close: () => { dismissedKey.current = sourceKey; },
      isCurrent: () => committedSourceKey.current === sourceKey,
    }));
  }, [active, coordinator, decisionState.inFlight, kind, resolveCandidate, scope, sourceKey]);
  useEffect(() => {
    if (!active || promptMatches(scope, active, kind)) return;
    if (active.completed.current) {
      setActive(undefined);
      return;
    }
    const { candidate, inFlight } = coordinator.getState();
    // Back after the buyer has answered: the answer stands, and only one that
    // fails leaves the question to be dismissed.
    if (inFlight && active.isCurrent()) return;
    const decision = candidate === active.candidate
      ? projectSeatLayerPickerDecision(decisionScope(scope), active.candidate) : undefined;
    if (inFlight) coordinator.reset();
    else coordinator.dismiss(active.candidate.epoch);
    clearExact(active.candidate);
    active.close();
    if (decision) observe(callbacks.current.dismiss, decision);
    setActive(undefined);
  }, [active, clearExact, coordinator, decisionState.inFlight, kind, scope]);
  useEffect(() => {
    if (active && !decisionState.inFlight && decisionState.candidate === undefined && !promptMatches(scope, active, kind)) setActive(undefined);
  }, [active, decisionState.candidate, decisionState.inFlight, kind, scope]);
  useEffect(() => () => {
    const current = activeRef.current;
    if (!current) return;
    coordinator.reset();
    current.handle.dismiss();
    clearExact(current.candidate);
  }, [clearExact, coordinator]);
  return active?.sourceKey === sourceKey ? active : undefined;
}

function TierChoices({
  decision, value, onChange, disabled, scope, styles,
}: Readonly<{
  decision: Extract<SeatLayerPickerDecision, { kind: 'tier' }>;
  value: string | null | undefined; onChange: (value: string) => void; disabled: boolean;
  scope: SeatLayerPickerScopeValue; styles: DecisionPromptStyles;
}>): React.ReactElement | null {
  const { seat, tiers } = decision;
  if (tiers.length === 0) return null;
  const currency = seat.currency ?? scope.snapshot?.currency ?? 'USD';
  return <View accessibilityRole="radiogroup" style={stylesNative.cardTiers}>{tiers.map((tier) => <SeatLayerPickerTierRow
    key={tier.id} disabled={disabled} guidance={seatLayerPickerTierGuidance(scope, tier)} name={tier.name}
    offer={seatLayerPriceOfferOf(scope.snapshot, seat.categoryKey, tier.id)}
    onPress={() => onChange(tier.id)} paintStyle={styles.card} price={scope.formatMoney(tier.price, tier.currency ?? currency)}
    selected={tier.id === value} textStyle={styles.title} theme={scope.resolvedTheme}
  />)}</View>;
}

/** The question on the screen, or the one that was just answered, for as long as its card is seen. */
function usePlacesCard(active: ActivePrompt | undefined, scope: SeatLayerPickerScopeValue): SeatLayerPickerHeldCard<ActivePrompt> | undefined {
  return useSeatLayerPickerHeldCard<ActivePrompt>({
    cut: !scope.isReady || scope.readOnly, id: active === undefined ? undefined : candidateKey(active.candidate), live: active,
    session: `${scope.sessionId}:${scope.snapshot?.sessionId ?? ''}`,
  });
}

function PlacesPrompt({
  kind, card, coordinator, scope, slots, style, safeAreaInsets, callbacks, removeOperation,
}: Readonly<{
  kind: PromptKind; card: SeatLayerPickerHeldCard<ActivePrompt>; coordinator: SeatLayerPickerDecisionCoordinator; scope: SeatLayerPickerScopeValue;
  slots: PromptSlots | undefined; style: StyleProp<ViewStyle> | undefined; safeAreaInsets: SeatLayerPickerDecisionPromptInsetInput | undefined;
  callbacks: React.MutableRefObject<DecisionCallbacks>;
  removeOperation?: SeatLayerPickerTableRemovalOperation;
}>): React.ReactElement | null {
  const active = card.value;
  const { candidate } = active;
  const state = useSyncExternalStore(coordinator.subscribe, coordinator.getState, coordinator.getState);
  const mounted = useRef(false);
  const answerIsBack = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; answerIsBack.current?.(); }; }, []);
  const place = useContext(SeatLayerPickerCardPlaceContext);
  const [asked, setAsked] = useState<Readonly<{ quantity?: number; tierId?: string }>>({});
  // A count or a ticket type that the page no longer offers falls back to one that it does.
  const decision = projectSeatLayerPickerDecision(decisionScope(scope), candidate, asked.quantity, asked.tierId);
  const shown = useRef<React.ReactElement | null>(null);
  // An answered question stays as it was until the answer is back.
  const answered = state.inFlight || state.candidate !== candidate;
  const asks = !card.leaving && !answered && decision !== undefined && decision.kind !== 'tier' && promptMatches(scope, active, kind);
  const inFlight = state.inFlight || scope.isBusy;
  const live = () => active.isCurrent() && promptMatches(scope, active, kind) && coordinator.getState().candidate === candidate;
  const finish = (result: SeatLayerPickerDecision | false | undefined, observer: keyof DecisionCallbacks) => {
    if (!result || !mounted.current) return;
    active.completed.current = true;
    active.close();
    active.handle.dismiss();
    if (candidate.clickEpoch !== undefined) candidate.controller.clearGACandidate(candidate.clickEpoch);
    observe(callbacks.current[observer], result);
  };
  if (asks && (decision.kind === 'ga' || decision.kind === 'table')) {
    const quantity = decision.quantity;
    const tierId = decision.kind === 'ga' ? decision.tierId : undefined;
    // The page puts a tapped table in the selection, and so in the cart, before
    // this asks; only a table the buyer already holds is updated.
    const held = decision.kind === 'table' &&
      scope.snapshot?.selection.some((seat) => seat.label === decision.seat.label && seat.status === 'held') === true;
    const refused = state.error ? seatLayerPickerBuyerError(state.error, scope.strings) : undefined;
    shown.current = <SeatLayerPickerPlacesCard
      busy={inFlight}
      decision={decision}
      held={held}
      onClose={() => { if (!inFlight) void scope.back(); }}
      onConfirm={() => {
        if (inFlight || !live()) return;
        answerIsBack.current = seatLayerPickerAnswerBegins(scope.controller);
        void coordinator.commit(quantity, tierId).then((result) => finish(result, 'confirm')).finally(answerIsBack.current);
      }}
      onQuantity={(next) => setAsked((current) => ({ ...current, quantity: next }))}
      onRemove={kind === 'table' && held ? () => {
        if (inFlight || !live()) return;
        void coordinator.removeTable(removeOperation).then((result) => finish(result, 'removed'));
      } : undefined}
      onTier={(next) => setAsked((current) => ({ ...current, tierId: next }))}
      presence={card}
      refused={refused === undefined ? undefined : [refused.message, refused.detail].filter(Boolean).join(' ')}
      scope={scope}
      slots={slots}
      style={style}
      wide={place !== undefined && !place.docked}
    />;
  } else if (shown.current === null || !(card.leaving || answered)) return null;
  const drawn = asks ? shown.current : React.cloneElement(shown.current, { busy: true, presence: card } as never);
  // The ready-made layout has a place for it, over the map and the cart. In a
  // layout of the host's own it opens over the whole screen.
  return place === undefined
    ? <PlacesModal insets={safeAreaInsets} onOutside={() => { if (!inFlight && !card.leaving) void scope.back(); }}>{drawn}</PlacesModal>
    : drawn;
}

function PlacesModal({ children, insets: given, onOutside }: Readonly<{
  children: React.ReactNode; insets: SeatLayerPickerDecisionPromptInsetInput | undefined; onOutside: () => void;
}>): React.ReactElement {
  const insets = normalizeSeatLayerPickerDecisionPromptInsets(given);
  const { width } = useWindowDimensions();
  const docked = width < seatLayerPickerTokens.size.confirmSheetMaxWidth;
  return <SeatLayerPickerPromptModal visible>
    <Pressable
      accessible={false} onPress={onOutside} style={[StyleSheet.absoluteFill, { backgroundColor: seatLayerPickerCardVeil }]}
      testID="seatlayer-prompt-outside"
    />
    <View
      pointerEvents="box-none"
      style={[stylesNative.modalLayer, { paddingTop: insets.top }, docked ? null : { paddingBottom: insets.bottom, ...seatLayerPickerScreenSides(insets) }]}
    >
      <SeatLayerPickerCardPlaceContext.Provider value={docked ? { bottom: insets.bottom, docked } : { docked }}>
        {children}
      </SeatLayerPickerCardPlaceContext.Provider>
    </View>
  </SeatLayerPickerPromptModal>;
}

function useCallbacks(callbacks: DecisionCallbacks): React.MutableRefObject<DecisionCallbacks> {
  const current = useRef(callbacks);
  useLayoutEffect(() => { current.current = callbacks; }, [callbacks]);
  return current;
}

/** Controller-store-backed GA prompt. It subscribes only to the typed GA candidate store. */
export function SeatLayerPickerGAPrompt(props: SeatLayerPickerGAPromptProps): React.ReactElement | null {
  const { scope, coordinator, state } = useCoordinator();
  useSeatLayerPickerReadyMadePlaces();
  const click = useSyncExternalStore(scope.controller.subscribeGACandidate, scope.controller.getGACandidate, scope.controller.getGACandidate);
  useSeatLayerPickerAreaRefusal(scope, click, state.inFlight ? 'answering' : state.error === undefined ? undefined : 'told');
  const callbacks = useCallbacks(Object.freeze({ dismiss: props.onDismiss, confirm: props.onConfirm }));
  const resolve = useMemo(() => (value: SeatLayerPickerScopeValue) => click ? createSeatLayerPickerGACandidate(decisionScope(value), click.clickEpoch, click.areaId) : undefined, [click]);
  const clear = useMemo(() => (candidate: SeatLayerPickerDecisionCandidate) => { if (candidate.clickEpoch !== undefined) candidate.controller.clearGACandidate(candidate.clickEpoch); }, []);
  const active = usePromptLease('ga', click ? `${click.clickEpoch}:${click.areaId}` : '', resolve, clear, callbacks, coordinator, scope);
  const card = usePlacesCard(active, scope);
  return card ? <PlacesPrompt key={candidateKey(card.value.candidate)} kind="ga" card={card} coordinator={coordinator} scope={scope} slots={props.slots} style={props.style} safeAreaInsets={props.safeAreaInsets} callbacks={callbacks} /> : null;
}

/** Scoped variable-table prompt. onRemoveTable is the only host-controlled mutation seam. */
export function SeatLayerPickerTablePrompt(props: SeatLayerPickerTablePromptProps): React.ReactElement | null {
  const { scope, coordinator } = useCoordinator();
  useSeatLayerPickerReadyMadePlaces();
  const callbacks = useCallbacks(Object.freeze({ dismiss: props.onDismiss, confirm: props.onConfirm, removed: props.onRemoved }));
  const resolve = useMemo(() => () => props.candidate, [props.candidate]);
  const clear = useMemo(() => () => undefined, []);
  const active = usePromptLease('table', candidateKey(props.candidate), resolve, clear, callbacks, coordinator, scope);
  const card = usePlacesCard(active, scope);
  return card ? <PlacesPrompt key={candidateKey(card.value.candidate)} kind="table" card={card} coordinator={coordinator} scope={scope} slots={props.slots} style={props.style} safeAreaInsets={props.safeAreaInsets} callbacks={callbacks} removeOperation={props.onRemoveTable} /> : null;
}

/** Inline seat-tier selector for the confirmation card; it deliberately has no Select action. */
export function SeatLayerPickerSeatTierSelector(props: SeatLayerPickerSeatTierSelectorProps): React.ReactElement | null {
  const scope = useSeatLayerPickerScope();
  const decision = projectSeatLayerPickerDecision(decisionScope(scope), props.candidate);
  const key = candidateKey(props.candidate);
  const [localValue, setLocalValue] = useState<string | null>(decision?.kind === 'tier' ? decision.tierId : null);
  const authoritativeRef = useRef<string | undefined>(undefined);
  const tierSignature = decision?.kind === 'tier' ? JSON.stringify(decision.tiers.map((tier) => tier.id)) : '';
  const authoritativeTier = decision?.kind === 'tier' ? decision.tierId : null;
  useEffect(() => {
    if (decision?.kind !== 'tier') return;
    const authority = `${key}:${authoritativeTier ?? ''}:${tierSignature}`;
    const validLocal = localValue !== null && decision.tiers.some((tier) => tier.id === localValue);
    if (authoritativeRef.current === undefined || authoritativeRef.current !== authority || !validLocal) setLocalValue(decision.tierId);
    authoritativeRef.current = authority;
  }, [authoritativeTier, key, localValue, tierSignature]);
  if (decision?.kind !== 'tier') return null;
  const selected = props.value === undefined ? localValue : props.value;
  const tiers = decision.tiers;
  const value = selected !== null && tiers.some((tier) => tier.id === selected) ? selected : decision.tierId;
  const change = (tierId: string) => {
    if (props.value === undefined) setLocalValue(tierId);
    try { void Promise.resolve(props.onValueChange?.(tierId)).catch(() => undefined); } catch { /* Tier observation never controls confirmation ownership. */ }
  };
  const styles = decisionStyles(scope, props.slots); const localStyle = sanitizeSeatLayerPickerStyle(props.style);
  const singleGuidance = tiers.length === 1 ? seatLayerPickerTierGuidance(scope, tiers[0]!) : undefined;
  if (tiers.length < 2) return singleGuidance ? <Text style={[stylesNative.guidance, { color: scope.resolvedTheme.colors.mutedText, fontFamily: scope.resolvedTheme.fontFamily }, styles.title]}>{singleGuidance}</Text> : null;
  return <View style={[stylesNative.inline, styles.card, localStyle]}>
    <TierChoices decision={decision} value={value} onChange={change} disabled={scope.isBusy} scope={scope} styles={styles} />
  </View>;
}

const stylesNative = seatLayerPickerBoldStyles(StyleSheet.create({
  modalLayer: { flex: 1, justifyContent: 'flex-end' },
  cardTiers: { gap: seatLayerPickerTokens.size.confirmTierGap }, guidance: { ...seatLayerPickerLineStart, marginTop: 2, fontSize: 11 },
  inline: { gap: 8 },
}));
