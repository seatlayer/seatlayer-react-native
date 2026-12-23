import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ View: 'View' }));

import type { BridgeTransport } from '../src/bridge/client';
import type { Envelope } from '../src/bridge/envelope';
import { pickerBridgeProfile } from '../src/bridge/profile';
import {
  seatLayerJoinLineCommand,
  seatLayerPickerNoticeEvent,
  seatLayerWaitingLineCapability,
  seatLayerWaitingLineEvent,
} from '../src/bridge/protocol';
import { seatLayerCheckoutCtaState } from '../src/picker/checkoutCta';
import { SeatLayerPickerController } from '../src/picker/controller';
import { decodeSeatLayerPickerSnapshot } from '../src/picker/decode';
import { seatLayerPickerSnapshotSchema } from '../src/picker/models';
import {
  decodeSeatLayerPickerNotice,
  decodeSeatLayerWaitingLine,
  seatLayerWaitingLineSpeaks,
  SeatLayerWaitingLineStore,
} from '../src/picker/waitingLine';
import { seatLayerWaitingLineMeasure } from '../src/picker/waitingLineFill';

const button = (words: string, more: Record<string, unknown> = {}) => ({ words, fill: null, joins: false, ...more });
const note = { heading: 'Tickets go on sale today at 5:15 PM', sentence: 'Keep this page open. It opens by itself.' };
const opening = (clock: string) => ({ button: button(`Opens in ${clock}`), note, turn: null });

class Transport implements BridgeTransport {
  readonly frames: Envelope[] = [];
  send(frame: Envelope): void {
    this.frames.push(frame);
  }
  sent(type: string): Envelope[] {
    return this.frames.filter((frame) => frame.type === type);
  }
}

const config = { enable3D: false, enableSeatView: false };
const profile = pickerBridgeProfile({ config });

const snapshot = (revision: number, more: Record<string, unknown> = {}) => ({
  schema: seatLayerPickerSnapshotSchema,
  sessionId: 'session',
  revision,
  event: { key: 'ev', currency: 'EUR' },
  branding: {},
  catalog: {},
  map: {},
  selection: { seats: [] },
  cart: { items: [] },
  hold: {},
  access: {},
  ...more,
});

async function readyPicker(named = true, first: Record<string, unknown> = {}) {
  const transport = new Transport();
  const picker = new SeatLayerPickerController();
  const started = picker.beginHandshake(transport, { event: 'ev' }, { config });
  picker.mapController.ingestRaw({
    sl: 1, k: 'hello', t: 'hello',
    p: {
      protocol: { min: 2, max: 2 },
      capabilities: [...profile.requiredCapabilities, ...(named ? [seatLayerWaitingLineCapability] : [])],
      commands: [...profile.requiredCommands, ...(named ? [seatLayerJoinLineCommand] : [])],
      events: ['sys.ready', 'picker.snapshot', ...(named ? [seatLayerWaitingLineEvent, seatLayerPickerNoticeEvent] : [])],
    },
  });
  let sequence = 1;
  picker.mapController.ingestRaw({ sl: 1, k: 'evt', t: 'sys.ready', n: 1, p: { protocol: 2, snapshot: snapshot(1, first) } });
  await started;
  const event = (type: string, payload: unknown) => {
    sequence += 1;
    picker.mapController.ingestRaw({ sl: 1, k: 'evt', t: type, n: sequence, p: payload });
  };
  return { event, picker, transport };
}

const settle = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

