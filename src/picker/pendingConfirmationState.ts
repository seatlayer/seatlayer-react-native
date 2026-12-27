import {
  type ConfirmedCartProjection,
  projectConfirmedCart,
  type SeatLayerCartLineLike,
  type SeatLayerSelectedSeatLike,
} from "./cartLines";
import { seatLayerSoldTogether, type SeatLayerSeatsTogether } from "./seatsTogether";

export type { SeatLayerSelectedSeatLike } from "./cartLines";

/** The immutable portion of a picker snapshot this local coordinator needs. */
export interface PickerSelectionSnapshotLike {
  readonly sessionId: string;
  readonly revision: number;
  readonly selection: readonly SeatLayerSelectedSeatLike[];
  /** The seats that the open card asks about together. */
  readonly together?: SeatLayerSeatsTogether;
  readonly hold?: { readonly active?: boolean; readonly owner?: string };
  readonly cartLines?: readonly SeatLayerCartLineLike[];
  readonly cartCountText?: string;
}

/** The page's words for a cart, and the labels of the lines they count. */
export interface SeatLayerCountedCart {
  readonly words: string | null;
  readonly labels: readonly string[];
}

export interface PendingDeselectionIntent {
  /** Renderer seat identity when supplied by the snapshot. */
  readonly id: string | null;
  /** Stable inventory label accepted by the deselection command. */
  readonly label: string;
  /** Parent chart-object identity, retained without deriving it from display text. */
  readonly objectId: string | null;
  /** Stable local correlation for completing this exact cancellation. */
  readonly key: string;
}

export interface PendingConfirmationState {
  readonly sessionId: string | null;
  readonly revision: number | null;
  readonly selection: readonly SeatLayerSelectedSeatLike[];
  /** The seats that the open card asks about together; null while it asks about one. */
  readonly together?: SeatLayerSeatsTogether | null;
  readonly answered: readonly string[];
  readonly pending: SeatLayerSelectedSeatLike | null;
  /** Tracks a config/read-only policy change even when revision is unchanged. */
  readonly confirmationEnabled: boolean;
  /** Whether the last applied snapshot carried a live hold. */
  readonly holdActive: boolean;
  /** The last applied snapshot's cart. */
  readonly cart: SeatLayerCountedCart;
  /** The cart when no card was asking: what the buyer had agreed to. */
  readonly agreed: SeatLayerCountedCart;
}

/** Inputs are deliberately small so scope policy remains independent of layout. */
export interface PendingConfirmationPolicy {
  readonly confirmationEnabled: boolean;
}

export interface CancelPendingResult {
  readonly state: PendingConfirmationState;
  readonly intent: PendingDeselectionIntent | null;
}

export const initialPendingConfirmationState =
  (): PendingConfirmationState => Object.freeze({
    sessionId: null,
    revision: null,
    selection: Object.freeze([]),
    together: null,
    answered: Object.freeze([]),
    pending: null,
    confirmationEnabled: true,
    holdActive: false,
    cart: emptyCart,
    agreed: emptyCart,
  });

/** Starts a new picker session without retaining an answered/pending seat. */
export function resetPendingConfirmationState(): PendingConfirmationState {
  return initialPendingConfirmationState();
}

/**
 * Applies only newer immutable snapshots. The selection's last unanswered
 * seat wins, which makes a rapid multi-pick surface the newest confirmation
 * first without inserting a local field into the runtime snapshot. A whole
 * suite is one question, and one answer is the answer for all of its seats. So
 * are seats together: the question is about the one the buyer pressed.
 */
