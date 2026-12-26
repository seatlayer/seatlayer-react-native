import { describe, expect, it } from 'vitest';

import type { Envelope } from '../src/bridge/envelope';
import { SeatLayerController } from '../src/controller';
import type { SeatLayerConfiguration } from '../src/types';

/** What the app answers a page that says it is opening. */
function answerTo(configuration: SeatLayerConfiguration): Envelope[] {
  const frames: Envelope[] = [];
  const controller = new SeatLayerController();
  controller.beginHandshake({ send: (envelope) => { frames.push(envelope); } }, configuration).catch(() => {});
  controller.ingestRaw({ sl: 1, k: 'evt', t: 'page.opening', p: {} });
  controller.dispose();
  return frames;
}

describe('a page whose scripts are still on their way', () => {
  it('learns which event to ask for', () => {
    expect(answerTo({ event: 'ev_1', publicKey: 'pk_live_1', apiBase: 'https://api.test' })).toEqual([
      // Without an id: nothing waits for an answer to it.
      { kind: 'cmd', type: 'page.prepare', payload: { event: 'ev_1', publicKey: 'pk_live_1', apiBase: 'https://api.test' } },
    ]);
  });

  it('waits for init without a public key, and with a buyer\'s own access', () => {
    expect(answerTo({ event: 'ev_1' })).toEqual([]);
    expect(answerTo({
      event: 'ev_1', publicKey: 'pk_live_1', buyerAccessTokenProvider: async () => ({ token: 'tok_test' }),
    })).toEqual([]);
  });
});
