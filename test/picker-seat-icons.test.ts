import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

function renderToJson(element: React.ReactElement): any {
  let tree!: TestRenderer.ReactTestRenderer;
  TestRenderer.act(() => { tree = TestRenderer.create(element); });
  return tree.toJSON();
}

vi.mock('react-native', () => ({ Image: 'Image' }));

import {
  SeatLayerPickerSeatIcon, seatLayerPickerHasSeatIcon, seatLayerPickerSeatGlyphs,
  seatLayerPickerSeatIconSource, seatLayerPickerSeatIconStrokeWidth,
  seatLayerPickerSeatIconSvg, seatLayerPickerSeatIconViewBox,
} from '../src/picker/seatIcons';
import { seatLayerPickerSeatIconMasks } from '../src/picker/seatIconMasks.g';

/**
 * §3.8.9 — the path data IS the contract. These assertions exist so a port
 * that "redraws a glyph close enough" fails here rather than in a screenshot
 * six weeks later; the numbers are the shared runtime set's, transcribed.
 */
describe('§3.8.9 the shared icon set', () => {
  it('carries the twenty drawings the picker can ask for, plus the sheet disc', () => {
    expect(Object.keys(seatLayerPickerSeatGlyphs).sort()).toEqual([
      'aisle', 'booth', 'cart', 'companion', 'contrast', 'designated-aisle',
      'entrance', 'hearing',
      'lift-armrest', 'low-vision', 'note', 'obstructedView', 'plus-size',
      'premium', 'resale', 'restrictedView', 'semi-ambulatory', 'sensory-friendly',
      'sign-language', 'step-free', 'wheelchair',
    ]);
  });

  it('is authored in a 20-unit box, stroke-only at 1.45', () => {
    expect(seatLayerPickerSeatIconViewBox).toBe(20);
    expect(seatLayerPickerSeatIconStrokeWidth).toBe(1.45);
    for (const [key, glyph] of Object.entries(seatLayerPickerSeatGlyphs)) {
      const shapes = (glyph.circles?.length ?? 0) + (glyph.paths?.length ?? 0) + (glyph.fills?.length ?? 0);
      expect(shapes, key).toBeGreaterThan(0);
      for (const circle of glyph.circles ?? []) {
        expect(circle.length, key).toBe(3);
        for (const value of circle) expect(Number.isFinite(value), key).toBe(true);
      }
      for (const data of [...(glyph.paths ?? []), ...(glyph.fills ?? [])]) {
        expect(data, key).toMatch(/^[Mm]/);
        // Arc flags are separated from their neighbours in the authored data;
        // the glued `010` form is a transcription error, not a glyph style.
        expect(data, key).not.toMatch(/[Aa][\d.\s,-]*?\s\d\d\d\s/);
      }
    }
  });

  it('keeps the two marks that used to collapse into one another apart', () => {
    // An eye struck through — the view is BLOCKED — versus an eye with a
    // caution mark. One shared drawing for both is how "restricted beat
    // obstructed" survived on five surfaces.
    expect(seatLayerPickerSeatGlyphs.obstructedView?.paths?.[1]).toBe('m4 17 12-14');
    expect(seatLayerPickerSeatGlyphs.restrictedView?.paths?.[1]).toBe('M10 7.5v3.5M10 13.5h.01');
    expect(seatLayerPickerSeatGlyphs.premium?.paths?.[0])
      .toBe('m10 2.5 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7Z');
    // The organizer's note is a drawn circled i, never the emoji it replaced.
    expect(seatLayerPickerSeatGlyphs.note?.circles?.[0]).toEqual([10, 10, 7.5]);
  });

  it('inherits the row ink rather than carrying a colour of its own', () => {
    const markup = seatLayerPickerSeatIconSvg('premium', '#DCCBA5', 17);
    expect(markup).toContain('stroke="#DCCBA5"');
    expect(markup).toContain('fill="none"');
    expect(markup).toContain('stroke-width="1.45"');
    expect(markup).toContain('viewBox="0 0 20 20"');
    expect(markup).toContain('width="17" height="17"');
    // A tone is one colour away, with no second icon set to keep in step.
    expect(seatLayerPickerSeatIconSvg('premium', '#745F2C', 17)).toContain('stroke="#745F2C"');
    // The one filled shape paints in the same ink.
    expect(seatLayerPickerSeatIconSvg('contrast', '#111', 20)).toContain('fill="#111" stroke="none"');
  });

  it('draws NOTHING for a key this build does not know', () => {
    expect(seatLayerPickerHasSeatIcon('telepathy')).toBe(false);
    expect(seatLayerPickerSeatIconSvg('telepathy', '#111')).toBeUndefined();
    expect(seatLayerPickerSeatIconSource('telepathy')).toBeUndefined();
    expect(seatLayerPickerHasSeatIcon('toString')).toBe(false);
  });
});

