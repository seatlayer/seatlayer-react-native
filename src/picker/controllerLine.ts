import {
  seatLayerJoinLineCommand,
  seatLayerPickerNoticeEvent,
  seatLayerWaitingLineCapability,
  seatLayerWaitingLineEvent,
} from '../bridge/protocol';
import { SeatLayerError } from '../errors';
import { asObject } from '../json';
import { SeatLayerPickerRenamedController } from './controllerRenamed';
import {
  decodeSeatLayerPickerNotice,
  decodeSeatLayerWaitingLine,
  SeatLayerWaitingLineStore,
  type SeatLayerPickerNotice,
  type SeatLayerWaitingLine,
} from './waitingLine';

export type SeatLayerPickerNoticeListener = (notice: SeatLayerPickerNotice) => void;

/** The waiting line (`waiting-line-v1`) and the page's messages. */
export class SeatLayerPickerLineController extends SeatLayerPickerRenamedController {
  private readonly waitingLine = new SeatLayerWaitingLineStore();
  private joinInFlight: Promise<boolean> | undefined;
  private readonly noticeListeners = new Set<SeatLayerPickerNoticeListener>();
  /** The last of the two received is the truth, so both feed the one store. */
  private readonly unsubscribeLineSnapshots = this.subscribe(() => {
    this.waitingLine.accept(this.hasWaitingLine ? this.getSnapshot()?.line ?? null : null);
  });
  private readonly unsubscribeLineEvents = this.mapController.on('unknownEvent', ({ name, payload }) => {
    if (name === seatLayerWaitingLineEvent && this.hasWaitingLine) {
      this.waitingLine.accept(decodeSeatLayerWaitingLine(asObject(payload)?.line));
    }
    if (name === seatLayerPickerNoticeEvent && this.mapController.supportsPickerEvent(name)) {
      const notice = decodeSeatLayerPickerNotice(payload);
      if (notice === undefined) return;
      for (const listener of [...this.noticeListeners]) {
        try {
          listener(notice);
        } catch {
          // A listener of the app cannot break the bridge's event pump.
        }
      }
    }
  });

  private get hasWaitingLine(): boolean {
    return this.mapController.isReady &&
      this.mapController.supportsPickerCapability(seatLayerWaitingLineCapability);
  }

  /**
   * What the event's waiting line says now, or null on an event without one.
   * `snapshot.line` is the line as of that snapshot; this one is always the
   * latest.
   */
  getLine = (): SeatLayerWaitingLine | null => this.waitingLine.line;

  /** Whether a press on the line's button still waits for its answer. */
  getLineJoining = (): boolean => this.waitingLine.joining;

  /**
   * Called when the line changes: once a second during a countdown. The
   * controller's own `subscribe` is not called for it.
   */
  subscribeLine = (listener: () => void): (() => void) => this.waitingLine.subscribe(listener);

  get supportsJoinLine(): boolean {
    return this.available(seatLayerWaitingLineCapability, seatLayerJoinLineCommand);
  }

  /**
   * Joins the line, where its button offers to (`button.joins`). Answers
   * whether the buyer is in the line now, and false on a page without one. A
   * call made while another waits for its answer is that same call.
   */
  joinLine(): Promise<boolean> {
    if (this.disposed) return Promise.reject(SeatLayerError.destroyed());
    if (this.joinInFlight) return this.joinInFlight;
    if (!this.supportsJoinLine) return Promise.resolve(false);
    const flight = this.serial(async () =>
      asObject(await this.command(seatLayerJoinLineCommand))?.joined === true);
    this.joinInFlight = flight;
    this.waitingLine.setJoining(true);
    void flight.finally(() => {
      if (this.joinInFlight !== flight) return;
      this.joinInFlight = undefined;
      this.waitingLine.setJoining(false);
    }).catch(() => {});
    return flight;
  }

  /**
   * A message of the page to show for a moment, such as "It's your turn". The
   * ready-made picker shows it as a toast; subscribing never replays one.
   */
  subscribeNotice = (listener: SeatLayerPickerNoticeListener): (() => void) => {
    this.noticeListeners.add(listener);
    return () => {
      this.noticeListeners.delete(listener);
    };
  };

  override dispose(): void {
    this.unsubscribeLineSnapshots();
    this.unsubscribeLineEvents();
    this.noticeListeners.clear();
    this.waitingLine.dispose();
    super.dispose();
  }
}