export function applyPendingConfirmationSnapshot(
  state: PendingConfirmationState,
  snapshot: PickerSelectionSnapshotLike,
  policy: PendingConfirmationPolicy = enabledPendingConfirmationPolicy,
  /** The pending seat has been answered, and the answer is still on its way: a newer seat waits. */
  answering = false,
): PendingConfirmationState {
  const confirmationEnabled = policy.confirmationEnabled === true;
  if (state.sessionId === snapshot.sessionId && state.revision !== null) {
    if (snapshot.revision < state.revision) return state;
    if (snapshot.revision === state.revision && state.confirmationEnabled === confirmationEnabled) return state;
  }

  const sessionChanged = state.sessionId !== snapshot.sessionId ||
    state.confirmationEnabled !== confirmationEnabled;
  const selection = Object.freeze([...snapshot.selection]);
  const present = new Set(
    selection.map(selectionKey).filter((key): key is string => key !== null),
  );
  const answered = sessionChanged
    ? Object.freeze([])
    : withSoldTogether(state.answered.filter((key) => present.has(key)), selection);
  const holdActive = snapshot.hold?.active === true;
  const next = {
    sessionId: snapshot.sessionId,
    revision: snapshot.revision,
    selection,
    together: snapshot.together ?? null,
    answered,
    confirmationEnabled,
    holdActive,
    cart: countedCart(snapshot),
    agreed: sessionChanged ? emptyCart : state.agreed,
  } as const;
  if (!confirmationEnabled) return settled({ ...next, pending: null });
  if (answering && !sessionChanged && state.pending !== null) {
    const key = selectionKey(state.pending);
    const asked = key === null || answered.includes(key) ? undefined : selection.find((seat) => selectionKey(seat) === key);
    if (asked !== undefined && (!holdActive || state.holdActive)) return settled({ ...next, pending: asked });
  }
  if (!holdActive || (!sessionChanged && state.holdActive)) return withPending(next);

  // The seats a hold ARRIVES with were not asked about here (a session resumed
  // with its hold, or seats the runtime held itself), so they are adopted as
  // answered. A card already unanswered when the hold begins keeps its
  // question. Seats tapped while the hold lives are asked about as usual.
  const retainedKey = sessionChanged || state.pending === null
    ? null
    : selectionKey(state.pending);
  const retained = retainedKey === null || answered.includes(retainedKey)
    ? undefined
    : selection.find((seat) => selectionKey(seat) === retainedKey);
  const adopted = selection
    .map(selectionKey)
    .filter((key): key is string => key !== null && key !== retainedKey && !answered.includes(key));
  return settled({
    ...next,
    answered: Object.freeze([...answered, ...adopted]),
    pending: retained ?? null,
  });
}

/**
 * `answered`, and the seats of `selection` that are sold only with one of
 * those. One that comes up for sale while the picker is open joins the others
 * after the buyer has answered.
 */
function withSoldTogether(
  answered: readonly string[], selection: readonly SeatLayerSelectedSeatLike[],
): readonly string[] {
  const keys = new Set(answered);
  for (const seat of selection) {
    if (!seat.resale || !keys.has(selectionKey(seat) ?? '')) continue;
    for (const one of seatLayerSoldTogether(selection, seat)) {
      const key = selectionKey(one);
      if (key !== null) keys.add(key);
    }
  }
  return Object.freeze([...keys]);
}

/** `state`, whose cart the buyer has agreed to where no card is asking. */
function settled(state: PendingConfirmationState): PendingConfirmationState {
  return Object.freeze(state.pending === null ? { ...state, agreed: state.cart } : state);
}

function countedCart(snapshot: PickerSelectionSnapshotLike): SeatLayerCountedCart {
  if (snapshot.cartCountText === undefined) return emptyCart;
  return Object.freeze({
    words: snapshot.cartCountText,
    labels: Object.freeze((snapshot.cartLines ?? []).map((line) => line.label ?? '')),
  });
}

/**
 * The page's words for the tickets the buyer has agreed to, or null for the
 * picker's own count. The page already counts what an open card asks about, so
 * these are its words from before the card, while they still count the lines
 * that are left without it.
 */
export function confirmedCountTextForPending(
  state: Pick<PendingConfirmationState, "agreed" | "pending">,
  snapshot: Pick<PickerSelectionSnapshotLike, "cartCountText" | "cartLines" | "together"> | undefined,
): string | null {
  if (state.pending === null) return snapshot?.cartCountText ?? null;
  const { labels, words } = state.agreed;
  if (words === null) return null;
  const left = projectConfirmedCart(snapshot?.cartLines ?? [], state.pending, snapshot?.together).items;
  return left.length === labels.length && left.every((line) => labels.includes(line.label ?? '')) ? words : null;
}

/** Only an explicit bridge opt-out or an active read-only lease suppresses cards. */
export function seatLayerPickerPendingConfirmationPolicy(
  bridgeConfig: unknown,
  readOnly: unknown,
): PendingConfirmationPolicy {
  return Object.freeze({
    confirmationEnabled: readOnly !== true && ownBoolean(bridgeConfig, 'confirmSelection') !== false,
  });
}

/** Marks the current card answered locally; no select intent is emitted. */
export function confirmPending(
  state: PendingConfirmationState,
): PendingConfirmationState {
  const key = state.pending === null ? null : selectionKey(state.pending);
  if (key === null || state.answered.includes(key)) return state;
  // The seats that were asked about with it have the same answer.
  const run = state.together?.seatId === state.pending?.id ? state.together?.seatIds ?? [] : [];
  const keys = state.selection
    .filter((seat) => run.includes(seat.id ?? ''))
    .map(selectionKey)
    .filter((other): other is string => other !== null && other !== key && !state.answered.includes(other));
  return withPending({
    ...state, answered: withSoldTogether([...state.answered, key, ...keys], state.selection),
  });
}

