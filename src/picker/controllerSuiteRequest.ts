import {
  seatLayerRequestSuiteCommand,
  seatLayerSeatRetapEvent,
  seatLayerSuiteAskEvent,
  seatLayerSuiteRequestCapability,
} from '../bridge/protocol';
import { SeatLayerError } from '../errors';
import type { JsonObject } from '../json';
import type { SeatLayerConfiguration } from '../types';
import { SeatLayerPickerReaderController } from './controllerReader';
import {
  decodeSeatLayerPickerSuiteRequest,
  decodeSeatLayerSuiteRequestAnswer,
  type SeatLayerPickerSuiteRequest,
  type SeatLayerSuiteRequestAnswer,
  type SeatLayerSuiteRequestAnswers,
} from './suiteRequest';

/**
 * How long the page may take to say what a press beside the suite's card was
 * on. The light stays on the suite until then.
 */
export const seatLayerSuitePressMs = 350;

const deselectCommand = 'picker.deselectObjects';

/**
 * The suite without a price that the buyer has pressed (`suite-ask-v1`).
 *
 * It is no selection: the page keeps it lit, counts it nowhere, and takes the
 * light off when its seats are given back.
 */
export class SeatLayerPickerSuiteRequestController extends SeatLayerPickerReaderController {
  private asked: SeatLayerPickerSuiteRequest | null = null;
  private readonly askedListeners = new Set<() => void>();
  private lookOnly = false;
  /** The seats selected before the last snapshot. */
  private selectedBefore: ReadonlySet<string> = new Set();
  /** A suite left by a press on the map, still lit until the page has said what was pressed. */
  private leaving: { readonly suite: SeatLayerPickerSuiteRequest; readonly timer: ReturnType<typeof setTimeout> } | undefined;

  private readonly unsubscribeSuiteEvents = this.mapController.on('unknownEvent', ({ name, payload }) => {
    if (name === seatLayerSuiteAskEvent) this.hearSuiteAsk(payload);
    if (name === seatLayerSeatRetapEvent && this.mapController.supportsPickerEvent(name)) this.leaveSuiteRequest();
  });
  private readonly unsubscribeSuiteSelection = this.subscribe(() => {
    const before = this.selectedBefore;
    this.selectedBefore = new Set(this.getSnapshot()?.selection.map((seat) => seat.id));
    const suite = this.asked ?? this.leaving?.suite;
    if (suite === undefined) return;
    for (const id of this.selectedBefore) {
      if (!before.has(id) && !suite.seatIds.includes(id)) { this.leaveSuiteRequest(); return; }
    }
  });
  private readonly unsubscribeSuiteArea = this.subscribeGACandidate(() => {
    if (this.getGACandidate() !== undefined) this.leaveSuiteRequest();
  });

  /**
   * The suite the buyer may ask the organizer for, whose card is up, or null.
   *
   * Set by a press on a suite that shows no price, where the picker asks for
   * such suites (`suiteRequests` in its options). Null again after
   * `dismissSuiteRequest`, after a press on another place, and on a new page.
   */
  getSuiteRequest = (): SeatLayerPickerSuiteRequest | null => this.asked;

  /** Called when `getSuiteRequest` changes. The controller's own `subscribe` is not called for it. */
  subscribeSuiteRequest = (listener: () => void): (() => void) => {
    this.askedListeners.add(listener);
    return () => { this.askedListeners.delete(listener); };
  };

