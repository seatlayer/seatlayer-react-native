// Why sales are closed, in the same words wherever the picker says it.
//
// "Ticket sales for this event have ended" is a claim a buyer acts on: said of
// an event that has not opened yet, it sends them away for good.
import type { ReactTestInstance } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/wholePicker')).nativeDouble());
vi.mock('react-native-webview', async () => (await import('./fixtures/wholePicker')).webViewDouble(await import('react')));

import { createSeatLayerPickerStringResolver } from '../src/picker/locale';
import { seatLayerClosedForThisBuyer, seatLayerSalesClosedWords } from '../src/picker/salesClosed';
import { wholePicker, wholePickerTicket } from './fixtures/wholePicker';
import { host, open, shows, useWholePickerStage } from './fixtures/wholePickerStage';

const event = { key: 'ev', name: 'Event', currency: 'EUR', startsAtLabel: 'Sat 15 Aug · 15:00' };
const closed = (salesState?: string, more: Record<string, unknown> = {}) => ({
  event: { ...event, salesClosed: true, ...(salesState === undefined ? {} : { salesState }), ...more },
});
const held = { hold: { active: true, expiresAt: Date.UTC(2030, 0, 1), ownership: 'picker' } };

const texts = (): string[] => host((node) => ['Text', 'Animated.Text'].includes(String(node.type)))
  .map((node: ReactTestInstance) => node.children.filter((child) => typeof child === 'string').join(''));
const times = (words: string) => texts().filter((text) => text === words).length;

useWholePickerStage();

describe('why sales are closed', () => {
  it.each(['setup', 'testable'])('%s: not open yet, and never ended', async (word) => {
    await open('phone', { page: closed(word) });
    // The header, the statement and the cart's row.
    expect(times('Sales haven’t opened yet')).toBe(3);
    expect(times('Sat 15 Aug · 15:00')).toBe(2);
    expect(times('Tickets for this event aren’t on sale yet.')).toBe(1);
    expect(texts().join()).not.toContain('ended');
  });

  it.each(['paused', 'live'])('%s: online sales have closed', async (word) => {
    await open('phone', { page: closed(word) });
    expect(times('Online sales have closed')).toBe(2);
    expect(times('Sat 15 Aug · 15:00')).toBe(2);
    // The header has room for the short words only.
    expect(times('Sales are closed')).toBe(1);
    expect(texts().join()).not.toMatch(/box office|ended/);
  });

  it('says that the box office sells on', async () => {
    await open('phone', { page: closed('paused', { venueSelling: true }) });
    expect(times('You can still buy tickets at the venue box office.')).toBe(1);
  });

  it('ended: with the date it was on', async () => {
    await open('phone', { page: closed('ended') });
    expect(times('This event has ended')).toBe(3);
    expect(times('Sat 15 Aug · 15:00')).toBe(2);
    expect(times('Ticket sales for this event have ended.')).toBe(0);
  });

  it.each([undefined, 'some later word'])('%s: the words for closed sales', async (word) => {
    await open('phone', { page: closed(word) });
    expect(times('Sales are closed')).toBe(3);
    expect(times('Sat 15 Aug · 15:00')).toBe(2);
    expect(times('Ticket sales for this event have ended.')).toBe(1);
  });

  it('tells a buyer who holds seats that they can still pay, until the event has ended', () => {
    const strings = createSeatLayerPickerStringResolver({ locale: 'en' });
    const of = (salesState: string) => ({
      event: { ...event, mode: 'live', salesClosed: true, salesState, venueSelling: true },
      hold: { active: true },
    } as never);
    expect(seatLayerSalesClosedWords(of('paused'), strings, 2).sentence)
      .toBe('Your 2 seats are still held for you. Finish paying to keep them.');
    expect(seatLayerSalesClosedWords(of('paused'), strings, 1).sentence)
      .toBe('Your 1 seat is still held for you. Finish paying to keep it.');
    expect(seatLayerClosedForThisBuyer(of('paused'))).toBe(false);
    expect(seatLayerClosedForThisBuyer(of('ended'))).toBe(true);
  });

  it.each([
    ['paused', 'Online sales just closed. The seat map is now view-only.'],
    ['ended', 'This event has ended.'],
    [undefined, 'Sales are closed for this event.'],
  ])('%s: said once when it happens', async (word, words) => {
    await open('phone', { page: { event: { ...event, salesClosed: false } } });
    expect(times(words)).toBe(0);
    await shows(closed(word));
    expect(times(words)).toBe(1);
  });

  it('says nothing at the start about an event that is closed already', async () => {
    await open('phone', { page: closed('ended') });
    expect(times('This event has ended.')).toBe(0);
  });

  it.each(['phone', 'wide'] as const)('has no form for seats that can not be had: %s', async (layout) => {
    wholePicker.speaks = { capabilities: ['picker-actions-v1'], commands: ['picker.bestAvailable'] };
    await open(layout, { page: { event } });
    expect(times('Find seats together')).toBe(1);
    await shows(closed('paused'));
    expect(times('Find seats together')).toBe(0);
    expect(times('Your seats')).toBe(0);
    expect(times('Online sales have closed')).toBe(layout === 'phone' ? 2 : 1);
  });

  it('keeps the button for seats that are held', async () => {
    const button = () => host((node) => node.props.testID === 'seatlayer-book-button' || /Continue|Sales closed/.test(String(node.props.accessibilityLabel)));
    await open('phone', { page: { ...closed('paused'), ...held, selection: { items: [] }, cart: { lines: [wholePickerTicket('A-1')] } } });
    expect(button().map((node) => node.props.accessibilityLabel).join()).toContain('Continue');
  });
});