/**
 * Returns the exact snapshot identity needed by an outer command layer to
 * deselect it. The pending card remains visible until that command succeeds.
 */
export function cancelPending(
  state: PendingConfirmationState,
  expected?: SeatLayerSelectedSeatLike,
): CancelPendingResult {
  if (
    state.pending === null ||
    (expected && !samePendingSeat(state.pending, expected))
  ) {
    return { state, intent: null };
  }
  const key = selectionKey(state.pending);
  const label = text(state.pending.label);
  if (key === null || label === null) return { state, intent: null };
  return {
    state,
    intent: Object.freeze({
      id: text(state.pending.id),
      label,
      objectId: text(state.pending.objectId),
      key,
    }),
  };
}

/** Completes only the cancellation still attached to the current pending seat. */
export function completePendingCancel(
  state: PendingConfirmationState,
  intent: PendingDeselectionIntent,
): PendingConfirmationState {
  if (state.pending === null || selectionKey(state.pending) !== intent.key) {
    return state;
  }
  return withPending({ ...state, answered: Object.freeze([...state.answered, intent.key]) });
}

/**
 * The pending card is the only locally excluded selection. Cart totals remain
 * derived from cart lines, including GA/table quantities, rather than from a
 * snapshot's selection count.
 */
export function confirmedCartForPending<T extends SeatLayerCartLineLike>(
  state: PendingConfirmationState,
  items: readonly T[],
): ConfirmedCartProjection<T> {
  return projectConfirmedCart(items, state.pending, state.together);
}

function withPending(
  state: Omit<PendingConfirmationState, "pending"> & {
    readonly pending?: SeatLayerSelectedSeatLike | null;
  },
): PendingConfirmationState {
  const answered = new Set(state.answered);
  let pending: SeatLayerSelectedSeatLike | null = null;
  if (state.pending === null) return settled({ ...state, pending });
  const run = state.together?.seatIds ?? [];
  const pressed = state.selection.find((seat) => seat.id === state.together?.seatId);
  const pressedKey = pressed === undefined ? null : selectionKey(pressed);
  if (pressed !== undefined && pressedKey !== null && !answered.has(pressedKey)) {
    return settled({ ...state, pending: pressed });
  }
  for (let index = state.selection.length - 1; index >= 0; index -= 1) {
    const seat = state.selection[index]!;
    // The pressed seat was answered a moment ago, and these with it.
    if (run.includes(seat.id ?? '')) continue;
    const key = selectionKey(seat);
    if (key !== null && !answered.has(key)) {
      // One card for a whole suite, on the first of its seats.
      pending = state.selection.find((item) => selectionKey(item) === key) ?? seat;
      break;
    }
  }
  return settled({ ...state, pending });
}

/** A structural identity for inventory objects, never derived from display copy. */
export function seatLayerPickerSeatIdentity(
  seat: SeatLayerSelectedSeatLike,
): string | null {
  const id = text(seat.id);
  const label = text(seat.label);
  const objectId = text(seat.objectId);
  if (id === null && label === null && objectId === null) return null;
  return JSON.stringify([id, label, objectId]);
}

export function samePendingSeat(
  left: SeatLayerSelectedSeatLike,
  right: SeatLayerSelectedSeatLike,
): boolean {
  const leftKey = selectionKey(left);
  return leftKey !== null && leftKey === selectionKey(right);
}

/** What one card asks about: a seat, or a suite with all of its seats. */
function selectionKey(seat: SeatLayerSelectedSeatLike): string | null {
  const suite = text(seat.suite?.id);
  return suite === null ? seatLayerPickerSeatIdentity(seat) : JSON.stringify(["suite", suite]);
}

const emptyCart: SeatLayerCountedCart = Object.freeze({ words: null, labels: Object.freeze([]) });

function text(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed.length === 0 ? null : trimmed;
}

const enabledPendingConfirmationPolicy = Object.freeze({ confirmationEnabled: true });

function ownBoolean(value: unknown, key: string): boolean | undefined {
  if (!value || (typeof value !== 'object' && typeof value !== 'function')) return undefined;
  try {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && 'value' in descriptor && typeof descriptor.value === 'boolean'
      ? descriptor.value
      : undefined;
  } catch {
    return undefined;
  }
}
