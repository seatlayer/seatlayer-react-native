import { describe, expect, it } from 'vitest';

import type { BridgeTransport } from '../src/bridge/client';
import type { Envelope } from '../src/bridge/envelope';
import { pickerBridgeProfile } from '../src/bridge/profile';
import { seatLayerSeatStillCapability, seatLayerSeatStillCommand } from '../src/bridge/protocol';
import { SeatLayerPickerController } from '../src/picker/controller';
import { seatLayerPickerSnapshotSchema } from '../src/picker/models';

const config = { enable3D: false, enableSeatView: false };
const profile = pickerBridgeProfile({ config });
const picture = 'data:image/jpeg;base64,dmlldw==';

async function ready(capabilities: readonly string[] = [seatLayerSeatStillCapability], commands: readonly string[] = [seatLayerSeatStillCommand]) {
  const frames: Envelope[] = [];
  const transport: BridgeTransport = { send: (frame) => { frames.push(frame); } };
  const picker = new SeatLayerPickerController();
  const started = picker.beginHandshake(transport, { event: 'ev' }, { config });
  picker.mapController.ingestRaw({ sl: 1, k: 'hello', t: 'hello', p: {
    protocol: { min: 2, max: 2 }, events: ['sys.ready', 'picker.snapshot'],
    capabilities: [...profile.requiredCapabilities, ...capabilities], commands: [...profile.requiredCommands, ...commands],
  } });
  picker.mapController.ingestRaw({ sl: 1, k: 'evt', t: 'sys.ready', n: 1, p: { protocol: 2, snapshot: {
    schema: seatLayerPickerSnapshotSchema, sessionId: 'session', revision: 1, event: { key: 'ev', currency: 'USD' }, branding: {},
    catalog: {}, map: {}, selection: { seats: [] }, cart: { items: [] }, hold: {}, access: {},
  } } });
  await started;
  const sent = (type: string) => frames.filter((frame) => frame.type === type);
  const last = (type: string) => { const all = sent(type); return all[all.length - 1]; };
  const answer = (type: string, result: object) => {
    picker.mapController.ingestRaw({ sl: 1, id: last(type)?.id, t: 'res', ...result });
  };
  return { answer, frames, last, picker, sent };
}
const flush = async () => { for (let index = 0; index < 8; index += 1) await Promise.resolve(); };

describe('controller.seatStill', () => {
  it('answers the picture of the page, asked for by its seat alone or with a width', async () => {
    const { answer, last, picker, sent } = await ready();
    expect(picker.supportsSeatStill).toBe(true);
    const still = picker.seatStill('s1');
    await flush();
    expect(sent(seatLayerSeatStillCommand).map((frame) => frame.payload)).toEqual([{ seatId: 's1' }]);
    answer(seatLayerSeatStillCommand, { k: 'res', p: { image: picture } });
    await expect(still).resolves.toBe(picture);
    const wide = picker.seatStill('s1', 960);
    await flush();
    expect(last(seatLayerSeatStillCommand)?.payload).toEqual({ seatId: 's1', width: 960 });
    answer(seatLayerSeatStillCommand, { k: 'res', p: { image: picture } });
    await expect(wide).resolves.toBe(picture);
    picker.dispose();
  });

  it('holds up no other command, and waits for none', async () => {
    const { answer, picker, sent } = await ready();
    const zoomed = picker.zoomIn();
    const still = picker.seatStill('s1');
    await flush();
    expect(sent('picker.zoomIn')).toHaveLength(1);
    expect(sent(seatLayerSeatStillCommand)).toHaveLength(1);
    answer('picker.zoomIn', { k: 'res', p: {} });
    await zoomed;
    const again = picker.zoomOut();
    await flush();
    expect(sent('picker.zoomOut')).toHaveLength(1);
    answer('picker.zoomOut', { k: 'res', p: {} });
    await again;
    answer(seatLayerSeatStillCommand, { k: 'res', p: { image: picture } });
    await expect(still).resolves.toBe(picture);
    picker.dispose();
  });

  it.each([
    ['there is none', { k: 'res', p: { image: null } }],
    ['the answer is no picture', { k: 'res', p: { image: 'https://example.com/a.jpg' } }],
    ['the answer is empty', { k: 'res', p: {} }],
    ['the page refuses', { k: 'err', p: { code: 'bad_payload', message: 'no' } }],
  ])('answers null where %s', async (_what, result) => {
    const { answer, picker } = await ready();
    const still = picker.seatStill('s1');
    await flush();
    answer(seatLayerSeatStillCommand, result);
    await expect(still).resolves.toBeNull();
    picker.dispose();
  });

  it('answers null when the picker goes away meanwhile, and after it', async () => {
    const { picker } = await ready();
    const still = picker.seatStill('s1');
    await flush();
    picker.dispose();
    await expect(still).resolves.toBeNull();
    await expect(picker.seatStill('s1')).resolves.toBeNull();
  });

  it.each([
    ['capability', [], [seatLayerSeatStillCommand]],
    ['command', [seatLayerSeatStillCapability], []],
  ])('asks nothing of a page without the %s', async (_what, capabilities, commands) => {
    const { frames, picker } = await ready(capabilities, commands);
    const before = frames.length;
    expect(picker.supportsSeatStill).toBe(false);
    await expect(picker.seatStill('s1')).resolves.toBeNull();
    expect(frames).toHaveLength(before);
    picker.dispose();
  });
});