describe('the masks an app without a vector renderer gets', () => {
  it('match the path data, pixel for pixel', async () => {
    // @ts-expect-error A plain script, without types.
    const script = await import('../scripts/generate-seat-icon-masks.mjs');
    const masks = await script.seatIconMasks();
    const written = readFileSync(join(process.cwd(), 'src/picker/seatIconMasks.g.ts'), 'utf8');
    expect(script.seatIconMasksMatch(written, masks)).toBe(true);
    // A glyph redrawn without its mask is caught.
    const [key, mask] = masks[0];
    expect(script.seatIconMasksMatch(written, [[key, mask.map((level: number) => 15 - level)], ...masks.slice(1)]))
      .toBe(false);
    expect(Object.keys(seatLayerPickerSeatIconMasks)).toEqual(Object.keys(seatLayerPickerSeatGlyphs));
  });

  it('match the marks of the picker’s own buttons as well', async () => {
    // @ts-expect-error A plain script, without types.
    const script = await import('../scripts/generate-seat-icon-masks.mjs');
    const written = readFileSync(join(process.cwd(), 'src/picker/uiGlyphMasks.g.ts'), 'utf8');
    expect(script.seatIconMasksMatch(written, await script.uiGlyphMasks())).toBe(true);
  });

  it('draws a mask in the row ink, and gives a host renderer its turn first', () => {
    const drawn = renderToJson(React.createElement(SeatLayerPickerSeatIcon, {
      color: '#745F2C', iconKey: 'premium', size: 17, style: { marginTop: 1 },
    }));
    expect(drawn.type).toBe('Image');
    expect(drawn.props.source.uri).toMatch(/^data:image\/png;base64,iVBOR/);
    expect(Object.assign({}, ...drawn.props.style))
      .toEqual({ height: 17, marginTop: 1, tintColor: '#745F2C', width: 17 });
  });
});

describe('the optional vector renderer', () => {
  it('draws the same glyph through a host react-native-svg, and gives it back', async () => {
    const {
      installSeatLayerPickerSvgIcons, seatLayerPickerSeatIconRenderer,
      seatLayerPickerSeatGlyphs,
    } = await import('../src/picker/seatIcons');
    // The module is an OPTIONAL peer, so nothing is imported here: the host
    // hands its own two components in, exactly as the blur module is handed in.
    installSeatLayerPickerSvgIcons({ Svg: 'Svg' as never, Path: 'Path' as never, Circle: 'Circle' as never });
    const Renderer = seatLayerPickerSeatIconRenderer();
    expect(Renderer).toBeDefined();
    const drawn = renderToJson(React.createElement(Renderer!, { color: '#111', iconKey: 'wheelchair', size: 20 }));
    expect(drawn.type).toBe('Svg');
    const glyph = seatLayerPickerSeatGlyphs.wheelchair!;
    // Every authored circle and path is drawn, and the ink is the row's.
    expect(drawn.children).toHaveLength((glyph.circles?.length ?? 0) + (glyph.paths?.length ?? 0));
    expect(drawn.props.stroke).toBe('#111');
    // A key this build has no drawing for still draws nothing.
    expect(renderToJson(React.createElement(Renderer!, { color: '#111', iconKey: 'nope' }))).toBeNull();
    // Without `Circle`, the circles become arcs rather than disappearing.
    installSeatLayerPickerSvgIcons({ Svg: 'Svg' as never, Path: 'Path' as never });
    const paths = renderToJson(React.createElement(seatLayerPickerSeatIconRenderer()!, { color: '#111', iconKey: 'wheelchair' }));
    expect(paths.children.every((child: { type: string }) => child.type === 'Path')).toBe(true);
    installSeatLayerPickerSvgIcons(undefined);
    expect(seatLayerPickerSeatIconRenderer()).toBeUndefined();
  });
});