  /**
   * Asks the organizer for the suite of `getSuiteRequest` with what the buyer
   * typed.
   *
   * The page checks the answers: a name and an email address are needed. It
   * says what is wrong in the buyer's language. Sending does not take the card
   * down; `dismissSuiteRequest` does. Rejects when no suite is asked for, and
   * when the page gives no answer.
   */
  sendSuiteRequest(answers: SeatLayerSuiteRequestAnswers): Promise<SeatLayerSuiteRequestAnswer> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    const { asked } = this;
    if (asked === null) {
      return Promise.reject(new SeatLayerError('bad_payload', 'No suite is being asked for.'));
    }
    const typed = (key: keyof SeatLayerSuiteRequestAnswers): string => {
      const value: unknown = answers?.[key];
      return typeof value === 'string' ? value : '';
    };
    return this.serial(async () => decodeSeatLayerSuiteRequestAnswer(
      await this.command(seatLayerRequestSuiteCommand, {
        suiteId: asked.id,
        name: typed('name'),
        email: typed('email'),
        phone: typed('phone'),
        message: typed('message'),
      }),
    ));
  }

  /** Takes the card of `getSuiteRequest` down and the light off its seats. */
  dismissSuiteRequest(): Promise<void> {
    const { asked } = this;
    if (asked === null) return Promise.resolve();
    this.setSuiteRequest(null);
    return this.giveSuiteBack(asked);
  }

  /**
   * @internal The map was pressed beside the card. The card leaves at once, and
   * the light after what the page has to say about that press: on another suite
   * without a price it has moved the light itself, and on the same one it says
   * the suite again.
   */
  leaveSuiteRequestByPress(): void {
    const { asked } = this;
    if (asked === null) return;
    this.settleLeaving();
    this.leaving = { suite: asked, timer: setTimeout(() => this.settleLeaving(), seatLayerSuitePressMs) };
    this.setSuiteRequest(null);
  }

  protected override startConfig(
    configuration: SeatLayerConfiguration,
    config: JsonObject | undefined,
  ): JsonObject | undefined {
    this.forgetSuite();
    this.lookOnly = config?.readOnly === true;
    return super.startConfig(configuration, config);
  }

  protected override resetForRuntimeReload(): void {
    this.forgetSuite();
    super.resetForRuntimeReload();
  }

  override dispose(): void {
    this.unsubscribeSuiteEvents();
    this.unsubscribeSuiteSelection();
    this.unsubscribeSuiteArea();
    this.askedListeners.clear();
    this.forgetSuite();
    super.dispose();
  }

  private hearSuiteAsk(payload: unknown): void {
    if (this.lookOnly || !this.mapController.isReady || !this.mapController.supportsPickerCapability(seatLayerSuiteRequestCapability)) return;
    const asked = decodeSeatLayerPickerSuiteRequest(payload);
    if (asked === undefined) return;
    this.forgetLeaving();
    // The latest press counts: a standing area is asked about no longer.
    const area = this.getGACandidate();
    if (area !== undefined) this.clearGACandidate(area.clickEpoch);
    this.setSuiteRequest(asked);
  }

  /** The buyer pressed another place: the suite makes room for its card. */
  private leaveSuiteRequest(): void {
    this.settleLeaving();
    void this.dismissSuiteRequest().catch(() => undefined);
  }

  private giveSuiteBack(suite: SeatLayerPickerSuiteRequest): Promise<void> {
    if (this.disposed || !this.mapController.isReady) return Promise.resolve();
    return this.mutation(deselectCommand, { objects: [suite.seatId] }).then(() => undefined);
  }

  private settleLeaving(): void {
    const suite = this.leaving?.suite;
    this.forgetLeaving();
    if (suite !== undefined) void this.giveSuiteBack(suite).catch(() => undefined);
  }

  private forgetLeaving(): void {
    if (this.leaving !== undefined) clearTimeout(this.leaving.timer);
    this.leaving = undefined;
  }

  private forgetSuite(): void {
    this.forgetLeaving();
    this.setSuiteRequest(null);
  }

  private setSuiteRequest(next: SeatLayerPickerSuiteRequest | null): void {
    // A second press on the lit suite sends it again: the same words are no change.
    if (this.asked === next || (next !== null && JSON.stringify(this.asked) === JSON.stringify(next))) return;
    this.asked = next;
    for (const listener of [...this.askedListeners]) listener();
  }
}
