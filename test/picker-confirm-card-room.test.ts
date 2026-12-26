import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());
vi.mock('../src/picker/SeatLayerPickerScope', async () => {
  const { seatCardDouble } = await import('./fixtures/seatCardDoubles');
  return { useSeatLayerPickerScope: () => seatCardDouble.scope };
});

import React from 'react';

import { SeatLayerConfirmCard } from '../src/picker/SeatLayerConfirmCard';
import {
  SeatLayerPickerCardPlaceContext, seatLayerPickerCardBand, seatLayerPickerCardRoom, seatLayerPickerCardViewHeight,
  seatLayerPickerToastLift, type SeatLayerPickerCardPlace,
} from '../src/picker/confirmCardRoom';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatCardDouble } from './fixtures/seatCardDoubles';
import {
  mountElement, photograph, photographed, seatCardOf, seatCardPage, seatOf, styleOf, useSeatCardStage, type Raw, type SeatCard,
} from './fixtures/seatCardStage';

const { size } = seatLayerPickerTokens;

useSeatCardStage();

describe('the room for a card', () => {
  it('is all of the picker but a strip at its top, and less for a card with a view on it', () => {
    expect(seatLayerPickerCardRoom({ area: 700, top: 60 })).toEqual({ most: 700, withView: 700 - 60 - 88, words: 700 - 72 });
    expect(seatLayerPickerCardRoom({ area: 700, rest: 14, top: 60 })).toEqual({ most: 686, withView: 686 - 60 - 88, words: 686 - 72 });
    expect(seatLayerPickerCardRoom({ area: 100, top: 60 })).toEqual({ most: 100, withView: 0, words: 28 });
    expect(seatLayerPickerCardRoom({ area: 0, top: 60 })).toBeUndefined();
  });

  it('gives the view what the words leave: lower where that is less, none under its least height', () => {
    const height = size.confirmPhotoHeight;
    const view = (room: number, viewRoom = 1_000) => seatLayerPickerCardViewHeight({ foot: 80, height, room, viewRoom, words: 120 });
    expect(view(200 + height)).toBe(height);
    expect(view(200 + height - 10)).toBe(height - 10);
    expect(view(200 + size.confirmViewMinHeight)).toBe(size.confirmViewMinHeight);
    expect(view(200 + size.confirmViewMinHeight - 1)).toBe(0);
    // The seat behind the card counts as much as the card's own room.
    expect(view(1_000, 200 + size.confirmViewMinHeight - 1)).toBe(0);
  });

  it('covers the map only as far as the card stands over the cart under it', () => {
    expect(seatLayerPickerCardBand({ card: 300, map: 600, under: 90 })).toBe(210);
    expect(seatLayerPickerCardBand({ card: 80, map: 600, under: 90 })).toBe(0);
    expect(seatLayerPickerCardBand({ card: 800, map: 600, under: 90 })).toBe(600);
    expect(seatLayerPickerCardBand({ card: 300, map: 0, under: 0 })).toBe(0);
  });
});

describe('a message over the map', () => {
  it('stands over the chrome, and over a card with the same daylight', () => {
    expect(seatLayerPickerToastLift({ band: 0, chrome: 56, map: 600 })).toBe(56 + 14);
    expect(seatLayerPickerToastLift({ band: 210, chrome: 56, map: 600 })).toBe(210 + size.confirmCardSeatGap + 14);
    // A card lower than the chrome does not bring it down.
    expect(seatLayerPickerToastLift({ band: 20, chrome: 56, map: 600 })).toBe(56 + 14);
  });

  it('stays where it is where a tall card leaves it no room under the map’s top', () => {
    const over = 210 + size.confirmCardSeatGap + 14;
    expect(seatLayerPickerToastLift({ band: 210, chrome: 56, map: over + 44 })).toBe(over);
    expect(seatLayerPickerToastLift({ band: 210, chrome: 56, map: over + 43 })).toBe(56 + 14);
  });

  it('stands a message over the level button, whose words it would cover', () => {
    expect(seatLayerPickerToastLift({ band: 0, button: 108, chrome: 56, map: 600 })).toBe(108 + size.mapAnchorGap);
    expect(seatLayerPickerToastLift({ band: 0, button: 0, chrome: 56, map: 600 })).toBe(56 + 14);
  });
});

describe('the card in the room it is given', () => {
  const pictured = (more: Raw = {}) => seatCardPage({
    features: ['seatView', 'venue3d'], photo: photograph, seat: seatOf('seat-a', { ...photographed, aisle: true }), thumbnails: true, ...more,
  });
  const mount = async (place: SeatLayerPickerCardPlace | undefined, props: Raw = {}) => {
    let now = place;
    const element = () => React.createElement(SeatLayerPickerCardPlaceContext.Provider, { value: now }, React.createElement(SeatLayerConfirmCard, props));
    const card = seatCardOf(await mountElement(element()), element);
    return { card, stands: async (next: SeatLayerPickerCardPlace) => { now = next; await card.draw(); } };
  };
  const docked = (area: number, top = 60) => ({ bottom: 34, docked: true, room: seatLayerPickerCardRoom({ area, top })! });
  /** The words are `words` tall, and the answer's row 80. */
  const measured = async (card: SeatCard, words: number) => {
    await card.lay('seatLayerConfirmCardAnswers', { height: 80 });
    await card.act(() => card.one('seatLayerConfirmCardBody').props.onContentSizeChange(390, words));
  };
  const view = (card: SeatCard) => card.has('seatLayerConfirmViewFrame') ? card.style('seatLayerConfirmViewFrame').height as number : 0;

  it('stands on the foot of a phone, as wide as the screen, with its answer clear of the home bar', async () => {
    pictured();
    const { card } = await mount(docked(760));
    expect(card.style('seatLayerConfirmCardSurface')).toMatchObject({
      borderTopEndRadius: seatLayerPickerTokens.radius.confirmSheet, borderTopStartRadius: seatLayerPickerTokens.radius.confirmSheet,
      maxWidth: size.confirmSheetMaxWidth,
    });
    expect(card.style('seatLayerConfirmCardSurface').borderRadius).toBeUndefined();
    expect(card.style('seatLayerConfirmCard').paddingLeft).toBeUndefined();
    expect(card.style('seatLayerConfirmCardAnswers').paddingBottom).toBe(34 + size.confirmActionPadTop);
    // The box inside has no border, so Android paints its ground up to the edge of the screen.
    const ground = styleOf(card.one('seatLayerConfirmCardSurface').children[0] as never);
    expect(ground.backgroundColor).toBe(card.style('seatLayerConfirmCardSurface').backgroundColor);
    expect(ground.backgroundColor).toBeDefined();
    expect(Object.keys(ground).filter((key) => /^border.*Width$/.test(key))).toEqual([]);
  });

  it('has its whole view on a tall phone', async () => {
    pictured();
    const { card } = await mount(docked(760));
    await measured(card, 120);
    expect(view(card)).toBe(size.confirmPhotoHeight);
    expect(card.style('seatLayerConfirmCard').maxHeight).toBe(760 - 72);
  });

  it('has a lower one on a small phone, and none where the seat would be covered', async () => {
    pictured();
    // Under the chrome and the strip for the seat: 460 - 60 - 88 = 312, and 200 of it are words.
    const { card } = await mount(docked(460));
    await measured(card, 120);
    expect(view(card)).toBe(112);
    pictured();
    const small = await mount(docked(455));
    await measured(small.card, 120);
    expect(view(small.card)).toBe(0);
    // Its button is among the answers now, and the way out beside the words.
    expect(small.card.one('seatLayerConfirmCardAnswers').findAll((node) => node.props.testID === 'seatLayerConfirm3dSquare').length).toBeGreaterThan(0);
    expect(small.card.texts()).toEqual(['Orchestra · Gold', 'Row D, seat 3', '$42', 'Aisle seat', 'Look around', 'Add seat']);
  });

  it('leaves the line all round a card on its own its place, so that its words fit without a scroll', async () => {
    pictured();
    const { card } = await mount(undefined, { maxHeight: 330 });
    await measured(card, 120);
    expect(card.style('seatLayerConfirmCardSurface').borderWidth).toBe(1);
    expect(view(card)).toBe(330 - 2 - 200);
  });

  it('does not take turns: without the view it stays so until there is more room', async () => {
    pictured();
    const { card, stands } = await mount(docked(455));
    await measured(card, 120);
    // The answers have a row more now, the words less.
    await measured(card, 90);
    await card.lay('seatLayerConfirmCardAnswers', { height: 60 });
    expect(view(card)).toBe(0);
    await stands(docked(760));
    expect(view(card)).toBe(size.confirmPhotoHeight);
  });

  it('may cover the scene in 3D, where there is no seat behind it to keep in sight', async () => {
    pictured({ map: { buyerView: 'venue3d' } });
    const { card } = await mount(docked(455));
    await measured(card, 120);
    expect(view(card)).toBe(size.confirmPhotoHeight);
  });

  it('scrolls its words where they are longer than the room, and keeps its answers and its way out', async () => {
    seatCardPage({ seat: seatOf('seat-a', { accessibility: ['wheelchair', 'companion', 'hearing', 'step-free'] }) });
    const { card } = await mount(docked(360));
    await measured(card, 500);
    expect(card.style('seatLayerConfirmCard').maxHeight).toBe(360 - 72);
    // Everything over the list may shrink with the card; the answers may not.
    for (const part of ['seatLayerConfirmCardSurface', 'seatLayerConfirmCardBodyBox', 'seatLayerConfirmCardBody']) {
      expect(card.style(part).flexShrink, part).toBe(1);
    }
    expect(card.style('seatLayerConfirmCardAnswers').flexShrink ?? 0).toBe(0);
    const body = card.one('seatLayerConfirmCardBody');
    expect(body.type).toBe('ScrollView');
    await card.act(() => body.props.onLayout({ nativeEvent: { layout: { height: 180 } } }));
    const fade = () => card.has('seatLayerConfirmCardBodyFade') ? card.style('seatLayerConfirmCardBodyFade').height : 0;
    expect(fade()).toBe(18);
    // At the end of the list nothing more follows.
    await card.act(() => body.props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 320 } } }));
    expect(fade()).toBe(0);
  });

  it('never has less than its first lines, one more and its answer, nor more than there is', async () => {
    seatCardPage();
    expect((await mount(docked(200))).card.style('seatLayerConfirmCard').maxHeight).toBe(4 * size.minimumHitTarget);
    expect((await mount(docked(120))).card.style('seatLayerConfirmCard').maxHeight).toBe(120);
    seatCardDouble.window = { width: 390, height: 844, fontScale: 2 };
    expect((await mount(docked(240))).card.style('seatLayerConfirmCard').maxHeight)
      .toBeCloseTo(Math.min(240, 4 * size.minimumHitTarget * seatLayerPickerTokens.type.scaleClamp.card));
  });

  it('takes what the app gives it, and 72 % of the window where nothing does', async () => {
    seatCardPage();
    expect((await mount(undefined, { maxHeight: 400 })).card.style('seatLayerConfirmCard').maxHeight).toBe(400);
    expect((await mount(undefined)).card.style('seatLayerConfirmCard').maxHeight).toBeCloseTo(844 * .72);
  });
});
