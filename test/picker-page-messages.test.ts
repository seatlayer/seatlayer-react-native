import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { createSeatLayerPickerStringResolver } from '../src/picker/locale';
import { seatLayerPickerLimitToast, useSeatLayerPickerPageMessages } from '../src/picker/pageMessages';
import type { SeatLayerToastRequest } from '../src/picker/toastQueue';

const strings = createSeatLayerPickerStringResolver({ locale: 'en' });

describe('the page’s own news in the toast', () => {
  it('names the ticket limit, in one word for one ticket', () => {
    expect(seatLayerPickerLimitToast(1, strings)).toEqual({ message: strings.translate('maxOneTicketForOrder'), tone: 'warning' });
    const ten = seatLayerPickerLimitToast(10, strings);
    expect(ten?.tone).toBe('warning');
    expect(ten?.message).toContain('10');
    expect(ten?.message).not.toContain('{');
    for (const value of [0, -1, Number.NaN, 2.5]) expect(seatLayerPickerLimitToast(value, strings)).toBeUndefined();
  });

  it('shows a limit and a message each once, and lets a good one be felt', () => {
    let limit!: (maxSelection: number) => void;
    let notice!: (value: { message: string; tone: string }) => void;
    const stops = [vi.fn(), vi.fn()];
    const shown: SeatLayerToastRequest[] = [];
    const emitHaptic = vi.fn();
    const scope = {
      strings, emitHaptic,
      controller: {
        mapController: { on: (name: string, listener: never) => { if (name === 'selectionLimit') limit = listener; return stops[0]; } },
        subscribeNotice: (listener: never) => { notice = listener; return stops[1]; },
      },
    } as never;
    const Probe = () => {
      useSeatLayerPickerPageMessages(scope, (request) => { shown.push(request); });
      return null;
    };
    let tree!: ReactTestRenderer;
    act(() => { tree = create(React.createElement(Probe)); });
    act(() => { tree.update(React.createElement(Probe)); });
    limit(4);
    notice({ message: 'We are busy. Trying again.', tone: 'neutral' });
    expect(emitHaptic).not.toHaveBeenCalled();
    notice({ message: 'It’s your turn', tone: 'success' });
    expect(shown.map(({ message, tone }) => [message, tone])).toEqual([
      [seatLayerPickerLimitToast(4, strings)!.message, 'warning'],
      ['We are busy. Trying again.', 'neutral'],
      ['It’s your turn', 'success'],
    ]);
    expect(emitHaptic).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
    expect(stops[0]).toHaveBeenCalledTimes(1);
    expect(stops[1]).toHaveBeenCalledTimes(1);
  });
});
