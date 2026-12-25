import { expect, test } from '@playwright/test';

import { seatLayerPickerLocaleSources } from '../../src/picker/strings.g';
import { type Cell, upright } from './matrix';
import { openCell, stopClock } from './open';

/**
 * The seat card in every language the picker speaks, on the narrowest phones,
 * at the usual and the largest text: every word on its buttons prints whole,
 * the way to look comes before the answer, the answer is the last thing on the
 * card, and nothing that is pressed is smaller than a finger.
 */
const rightToLeft = new Set(['ar', 'fa', 'he']);
const phones = upright.filter((screen) => screen.name === '320' || screen.name === '390');

for (const scenario of ['confirmation', 'seats-together'] as const) {
  for (const [screen, text] of phones.flatMap((phone) => ([1, 2] as const).map((scale) => [phone, scale] as const))) {
    test(`answers ${scenario} ${screen.name} text${text}`, async ({ page }) => {
      test.setTimeout(240_000);
      await stopClock(page);
      const cut: string[] = [];
      const stacked: string[] = [];
      for (const locale of Object.keys(seatLayerPickerLocaleSources)) {
        const rtl = rightToLeft.has(locale);
        const cell: Cell = { screen, scenario, text, mode: 'light', rtl, locale };
        await openCell(page, cell);
        const read = await page.evaluate(readAnswers, { rtl, together: scenario === 'seats-together' });
        cut.push(...read.cut.map((finding) => `${locale}: ${finding}`));
        if (read.stacked) stacked.push(locale);
      }
      console.log(`answers ${scenario} ${screen.name} text${text} stacked: ${stacked.length} — ${stacked.join(', ')}`);
      expect(cut).toEqual([]);
    });
  }
}

/** Runs in the page. */
function readAnswers({ rtl, together }: { rtl: boolean; together: boolean }): { cut: string[]; stacked: boolean } {
  const cut: string[] = [];
  const part = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`);
  const box = (id: string) => part(id)?.getBoundingClientRect();
  const primary = box('seatLayerConfirmPrimary');
  const cancel = box('seatLayerConfirmCancel');
  const look = box('seatLayerConfirm3dSquare');
  if (!primary || !cancel || !look) return { cut: ['no seat card, or not all of its buttons'], stacked: false };
  const pressed: [string, DOMRect | undefined][] = [
    ['Cancel', cancel], ['the way to look', look], ['the answer', primary],
    ...(together ? [['fewer', box('seatLayerConfirmFewer')], ['more', box('seatLayerConfirmMore')]] as [string, DOMRect | undefined][] : []),
  ];
  for (const [name, at] of pressed) {
    if (!at) cut.push(`${name} is not there`);
    else if (at.width < 43.5 || at.height < 43.5) cut.push(`${name} ${at.width} by ${at.height}`);
    else if (at.left < 0 || at.right > window.innerWidth || at.bottom > window.innerHeight) cut.push(`${name} is not on the screen`);
  }
  for (const id of ['seatLayerConfirm3dSquare', 'seatLayerConfirmPrimary']) {
    const words = part(id)!.querySelector<HTMLElement>('[dir=auto]')!;
    // The words may take a second line; none may end in an ellipsis or stand out of its button.
    const range = document.createRange();
    range.selectNodeContents(words);
    const [needed, given] = [range.getBoundingClientRect(), box(id)!];
    if (getComputedStyle(words).textOverflow === 'ellipsis' || needed.left < given.left - 1 || needed.right > given.right + 1 ||
      needed.top < given.top - 1 || needed.bottom > given.bottom + 1) {
      cut.push(`"${words.textContent}" ${needed.width} by ${needed.height} in ${given.width} by ${given.height}`);
    }
  }
  // In a card with a view on it the way to look stands there, over the answer.
  const stacked = look.bottom <= primary.top + 1;
  if (!stacked && (rtl ? look.left < primary.right - 1 : look.right > primary.left + 1)) cut.push('the answer before the way to look');
  return { cut, stacked };
}
