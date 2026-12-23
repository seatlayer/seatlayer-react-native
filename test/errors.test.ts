import { describe, expect, it } from 'vitest';

import { decodeBridgeError } from '../src/errors';

describe('bridge errors', () => {
  it('decodes conflicts nested in the Web SDK error details', () => {
    expect(
      decodeBridgeError({
        code: 'hold_conflict',
        message: 'Some seats are no longer available.',
        details: {
          status: 409,
          conflicts: [{ label: 'A-1', status: 'held' }],
        },
      }),
    ).toMatchObject({
      code: 'hold_conflict',
      conflicts: [{ label: 'A-1', status: 'held' }],
    });
  });

  it('falls back to the bridge reason when no top-level code is present', () => {
    expect(
      decodeBridgeError({
        message: 'The hold expired.',
        details: { reason: 'hold_expired' },
      }),
    ).toMatchObject({
      code: 'hold_expired',
      message: 'The hold expired.',
    });
  });

  it('keeps the sentence the page wrote for the buyer, whatever else the error carries', () => {
    const decoded = (extra: Record<string, unknown>) => decodeBridgeError({
      code: 'line_waiting', message: '320 ahead of you', ...extra,
    }).buyerMessage;
    expect(decoded({ details: { buyerMessage: ' 320 ahead of you ' } })).toBe('320 ahead of you');
    expect(decoded({ details: { buyerMessage: 'One.' }, meta: { status: 409 } })).toBe('One.');
    for (const buyerMessage of ['  ', 7, null, {}, undefined]) {
      expect(decoded({ details: { buyerMessage } })).toBeUndefined();
    }
    expect(decoded({ details: 'broken' })).toBeUndefined();
  });
});
