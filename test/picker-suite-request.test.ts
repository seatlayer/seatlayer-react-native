import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ View: 'View' }));

import { resolveSeatLayerPickerOptions, seatLayerPickerAsksForSuites, seatLayerPickerBridgeConfigFromOptions } from '../src/picker/options';
import { seatLayerSuitePressMs } from '../src/picker/controllerSuiteRequest';
import { seatLayerSuiteAskingConfig } from '../src/picker/suiteAsking';
import { decodeSeatLayerPickerSuiteRequest, decodeSeatLayerSuiteRequestAnswer } from '../src/picker/suiteRequest';
import { settle, suiteAsk, suitePage, suiteSent } from './fixtures/suiteRequest';

afterEach(() => { vi.useRealTimers(); });

describe('decoding a suite without a price', () => {
  it('reads every word of the card and the form', () => {
    expect(decodeSeatLayerPickerSuiteRequest(suiteAsk())).toEqual({
      ...suiteAsk().suite,
      form: { ...suiteAsk().suite.form as object, limits: { name: 12, email: 254, phone: 40, message: 1000 } },
    });
  });

  it('leaves out what the page did not say', () => {
    const asked = decodeSeatLayerPickerSuiteRequest(suiteAsk({
      guests: undefined, placeText: null, includedText: null, categoryKey: null, seatIds: null, later: 1,
    }, { limits: { name: 0, email: 'long' }, about: undefined }))!;
    expect(asked).toMatchObject({ guests: 0, placeText: null, includedText: null, categoryKey: null, seatIds: [] });
    expect(asked.form.about).toBe('');
    expect(asked.form.limits).toEqual({ name: 120, email: 254, phone: 40, message: 1000 });
    expect(asked).not.toHaveProperty('later');
  });

  it('is nothing without what a card and a form need', () => {
    for (const value of [undefined, null, 'suite', {}, { suite: [] }]) expect(decodeSeatLayerPickerSuiteRequest(value)).toBeUndefined();
    for (const key of ['id', 'name', 'seatId', 'form']) expect(decodeSeatLayerPickerSuiteRequest(suiteAsk({ [key]: ' ' }))).toBeUndefined();
    for (const key of ['title', 'send']) expect(decodeSeatLayerPickerSuiteRequest(suiteAsk({}, { [key]: null }))).toBeUndefined();
  });

  it('reads an answer, and one it does not know as not sent', () => {
    expect(decodeSeatLayerSuiteRequestAnswer({ sent: true })).toEqual({ sent: true, nameText: null, emailText: null, messageText: null });
    expect(decodeSeatLayerSuiteRequestAnswer({ sent: false, fields: { name: 'Add your name', email: ' ' }, messageText: 'Not now' }))
      .toEqual({ sent: false, nameText: 'Add your name', emailText: null, messageText: 'Not now' });
    for (const value of [undefined, 'yes', { sent: 'true' }]) expect(decodeSeatLayerSuiteRequestAnswer(value).sent).toBe(false);
  });
});

describe('who asks the page for such suites', () => {
  const asks = (options: object, readyMade: boolean) => seatLayerPickerAsksForSuites(resolveSeatLayerPickerOptions(options), readyMade);

  it('is the ready-made layout by itself, and a layout of the app’s own on request', () => {
    expect(asks({}, true)).toBe(true);
    expect(asks({}, false)).toBe(false);
    expect(asks({ suiteRequests: null }, true)).toBe(true);
    expect(asks({ suiteRequests: true }, false)).toBe(true);
    expect(asks({ suiteRequests: false }, true)).toBe(false);
    expect(asks({ chrome: { confirmCard: false } }, true)).toBe(false);
    expect(asks({ chrome: { confirmCard: false }, suiteRequests: true }, true)).toBe(true);
    // The question about a seat is another one.
    expect(asks({ confirmSelection: false }, true)).toBe(true);
    for (const suiteRequests of [null, true]) expect(asks({ readOnly: true, suiteRequests }, true)).toBe(false);
  });

  it('says so to the page only where it asks', () => {
    const sent = (options: object) => seatLayerPickerBridgeConfigFromOptions(resolveSeatLayerPickerOptions(options));
    expect(sent({ suiteRequests: true })).toMatchObject({ askForSuites: true });
    for (const options of [{}, { suiteRequests: false }, { readOnly: true, suiteRequests: true }]) expect(sent(options)).not.toHaveProperty('askForSuites');
    expect(seatLayerSuiteAskingConfig({ readOnly: false }, true)).toEqual({ askForSuites: true, readOnly: false });
    expect(seatLayerSuiteAskingConfig({ readOnly: false }, false)).toEqual({ readOnly: false });
  });
});

