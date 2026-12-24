import { useEffect, useSyncExternalStore } from 'react';

import { seatLayerPickerAnnounce } from './a11y';
import type { SeatLayerPickerController } from './controller';
import { seatLayerPickerBuyerError } from './errorWords';
import type { SeatLayerPickerScopeValue } from './pickerScopeTypes';
import type { SeatLayerSuiteRequestAnswer, SeatLayerSuiteRequestField } from './suiteRequest';

/** What the buyer has typed for one suite, and what became of it. */
export interface SeatLayerSuiteFormState {
  /** The suite that is asked for. */
  readonly id: string;
  readonly open: boolean;
  /** The page is asking the organizer now. */
  readonly sending: boolean;
  /** What came of the last try. */
  readonly answer: SeatLayerSuiteRequestAnswer;
  /** Written with every letter, which draws nothing again. */
  readonly typed: Record<SeatLayerSuiteRequestField, string>;
}

type FormController = Pick<SeatLayerPickerController,
  'getSuiteRequest' | 'subscribeSuiteRequest' | 'sendSuiteRequest' | 'dismissSuiteRequest'>;

const unanswered: SeatLayerSuiteRequestAnswer = Object.freeze({
  sent: false, nameText: null, emailText: null, messageText: null,
});

/**
 * The form of the suite a controller asks about.
 *
 * It is kept beside the controller and not in the card, because the view from a
 * seat takes the card off the screen and nothing that was typed may go with it.
 * Another suite, and no suite, start with an empty form.
 */
export class SeatLayerSuiteFormStore {
  private state: SeatLayerSuiteFormState | null = null;
  private greeted: string | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly controller: FormController) {
    this.follow();
    controller.subscribeSuiteRequest(this.follow);
  }

  getState = (): SeatLayerSuiteFormState | null => this.state;

  /** Whether the form covers the picker. */
  isOpen = (): boolean => this.state?.open === true;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  /** True once for each suite: its card has come up, and not come back. */
  arrive(): boolean {
    if (this.state === null || this.greeted === this.state.id) return false;
    this.greeted = this.state.id;
    return true;
  }

  open(): void { this.change({ open: true }); }

  /** Back to the card. The organizer who has the request is not asked again, so the card goes too. */
  close(): void {
    const sent = this.state?.answer.sent === true;
    this.change({ open: false });
    if (sent) void this.controller.dismissSuiteRequest().catch(() => undefined);
  }

  /** What the buyer types in a field takes away what was wrong with it. */
  type(field: SeatLayerSuiteRequestField, text: string): void {
    if (this.state === null) return;
    this.state.typed[field] = text;
    const { answer } = this.state;
    if (field === 'name' && answer.nameText !== null) this.change({ answer: { ...answer, nameText: null } });
    if (field === 'email' && answer.emailText !== null) this.change({ answer: { ...answer, emailText: null } });
  }

  /** Asks the organizer with what was typed; one request at a time. */
  async send(scope: Pick<SeatLayerPickerScopeValue, 'emitHaptic' | 'strings'>): Promise<void> {
    const asked = this.state;
    const sentText = this.controller.getSuiteRequest()?.form.sent;
    if (asked === null || asked.sending || asked.answer.sent) return;
    const { typed } = asked;
    this.change({ sending: true });
    let answer: SeatLayerSuiteRequestAnswer;
    try {
      answer = await this.controller.sendSuiteRequest({
        name: typed.name.trim(), email: typed.email.trim(), phone: typed.phone.trim(), message: typed.message.trim(),
      });
    } catch (error) {
      answer = { ...unanswered, messageText: seatLayerPickerBuyerError(error, scope.strings).message };
    }
    // Another suite, or a new page: nobody is waiting for this answer.
    if (this.state?.typed !== typed) return;
    // A buyer who had gone back to the card is told as well.
    this.change({ sending: false, answer, open: this.state.open || answer.sent });
    if (answer.sent) scope.emitHaptic('seatConfirmed');
    seatLayerPickerAnnounce(answer.sent ? sentText : answer.messageText);
  }

  private readonly follow = (): void => {
    const id = this.controller.getSuiteRequest()?.id;
    if (id === this.state?.id) return;
    this.greeted = undefined;
    this.state = id === undefined ? null : Object.freeze({
      id, open: false, sending: false, answer: unanswered, typed: { name: '', email: '', phone: '', message: '' },
    });
    this.tell();
  };

  private change(next: Partial<SeatLayerSuiteFormState>): void {
    if (this.state === null) return;
    this.state = Object.freeze({ ...this.state, ...next });
    this.tell();
  }

  private tell(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

const stores = new WeakMap<object, SeatLayerSuiteFormStore>();

const never = (): (() => void) => () => {};
const nothing = (): null => null;
const closed = (): boolean => false;

/** The one form of a controller; undefined for a stand-in controller that asks for no suites. */
export function seatLayerSuiteFormOf(controller: SeatLayerPickerController): SeatLayerSuiteFormStore | undefined {
  if (typeof controller.subscribeSuiteRequest !== 'function') return undefined;
  const held = stores.get(controller);
  if (held !== undefined) return held;
  const created = new SeatLayerSuiteFormStore(controller);
  stores.set(controller, created);
  return created;
}

export function useSeatLayerSuiteForm(store: SeatLayerSuiteFormStore | undefined): SeatLayerSuiteFormState | null {
  const read = store?.getState ?? nothing;
  return useSyncExternalStore(store?.subscribe ?? never, read, read);
}

/** Whether the form covers the picker. A letter typed in it draws nothing here. */
export function useSeatLayerSuiteFormOpen(controller: SeatLayerPickerController): boolean {
  const store = seatLayerSuiteFormOf(controller);
  const read = store?.isOpen ?? closed;
  return useSyncExternalStore(store?.subscribe ?? never, read, read);
}

/** Calls `onArrive` when a suite's card comes up, and not when it comes back from the view from a seat. */
export function useSeatLayerSuiteArrival(store: SeatLayerSuiteFormStore | undefined, onArrive: () => void): void {
  useEffect(() => { if (store?.arrive() === true) onArrive(); }, [store]);
}
