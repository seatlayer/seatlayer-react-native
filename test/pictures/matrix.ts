import type { SeatLayerVisualFixtureScenario } from '../fixtures/PickerVisualFixture';

interface Screen {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly side?: number;
  readonly bottom: number;
}

export interface Cell {
  readonly screen: Screen;
  readonly scenario: SeatLayerVisualFixtureScenario;
  readonly text: 1 | 1.3 | 2;
  readonly mode: 'light' | 'dark';
  readonly rtl: boolean;
  /** The picker's language, where it is not the page's own. */
  readonly locale?: string;
  /** Whether the level button's list is open. */
  readonly levels?: boolean;
}

/** Phones, upright. The insets are those of a common phone of that width. */
export const upright: readonly Screen[] = [
  { name: '320', width: 320, height: 568, top: 20, bottom: 0 },
  { name: '360', width: 360, height: 740, top: 24, bottom: 24 },
  { name: '375', width: 375, height: 667, top: 20, bottom: 0 },
  { name: '390', width: 390, height: 844, top: 47, bottom: 34 },
  { name: '393', width: 393, height: 852, top: 59, bottom: 34 },
  { name: '412', width: 412, height: 915, top: 24, bottom: 24 },
  { name: '430', width: 430, height: 932, top: 59, bottom: 34 },
];

/** Phones, sideways. */
export const sideways: readonly Screen[] = [
  { name: '667x375', width: 667, height: 375, top: 0, bottom: 0 },
  { name: '844x390', width: 844, height: 390, top: 0, side: 47, bottom: 21 },
  { name: '915x412', width: 915, height: 412, top: 24, bottom: 24 },
];

const tablet: Screen = { name: '1024x1366', width: 1024, height: 1366, top: 24, bottom: 20 };

/** The seat card: with a view, with seats together, with all it can say, in 3D, and for a seat in the cart. */
export const seatCards = ['seat-card', 'seats-together', 'seat-card-full', 'seat-card-3d', 'remove-card'] as const satisfies
  readonly SeatLayerVisualFixtureScenario[];

const scenarios: readonly SeatLayerVisualFixtureScenario[] = [
  'overview',
  'section',
  'floors',
  'confirmation',
  ...seatCards,
  'cart-peek',
  'cart-expanded',
  'cart-dense',
  'held',
  'long-total',
  'sales-not-open',
  'sales-closed',
  'best-seats',
  'venue-3d',
  'venue-places',
  'venue-card',
  'seat-view',
  'loading',
  'error',
  'action-error',
  'empty',
  'general-admission',
  'variable-table',
  'table-card',
  'notes-card',
  'offer',
  'suite-card',
  'suite-form',
  'suite-sent',
];

function cells(
  screens: readonly Screen[],
  texts: readonly Cell['text'][],
  options: Readonly<{ mode?: Cell['mode']; rtl?: boolean; levels?: boolean; only?: readonly Cell['scenario'][] }> = {},
): Cell[] {
  return screens.flatMap((screen) =>
    texts.flatMap((text) =>
      (options.only ?? scenarios).map((scenario) => ({
        screen,
        scenario,
        text,
        mode: options.mode ?? 'light',
        rtl: options.rtl ?? false,
        ...(options.levels ? { levels: true } : {}),
      }))));
}

const pick = (...names: string[]) =>
  [...upright, ...sideways].filter((screen) => names.includes(screen.name));

/** Every cell the layout checks read. */
export const layoutCells: readonly Cell[] = [
  ...cells(upright, [1, 1.3, 2]),
  ...cells(pick('320', '390'), [1, 1.3, 2], { rtl: true }),
  ...cells(sideways, [1, 1.3]),
];

const main: Cell['scenario'][] = ['overview', 'confirmation', 'table-card', 'cart-expanded', 'venue-3d'];

/** The cells that are drawn and compared. */
export const pictureCells: readonly Cell[] = [
  ...cells(pick('390'), [1], {
    only: [
      ...main, 'floors', 'seat-view', 'best-seats', 'error', 'action-error', 'general-admission', 'empty', 'sales-not-open',
    ],
  }),
  ...cells(pick('390'), [1], { mode: 'dark', only: main }),
  ...cells(pick('320'), [1], { only: main }),
  ...cells(pick('320', '390'), [2], { only: ['overview', 'confirmation', 'table-card', 'cart-expanded'] }),
  ...cells(pick('430'), [1], { only: ['overview', 'table-card', 'cart-expanded'] }),
  ...cells(pick('390'), [1.3], { only: ['table-card'] }),
  ...cells(pick('320', '390', '430'), [1, 1.3, 2], { only: ['notes-card'] }),
  ...cells(pick('390'), [1], { mode: 'dark', only: ['notes-card'] }),
  ...cells(pick('390'), [1], { rtl: true, only: ['notes-card'] }),
  ...cells(sideways, [1], { only: ['notes-card'] }),
  ...cells(pick('390'), [1], { rtl: true, only: main }),
  ...cells(sideways, [1], { only: ['overview', 'confirmation', 'table-card', 'cart-expanded'] }),
  ...cells(pick('390'), [1], { only: [...seatCards, 'suite-card'] }),
  ...cells(pick('390'), [1], { mode: 'dark', only: ['seats-together', 'seat-card-full', 'seat-card-3d'] }),
  ...cells(pick('390'), [1], { rtl: true, only: ['seats-together', 'seat-card-full'] }),
  ...cells(pick('320'), [1, 2], { only: ['seats-together', 'seat-card-full'] }),
  ...cells(pick('390'), [2], { only: ['seats-together', 'seat-card-full'] }),
  ...cells(pick('844x390'), [1], { only: ['seats-together'] }),
  ...cells([tablet], [1], { only: ['seats-together', 'seat-card-3d'] }),
  ...cells([tablet], [1], { mode: 'dark', only: ['seat-card-full'] }),
  ...cells([tablet], [1], { only: ['overview', 'cart-expanded'] }),
  ...cells([...pick('390'), tablet], [1], { only: ['offer'] }),
  ...cells([...pick('390'), tablet], [1], { mode: 'dark', only: ['offer'] }),
  ...cells([tablet], [1], { only: ['sales-closed'] }),
  ...cells([...pick('390'), tablet], [1], { only: ['venue-places'] }),
  ...cells([...pick('390'), tablet], [1], { levels: true, only: ['venue-places'] }),
  ...cells(pick('390'), [1], { levels: true, mode: 'dark', rtl: true, only: ['venue-places'] }),
];

export function cellName({ levels, mode, rtl, scenario, screen, text }: Cell): string {
  return [screen.name, scenario, levels ? 'list' : '', `text${text}`, rtl ? 'rtl' : '', mode]
    .filter(Boolean)
    .join('_');
}

export function cellAddress({ locale, mode, rtl, scenario, screen, text }: Cell): string {
  const query = new URLSearchParams({
    scenario,
    mode,
    text: String(text),
    top: String(screen.top),
    bottom: String(screen.bottom),
    left: String(screen.side ?? 0),
    right: String(screen.side ?? 0),
    ...(rtl ? { rtl: '1' } : {}),
    ...(locale ? { locale } : {}),
  });
  return `index.html?${query}`;
}