describe('the suite the controller asks about', () => {
  it('is the pressed one, in no selection, until it is dismissed', async () => {
    const page = await suitePage();
    const told = vi.fn();
    page.controller.subscribeSuiteRequest(told);
    expect(page.controller.getSuiteRequest()).toBeNull();
    page.ask();
    expect(page.controller.getSuiteRequest()).toMatchObject({ id: 'sec4', priceText: 'Price on request' });
    expect(page.controller.getSnapshot()?.selection).toEqual([]);
    page.ask();
    expect(told).toHaveBeenCalledTimes(1);
    await page.controller.dismissSuiteRequest();
    expect(page.controller.getSuiteRequest()).toBeNull();
    expect(page.givenBack()).toEqual(['s4-2']);
    await page.controller.dismissSuiteRequest();
    expect(page.givenBack()).toHaveLength(1);
    page.controller.dispose();
  });

  it('is none in a picker to look at only, and on a page that does not name it', async () => {
    for (const options of [{ readOnly: true }, { named: false }]) {
      const page = await suitePage(options);
      page.ask();
      expect(page.controller.getSuiteRequest()).toBeNull();
      page.controller.dispose();
    }
  });

  it('is left alone by an event that cannot be read', async () => {
    const page = await suitePage();
    page.ask();
    page.event('suite.ask', { suite: { id: 'sec5' } });
    expect(page.controller.getSuiteRequest()?.id).toBe('sec4');
    page.controller.dispose();
  });

  it('makes room for another place, and gives its seats back', async () => {
    const page = await suitePage();
    page.ask();
    page.select('a-1');
    await settle();
    expect(page.controller.getSuiteRequest()).toBeNull();
    expect(page.controller.getSnapshot()?.selection.map(({ id }) => id)).toEqual(['a-1']);
    expect(page.givenBack()).toEqual(['s4-2']);
    page.controller.dispose();
  });

  it('stays for a seat that was in the cart before', async () => {
    const page = await suitePage();
    page.select('a-1');
    page.ask();
    page.select('a-1');
    expect(page.controller.getSuiteRequest()?.id).toBe('sec4');
    page.select();
    expect(page.controller.getSuiteRequest()?.id).toBe('sec4');
    page.controller.dispose();
  });

  it('is replaced by another suite without a word to the page', async () => {
    const page = await suitePage();
    page.ask();
    page.ask({ id: 'sec5', name: 'Suite 5', seatId: 's5-1', seatIds: ['s5-1'] });
    await settle();
    expect(page.controller.getSuiteRequest()?.name).toBe('Suite 5');
    expect(page.commands).toEqual([]);
    page.controller.dispose();
  });

  it('goes with the page it was on', async () => {
    const page = await suitePage();
    page.ask();
    await page.hello();
    expect(page.controller.getSuiteRequest()).toBeNull();
    expect(page.givenBack()).toEqual([]);
    page.controller.dispose();
  });
});

describe('a press on the map beside the card', () => {
  it('takes the card at once, and the light once the page has said nothing more', async () => {
    const page = await suitePage();
    page.ask();
    vi.useFakeTimers();
    page.controller.leaveSuiteRequestByPress();
    expect(page.controller.getSuiteRequest()).toBeNull();
    expect(page.givenBack()).toEqual([]);
    vi.advanceTimersByTime(seatLayerSuitePressMs);
    await vi.advanceTimersByTimeAsync(1);
    expect(page.givenBack()).toEqual(['s4-2']);
    page.controller.dispose();
  });

  it('leaves the light to the page where the press was on a suite without a price', async () => {
    const page = await suitePage();
    page.ask();
    vi.useFakeTimers();
    page.controller.leaveSuiteRequestByPress();
    page.ask({ id: 'sec5', name: 'Suite 5', seatId: 's5-1', seatIds: ['s5-1'] });
    await vi.advanceTimersByTimeAsync(seatLayerSuitePressMs * 2);
    expect(page.controller.getSuiteRequest()?.id).toBe('sec5');
    expect(page.givenBack()).toEqual([]);
    page.controller.dispose();
  });

  it('gives the suite back at once where the press was on a seat', async () => {
    const page = await suitePage();
    page.ask();
    page.controller.leaveSuiteRequestByPress();
    page.select('a-1');
    await settle();
    expect(page.givenBack()).toEqual(['s4-2']);
    expect(page.controller.getSnapshot()?.selection).toHaveLength(1);
    page.controller.dispose();
  });
});

describe('sending the request', () => {
  it('sends what was typed and reads the answer', async () => {
    const page = await suitePage({ answer: ({ name }) => name === '' ? { sent: false, fields: { name: 'Add your name' } } : { sent: true } });
    await expect(page.controller.sendSuiteRequest({ name: 'Ada', email: 'ada@example.com' })).rejects.toMatchObject({ code: 'bad_payload' });
    page.ask();
    await expect(page.controller.sendSuiteRequest({ name: '', email: 'ada@example.com' })).resolves.toMatchObject({ sent: false, nameText: 'Add your name' });
    await expect(page.controller.sendSuiteRequest({ name: 'Ada', email: 'ada@example.com', phone: '+49 30', message: 'Hello' })).resolves.toMatchObject({ sent: true });
    expect(page.requests()[1]).toEqual({ suiteId: 'sec4', name: 'Ada', email: 'ada@example.com', phone: '+49 30', message: 'Hello' });
    // The card is the app's to take down.
    expect(page.controller.getSuiteRequest()?.form.sent).toBe(suiteSent);
    page.controller.dispose();
  });

  it('rejects when the page gives no answer', async () => {
    const page = await suitePage({ answer: () => { throw new Error('no answer'); } });
    page.ask();
    await expect(page.controller.sendSuiteRequest({ name: 'Ada', email: 'ada@example.com' })).rejects.toMatchObject({ code: 'sl_timeout' });
    page.controller.dispose();
  });
});