describe('decoding the waiting line', () => {
  it('reads the button, the note and the turn as the page words them', () => {
    expect(decodeSeatLayerWaitingLine({ button: button('320 ahead of you', { fill: 59 }), note, turn: { words: 'Your turn', endsAt: 1798039347811 } }))
      .toEqual({ button: { words: '320 ahead of you', fill: 59, joins: false }, note, turn: { words: 'Your turn', endsAt: 1798039347811 } });
    expect(decodeSeatLayerWaitingLine({ button: button('Join the line', { joins: true }) }))
      .toEqual({ button: { words: 'Join the line', fill: null, joins: true }, note: null, turn: null });
  });

  it('ignores what it does not know, and is never broken by it', () => {
    for (const value of [undefined, null, 'line', 7, []]) expect(decodeSeatLayerWaitingLine(value)).toBeNull();
    expect(decodeSeatLayerWaitingLine({ button: { words: 5 }, note: 'soon', turn: { words: 'Your turn', endsAt: 'later' } }))
      .toEqual({ button: null, note: null, turn: null });
    expect(decodeSeatLayerWaitingLine({ button: { words: 'Wait', fill: '59', joins: 'yes', later: 1 } })?.button)
      .toEqual({ words: 'Wait', fill: null, joins: false });
    expect(decodeSeatLayerWaitingLine({ button: button('Wait', { fill: 140 }) })?.button?.fill).toBe(100);
    expect(decodeSeatLayerWaitingLine({ button: button('Wait', { fill: -3 }) })?.button?.fill).toBe(0);
  });

  it('stands in the snapshot only where the page sends it', () => {
    expect(decodeSeatLayerPickerSnapshot(snapshot(1, { line: opening('12:05') }))?.line?.button?.words).toBe('Opens in 12:05');
    expect(decodeSeatLayerPickerSnapshot(snapshot(1, { line: null }))?.line ?? null).toBeNull();
    expect(decodeSeatLayerPickerSnapshot(snapshot(1))).not.toHaveProperty('line');
  });

  it('reads a message, with an unknown tone as a neutral one', () => {
    expect(decodeSeatLayerPickerNotice({ message: 'It’s your turn', tone: 'success' })).toEqual({ message: 'It’s your turn', tone: 'success' });
    expect(decodeSeatLayerPickerNotice({ message: 'Hello', tone: 'loud' })).toEqual({ message: 'Hello', tone: 'neutral' });
    for (const value of [undefined, {}, { message: ' ' }, { message: 4 }]) expect(decodeSeatLayerPickerNotice(value)).toBeUndefined();
  });

  it('speaks with words on the button or in the note, not with a turn', () => {
    expect(seatLayerWaitingLineSpeaks(decodeSeatLayerWaitingLine(opening('1:00')))).toBe(true);
    expect(seatLayerWaitingLineSpeaks(decodeSeatLayerWaitingLine({ turn: { words: 'Your turn', endsAt: 5 } }))).toBe(false);
    expect(seatLayerWaitingLineSpeaks(null)).toBe(false);
  });

  it('keeps the parts that did not change, and stays silent when none did', () => {
    const store = new SeatLayerWaitingLineStore();
    let calls = 0;
    store.subscribe(() => { calls += 1; });
    store.accept(decodeSeatLayerWaitingLine(opening('0:02')));
    const first = store.line;
    store.accept(decodeSeatLayerWaitingLine(opening('0:02')));
    expect(store.line).toBe(first);
    expect(calls).toBe(1);
    store.accept(decodeSeatLayerWaitingLine(opening('0:01')));
    expect(store.line?.note).toBe(first?.note);
    expect(store.line?.button?.words).toBe('Opens in 0:01');
    expect(calls).toBe(2);
  });

  it('measures a countdown with figures of one width', () => {
    expect(seatLayerWaitingLineMeasure('Opens in 1:59:52')).toBe('Opens in 0:00:00');
    expect(seatLayerWaitingLineMeasure('Opens in 1:11:11')).toBe(seatLayerWaitingLineMeasure('Opens in 1:59:52'));
  });
});

