import { expect, test } from '@playwright/test';

import { seatLayerPickerLocaleSources } from '../../src/picker/strings.g';
import { seatLayerPickerConfirmPrimaryMinimumScale } from '../../src/picker/confirmCardIdentity';
import { type Cell, upright } from './matrix';
import { openCell, stopClock } from './open';

/**
 * The seat card's answers in every language the picker speaks, on the
 * narrowest phones, at the usual and the largest text: `See it in 3D` prints
 * whole, and the primary answer fits at the smallest size it may shrink to. A
 * browser does not shrink text to fit, so that answer is checked at its full
 * width. Cancel is a cross in a square that is never narrower than a finger.
 */
const rightToLeft = new Set(['ar', 'fa', 'he']);
const phones = upright.filter((screen) => screen.name === '320' || screen.name === '390');

for (const [screen, text] of phones.flatMap((phone) => ([1, 2] as const).map((scale) => [phone, scale] as const))) {
  test(`answers ${screen.name} text${text}`, async ({ page }) => {
    test.setTimeout(240_000);
    await stopClock(page);
    const cut: string[] = [];
    const stacked: string[] = [];
    for (const locale of Object.keys(seatLayerPickerLocaleSources)) {
      const rtl = rightToLeft.has(locale);
      const cell: Cell = { screen, scenario: 'confirmation', text, mode: 'light', rtl, locale };
      await openCell(page, cell);
      const read = await page.evaluate(readAnswers, { rtl, shrink: seatLayerPickerConfirmPrimaryMinimumScale });
      cut.push(...read.cut.map((finding) => `${locale}: ${finding}`));
      if (read.stacked) stacked.push(locale);
    }
    console.log(`answers ${screen.name} text${text} stacked: ${stacked.length} — ${stacked.join(', ')}`);
    expect(cut).toEqual([]);
  });
}

/** Runs in the page. */
function readAnswers({ rtl, shrink }: { rtl: boolean; shrink: number }): { cut: string[]; stacked: boolean } {
  const cut: string[] = [];
  const answer = (id: string) => document.querySelector(`[data-testid=${id}]`);
  const words = (id: string) => answer(id)?.querySelector('[dir=auto]');
  const cancel = answer('seatLayerConfirmCancel');
  const look = words('seatLayerConfirm3dSquare');
  const primary = words('seatLayerConfirmPrimary');
  if (!cancel || !primary) return { cut: ['no seat card'], stacked: false };
  if (look) {
    // An ellipsis comes as soon as the words are a part of a point too wide.
    const range = document.createRange();
    range.selectNodeContents(look);
    const [needed, given] = [range.getBoundingClientRect().width, look.getBoundingClientRect().width];
    if (needed > given) cut.push(`See it in 3D ${needed} in ${given}`);
  }
  if (primary.scrollWidth * shrink > primary.clientWidth + 1) {
    cut.push(`the primary answer ${primary.scrollWidth} at ${shrink} in ${primary.clientWidth}`);
  }
  const cancelBox = cancel.getBoundingClientRect();
  if (cancelBox.width < 44 || cancelBox.height < 44) cut.push(`Cancel ${cancelBox.width} by ${cancelBox.height}`);
  const primaryBox = answer('seatLayerConfirmPrimary')!.getBoundingClientRect();
  const stacked = primaryBox.bottom <= cancelBox.top + 1;
  const square = answer('seatLayerConfirm3dSquare')?.getBoundingClientRect();
  // Cancel leads the row in the reading direction, stacked or not.
  if (square && (rtl ? square.right > cancelBox.left + 1 : square.left < cancelBox.right - 1)) {
    cut.push('the 3D button before Cancel');
  }
  return { cut, stacked };
}
