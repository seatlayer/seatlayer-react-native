import type { BridgeTransport } from '../../src/bridge/client';
import type { Envelope } from '../../src/bridge/envelope';
import { pickerBridgeProfile } from '../../src/bridge/profile';
import { seatLayerRequestSuiteCommand, seatLayerSuiteAskEvent, seatLayerSuiteRequestCapability } from '../../src/bridge/protocol';
import { SeatLayerPickerController } from '../../src/picker/controller';
import { seatLayerPickerSnapshotSchema } from '../../src/picker/models';

export const suiteSent = 'Your request is sent. The organizer answers by email.';

/** `evt suite.ask`, as a page sends it for a suite that shows no price. */
export function suiteAsk(more: Record<string, unknown> = {}, form: Record<string, unknown> = {}): { suite: Record<string, unknown> } {
  const name = (more.name as string | undefined) ?? 'Suite 4';
  return {
    suite: {
      id: 'sec4', name, guests: 12, guestsText: '12 guests', kindText: 'Whole suite',
      placeText: 'Rows A–B, seats 1–6', includedText: 'Private bar and parking',
      priceText: 'Price on request', askText: 'Ask for this suite', categoryKey: 'standard',
      seatId: 's4-2', seatIds: ['s4-1', 's4-2'],
      form: {
        title: `Ask for ${name}`, about: '12 guests · Suite level', name: 'Name', email: 'Email',
        phone: 'Phone (optional)', message: 'Message (optional)', back: 'Back', send: 'Send request',
        sent: suiteSent, done: 'Done', limits: { name: 12, email: 254, phone: 40 }, ...form,
      },
      ...more,
    },
  };
}

export const seat = (id: string) => ({ id, label: id.toUpperCase(), objectId: 'row', objectType: 'seat', categoryKey: 'standard', price: 70, currency: 'EUR' });

export const suiteAskSnapshot = (revision: number, more: Record<string, unknown> = {}) => ({
  schema: seatLayerPickerSnapshotSchema, sessionId: 'session', revision, event: { key: 'ev', currency: 'EUR' },
  branding: {}, catalog: { categories: [{ key: 'standard', label: 'Standard', color: '#336699', available: 40 }] }, map: {},
  selection: { seats: [] }, cart: { items: [] }, hold: {}, access: {}, ...more,
});

const config = { enable3D: true, enableSeatView: true };
const profile = pickerBridgeProfile({ config });

type Command = Readonly<{ type: string; payload: any }>;

/** A real controller on a page that names `suite-ask-v1`. */
export async function suitePage(options: Readonly<{
  named?: boolean;
  readOnly?: boolean;
  /** What the page says to a request; a rejection is a line that was lost. */
  answer?: (typed: Record<string, unknown>) => unknown;
}> = {}) {
  const { named = true, readOnly = false } = options;
  const commands: Command[] = [];
  let revision = 1;
  let sequence = 0;
  let selected: readonly string[] = [];
  let map: Record<string, unknown> = {};
  const now = () => suiteAskSnapshot(++revision, { features: { venue3d: true, seatView: true }, map, selection: { seats: selected.map(seat) } });
  const controller = new SeatLayerPickerController();
  const raw = (kind: string, type: string, payload: unknown, more: Record<string, unknown> = {}) =>
    controller.mapController.ingestRaw({ sl: 1, k: kind, t: type, p: payload, ...more });
  const event = (type: string, payload: unknown) => { sequence += 1; raw('evt', type, payload, { n: sequence }); };
  const transport: BridgeTransport = {
    send(frame: Envelope) {
      if (frame.kind !== 'cmd') return;
      commands.push({ type: frame.type, payload: frame.payload });
      void Promise.resolve()
        .then(() => frame.type === seatLayerRequestSuiteCommand
          ? (options.answer ?? (() => ({ sent: true })))(frame.payload as Record<string, unknown>)
          : { snapshot: now() })
        .then(
          (payload) => raw('res', frame.type, payload, { id: frame.id }),
          (error: Error) => raw('err', frame.type, { code: 'sl_timeout', message: error.message }, { id: frame.id }),
        );
    },
  };
  const hello = async () => {
    const started = controller.beginHandshake(transport, { event: 'ev' }, { config: { ...config, ...(readOnly ? { readOnly: true } : {}) } });
    sequence = 0;
    raw('hello', 'hello', {
      protocol: { min: 2, max: 2 },
      capabilities: [...profile.requiredCapabilities, 'native-chrome-contract-v1', 'native-seat-view-chrome-v1', 'venue-3d-v1', 'seat-view-v1', ...(named ? [seatLayerSuiteRequestCapability] : [])],
      commands: [...profile.requiredCommands, 'picker.frameSeat', 'picker.setInteractionEnabled', ...(named ? [seatLayerRequestSuiteCommand] : [])],
      events: ['sys.ready', 'picker.snapshot', 'seatView.changed', 'seat.retap', ...(named ? [seatLayerSuiteAskEvent] : [])],
    });
    selected = [];
    map = {};
    event('sys.ready', { protocol: 2, snapshot: now() });
    await started;
  };
  await hello();
  commands.length = 0;
  return {
    commands, controller, event, hello,
    ask: (more?: Record<string, unknown>, form?: Record<string, unknown>) => event(seatLayerSuiteAskEvent, suiteAsk(more, form)),
    select: (...ids: string[]) => { selected = ids; event('picker.snapshot', now()); },
    /** The page has moved to another view, such as the venue in 3D. */
    show: (next: Record<string, unknown>) => { map = next; event('picker.snapshot', now()); },
    /** The seats the page was told to give back. */
    givenBack: () => commands.filter(({ type }) => type === 'picker.deselectObjects').flatMap(({ payload }) => payload.objects as string[]),
    requests: () => commands.filter(({ type }) => type === seatLayerRequestSuiteCommand).map(({ payload }) => payload),
  };
}

export const settle = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });
