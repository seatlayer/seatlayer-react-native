import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', async () => (await import('./fixtures/seatCardDoubles')).seatCardNative());
vi.mock('../src/picker/SeatLayerPickerScope', async () => {
  const { seatCardDouble } = await import('./fixtures/seatCardDoubles');
  return { useSeatLayerPickerScope: () => seatCardDouble.scope };
});

import { seatLayerPickerGoLayout } from '../src/picker/confirmCardAnswers';
import { seatLayerPickerLocaleSources } from '../src/picker/strings.g';
import { seatLayerPickerTokens } from '../src/picker/tokens.g';
import { seatCardDouble } from './fixtures/seatCardDoubles';
import { mountSeatCard, photograph, photographed, seatCardPage, seatOf, styleOf, useSeatCardStage, type SeatCard } from './fixtures/seatCardStage';

const { size, type } = seatLayerPickerTokens;
const look = 'seatLayerConfirm3dSquare';
const primary = 'seatLayerConfirmPrimary';

useSeatCardStage();

describe('the row of the answer and the way to look', () => {
  const gap = size.confirmActionGap;

  it('splits what the words leave, half to each', () => {
    expect(seatLayerPickerGoLayout({ answer: 100, available: 300 + gap, look: 140 })).toEqual({ answer: 130, look: 170, stacked: false });
  });

  it('is two rows as soon as one of the words would not be whole', () => {
    expect(seatLayerPickerGoLayout({ answer: 160, available: 300 + gap, look: 140 })).toEqual({ answer: 160, look: 140, stacked: false });
    expect(seatLayerPickerGoLayout({ answer: 160, available: 299 + gap, look: 140 })).toEqual({ stacked: true });
  });
});

/** The card is laid out `width` wide, and each letter takes `letter` points. */
const layOut = async (card: SeatCard, width: number, letter: number) => {
  await card.measure((text) => text.length * letter);
  await card.lay('seatLayerConfirmCardAnswers', { width, height: 60 });
};
const order = (card: SeatCard) => card.one('seatLayerConfirmCardAnswers')
  .findAll((node) => (node.type as unknown) === 'Pressable').map((node) => node.props.testID);

describe('the answers of the card', () => {
  it('stand beside each other, the way to look first, and both words are whole', async () => {
    seatCardPage({ features: ['venue3d'] });
    const card = await mountSeatCard();
    await layOut(card, 390, 8);
    expect(card.style('seatLayerConfirmCardAnswers').flexDirection).toBe('row');
    expect(order(card)).toEqual([look, primary]);
    expect([card.words(look), card.words(primary)]).toEqual(['Look around', 'Add seat']);
    const width = (id: string) => card.style(id).width as number;
    expect(width(look) + width(primary) + size.confirmActionGap).toBe(390 - 2 * size.confirmBodyPadX);
    // Its mark, the room after it, its words, and the room at both ends.
    expect(width(look)).toBeGreaterThanOrEqual('Look around'.length * 8 + size.confirmLookIconSize + size.confirmLookGap + 32);
    expect(width(primary)).toBeGreaterThanOrEqual('Add seat'.length * 8 + 32);
  });

  it('stand over each other where they do not fit, the answer at the foot under the thumb', async () => {
    seatCardPage({ features: ['venue3d'] });
    const card = await mountSeatCard();
    await layOut(card, 260, 14);
    expect(card.style('seatLayerConfirmCardAnswers').flexDirection).toBe('column');
    expect(order(card)).toEqual([look, primary]);
    expect([card.words(look), card.words(primary)]).toEqual(['Look around', 'Add seat']);
  });

  it('keep their shape under the press, also where "Added" is the longer word', async () => {
    seatCardPage({ features: ['venue3d'], locale: 'de' });
    const card = await mountSeatCard();
    await card.measure((text) => text === 'Hinzugefügt' ? 200 : 60);
    await card.lay('seatLayerConfirmCardAnswers', { width: 330, height: 60 });
    expect(card.style('seatLayerConfirmCardAnswers').flexDirection).toBe('column');
  });

  it('cut no word in any language, and shrink none', async () => {
    for (const locale of Object.keys(seatLayerPickerLocaleSources)) {
      seatCardPage({ features: ['venue3d'], locale });
      const card = await mountSeatCard();
      await layOut(card, 320, 9);
      for (const id of [look, primary]) {
        const [word] = card.one(id).findAll((node) => (node.type as unknown) === 'Text');
        expect(word!.props.numberOfLines, locale).toBeUndefined();
        expect(word!.props.adjustsFontSizeToFit, locale).toBeUndefined();
        expect(word!.props.maxFontSizeMultiplier).toBe(type.scaleClamp.card);
      }
    }
  });

  it('are at least 48 high, and the one beside the picture has a whole target', async () => {
    seatCardPage({ features: ['venue3d'] });
    const card = await mountSeatCard();
    expect(card.style(primary).minHeight).toBeGreaterThanOrEqual(48);
    expect(card.style(look).minHeight).toBeGreaterThanOrEqual(48);
    seatCardPage({ features: ['venue3d', 'seatView'], photo: photograph, seat: seatOf('seat-a', photographed), thumbnails: true });
    const pictured = await mountSeatCard();
    const { bottom, top } = pictured.one(look).props.hitSlop;
    expect(pictured.style(look).minHeight + bottom + top).toBeGreaterThanOrEqual(48);
  });

  it('leave the whole row to the answer where the way to look stands on the picture', async () => {
    seatCardPage({ features: ['venue3d', 'seatView'], photo: photograph, seat: seatOf('seat-a', photographed), thumbnails: true });
    const card = await mountSeatCard();
    expect(order(card)).toEqual([primary]);
    const onPicture = card.one('seatLayerConfirmViewFrame').findAll((node) => (node.type as unknown) === 'Pressable').map((node) => node.props.testID);
    expect(onPicture).toEqual(['seatLayerConfirmView', look]);
  });

  it('select what is no seat, and never call it one', async () => {
    seatCardPage({ seat: seatOf('seat-a', { objectType: 'booth', rowLabel: undefined, seatNumber: undefined, displayLabel: 'Booth 12' }) });
    const card = await mountSeatCard();
    expect(card.words(primary)).toBe('Select');
    expect(card.words('seatLayerConfirmTitle')).toBe('Booth 12');
  });

  it('say that they cannot be given now while the picker is busy', async () => {
    const page = seatCardPage();
    const card = await mountSeatCard();
    const live = card.style(primary).backgroundColor;
    page.set({ isBusy: true });
    await card.draw();
    expect(card.style(primary).backgroundColor).not.toBe(live);
    expect(card.one(primary).props.accessibilityState).toEqual({ busy: true, disabled: true });
  });
});

describe('nothing on the card asks to be pressed', () => {
  it('no light crosses the answer, and nothing breathes', async () => {
    seatCardPage({ features: ['venue3d'] });
    const card = await mountSeatCard();
    await card.draw();
    // The card comes in, and then nothing moves until it is pressed.
    const { cardEnter } = seatLayerPickerTokens.motion.duration;
    expect(seatCardDouble.started).toEqual([{ delay: 0, duration: cardEnter, toValue: 1 }]);
    expect(seatCardDouble.loops).toBe(0);
    expect(card.has('seatLayerConfirmSweep')).toBe(false);
    expect(Object.keys(seatLayerPickerTokens.motion.durationOutsideBudget).filter((name) => name.startsWith('invite'))).toEqual([]);
  });
});

describe('the ink that fills the answer under a press', () => {
  /** Where the fill's left edge stands in a button 300 wide, as the press begins. */
  const start = async (rightToLeft: boolean) => {
    seatCardDouble.nativeSide.isRTL = rightToLeft;
    seatCardPage();
    const card = await mountSeatCard();
    await card.lay(primary, { width: 300, height: 52 });
    seatCardDouble.waits = true;
    await card.press(primary);
    await card.draw();
    const [fill] = card.style('seatLayerConfirmSweep').transform as { translateX: number }[];
    return fill!.translateX;
  };

  it('comes from where the line starts, and covers none of the word before', async () => {
    expect(await start(false)).toBe(-300);
    expect(await start(true)).toBe(300);
  });

  it('is clipped to the button, whatever its corners', async () => {
    seatCardPage();
    const card = await mountSeatCard({ slots: { confirmCardPrimaryButton: { borderRadius: 20 } } });
    expect(card.style(primary)).toMatchObject({ borderRadius: 20, overflow: 'hidden' });
  });
});

describe('the card in a right-to-left interface', () => {
  it('keeps every part on the side the line starts at, by names that swap', async () => {
    seatCardDouble.nativeSide.isRTL = true;
    seatCardPage({
      features: ['venue3d', 'seatView'], locale: 'ar', photo: photograph, thumbnails: true, together: true,
      seat: seatOf('seat-a', { ...photographed, aisle: true, sectionLabel: 'المدرجات', sightlineMetres: 24 }),
      snapshot: { together: { seatId: 'seat-a', seatIds: ['seat-a'], most: 3 } },
    });
    const card = await mountSeatCard();
    const physical = /^(left|right|(margin|padding|border)(Left|Right)\w*)$/;
    for (const node of card.tree.root.findAll((item) => typeof item.type === 'string')) {
      const sided = Object.entries(styleOf(node)).filter(([name, value]) => physical.test(name) && value !== 0);
      // Only what fills its box from edge to edge, and the room at the screen's own edges.
      if (node.props.testID === 'seatLayerConfirmCard' || node.props.testID === 'seatlayer-cart-ruler') continue;
      expect(sided, `${node.type} ${node.props.testID ?? ''}`).toEqual([]);
    }
    expect(card.style('seatLayerConfirmCancel').end).toBeDefined();
    expect(card.style('seatLayerConfirmSight').start).toBeDefined();
  });
});