describe('the waiting line through the bridge', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is the last of a snapshot and a line event', async () => {
    const { event, picker } = await readyPicker(true, { line: opening('0:03') });
    expect(picker.getLine()?.button?.words).toBe('Opens in 0:03');
    let snapshots = 0;
    let lines = 0;
    picker.subscribe(() => { snapshots += 1; });
    picker.subscribeLine(() => { lines += 1; });
    event(seatLayerWaitingLineEvent, { line: opening('0:02') });
    event(seatLayerWaitingLineEvent, { line: opening('0:01') });
    expect(picker.getLine()?.button?.words).toBe('Opens in 0:01');
    // A countdown is not a new state of the picker.
    expect([snapshots, lines]).toEqual([0, 2]);
    event('picker.snapshot', { snapshot: snapshot(2, { line: { button: button('320 ahead of you', { fill: 0 }), note: null, turn: null } }) });
    expect(picker.getLine()?.button?.words).toBe('320 ahead of you');
    event(seatLayerWaitingLineEvent, { line: null });
    expect(picker.getLine()).toBeNull();
    event(seatLayerWaitingLineEvent, 'nonsense');
    expect(picker.getLine()).toBeNull();
    picker.dispose();
  });

  it('is absent on a page that does not name it', async () => {
    const { event, picker, transport } = await readyPicker(false, { line: opening('0:03') });
    const notices: unknown[] = [];
    picker.subscribeNotice((notice) => notices.push(notice));
    event(seatLayerWaitingLineEvent, { line: opening('0:02') });
    event(seatLayerPickerNoticeEvent, { message: 'It’s your turn', tone: 'success' });
    expect(picker.getLine()).toBeNull();
    expect(notices).toEqual([]);
    expect(picker.supportsJoinLine).toBe(false);
    await expect(picker.joinLine()).resolves.toBe(false);
    expect(transport.sent(seatLayerJoinLineCommand)).toHaveLength(0);
    picker.dispose();
  });

  it('joins once for any number of presses, and never by itself again', async () => {
    const { event, picker, transport } = await readyPicker(true, { line: { button: button('Join the line', { joins: true }) } });
    expect(picker.supportsJoinLine).toBe(true);
    const first = picker.joinLine();
    const second = picker.joinLine();
    expect(second).toBe(first);
    expect(picker.getLineJoining()).toBe(true);
    await settle();
    const [sent] = transport.sent(seatLayerJoinLineCommand);
    expect(transport.sent(seatLayerJoinLineCommand)).toHaveLength(1);
    event('picker.snapshot', { snapshot: snapshot(2) });
    picker.mapController.ingestRaw({ sl: 1, k: 'res', t: seatLayerJoinLineCommand, id: sent!.id!, p: { joined: true, revision: 2 } });
    await expect(first).resolves.toBe(true);
    await settle();
    expect(picker.getLineJoining()).toBe(false);
    expect(transport.sent(seatLayerJoinLineCommand)).toHaveLength(1);
    picker.dispose();
  });

  it('does not send a refused join a second time', async () => {
    const { picker, transport } = await readyPicker(true);
    const flight = picker.joinLine();
    const refused = flight.then(() => undefined, (error: unknown) => error);
    await settle();
    picker.mapController.ingestRaw({
      sl: 1, k: 'err', t: seatLayerJoinLineCommand, id: transport.sent(seatLayerJoinLineCommand)[0]!.id!,
      p: { code: 'network_error', message: 'busy', details: { buyerMessage: 'Try again in a moment.' } },
    });
    expect(await refused).toMatchObject({ details: { buyerMessage: 'Try again in a moment.' } });
    await settle();
    expect(picker.getLineJoining()).toBe(false);
    expect(transport.sent(seatLayerJoinLineCommand)).toHaveLength(1);
    picker.dispose();
  });

  it('hands each message of the page on once', async () => {
    const { event, picker } = await readyPicker(true);
    const notices: unknown[] = [];
    const stop = picker.subscribeNotice((notice) => notices.push(notice));
    event(seatLayerPickerNoticeEvent, { message: 'It’s your turn', tone: 'success' });
    event(seatLayerPickerNoticeEvent, { tone: 'success' });
    stop();
    event(seatLayerPickerNoticeEvent, { message: 'Later', tone: 'neutral' });
    expect(notices).toEqual([{ message: 'It’s your turn', tone: 'success' }]);
    picker.dispose();
  });
});

describe('the button of the waiting line', () => {
  const strings = { translate: (key: string) => key } as never;
  const state = (more: Record<string, unknown>) => seatLayerCheckoutCtaState({
    canCheckout: true, canJoinLine: true, label: 'holdAndCheckout', pendingCount: 0, strings, ticketCount: 1,
    snapshot: decodeSeatLayerPickerSnapshot(snapshot(1, more.snapshot as Record<string, unknown>)),
    line: decodeSeatLayerWaitingLine(more.line),
    ...(more.inputs as Record<string, unknown>),
  } as never);

  it('says the page’s words and cannot be pressed while the buyer waits', () => {
    const waiting = state({ line: { button: button('320 ahead of you', { fill: 59 }) } });
    expect(waiting).toMatchObject({ enabled: false, label: '320 ahead of you', line: { joins: false, fill: 59 } });
    // The words come before those of a closed sale.
    expect(state({ line: opening('12:05'), snapshot: { event: { key: 'ev', currency: 'EUR', salesClosed: true } } }).label).toBe('Opens in 12:05');
  });

  it('can be pressed where a press joins, and not while the last press waits', () => {
    const line = { button: button('Join the line', { joins: true }) };
    expect(state({ line })).toMatchObject({ enabled: true, label: 'Join the line', line: { joins: true } });
    expect(state({ line, inputs: { canJoinLine: false } }).enabled).toBe(false);
  });

  it('gives way to a live hold and to the buyer’s turn', () => {
    const line = { button: button('320 ahead of you') };
    const held = state({ line, snapshot: { hold: { active: true, owner: 'picker', expiresAt: 5 } } });
    expect(held.line).toBeUndefined();
    expect(held.label).toBe('continueToCheckout');
    expect(state({ line: { button: null, note: null, turn: { words: 'Your turn', endsAt: 5 } } })).toMatchObject({ enabled: true, label: 'holdAndCheckout' });
  });

  it('keeps today’s words on an event without a line', () => {
    expect(state({ snapshot: { event: { key: 'ev', currency: 'EUR', salesClosed: true } } })).toMatchObject({ enabled: false, label: 'salesClosedCta' });
    expect(state({}).label).toBe('holdAndCheckout');
  });
});
