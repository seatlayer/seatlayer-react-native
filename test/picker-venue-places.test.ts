import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({}));

import { decodeSeatLayerPickerSnapshot } from '../src/picker/decode';
import { seatLayerImmersiveInsetPlan } from '../src/picker/immersiveChrome';
import type { SeatLayerPickerSnapshot } from '../src/picker/models';
import { seatLayerPickerSceneChoice, seatLayerPickerScenePlaces } from '../src/picker/venuePlaces';
import { suiteSnapshot } from './fixtures/wholeSuite';

const floors = [{ id: 'ground', name: 'Ground', level: 0 }, { id: 'upper', name: 'Upper', level: 1 }];
const areas = [
  { id: 'north', kind: 'zone', label: 'North stand', note: 'From €60' },
  { id: 'box-a', kind: 'section', label: 'Box A', floorId: 'upper' },
];

function decoded(map: object): SeatLayerPickerSnapshot {
  const sent = suiteSnapshot({}) as { map?: object };
  return decodeSeatLayerPickerSnapshot({ ...sent, map: { ...sent.map, buyerView: 'venue3d', ...map } } as never)!;
}

describe('the places of the 3D view', () => {
  it('reads the levels and the areas, and where the buyer is', () => {
    expect(decoded({ view3dPlaces: { floors, floorId: 'upper', areas, areaId: 'north', later: 1 } }).map.view3DPlaces)
      .toEqual({ floors, floorId: 'upper', areas, areaId: 'north' });
  });

  it('leaves out what has no id or no name, and is absent where the page names none', () => {
    const places = decoded({
      view3dPlaces: { floors: [null, { id: 'x' }, floors[0]], floorId: null, areas: [{ label: 'No id' }, 'north', areas[0]] },
    }).map.view3DPlaces;
    expect(places).toEqual({ floors: [floors[0]], areas: [areas[0]] });
    for (const view3dPlaces of [undefined, null, 'none']) {
      expect(decoded({ view3dPlaces }).map).not.toHaveProperty('view3DPlaces');
    }
  });

  it('counts only in 3D, and not with a seat as the target', () => {
    const view3dPlaces = { floors, areas };
    expect(seatLayerPickerScenePlaces(decoded({ view3dPlaces }))).toBeDefined();
    expect(seatLayerPickerScenePlaces(decoded({ view3dPlaces, buyerView: 'map' }))).toBeUndefined();
    expect(seatLayerPickerScenePlaces(decoded({ view3dPlaces, view3dTargetSeatId: 'seat-1' }))).toBeUndefined();
    expect(seatLayerPickerScenePlaces(decoded({}))).toBeUndefined();
    expect(seatLayerPickerScenePlaces(undefined)).toBeUndefined();
  });

  it('says what there is to choose, and nothing where there is no choice', () => {
    expect(seatLayerPickerSceneChoice({ floors, areas })?.word).toBe('levelsAndAreas');
    expect(seatLayerPickerSceneChoice({ floors, areas: [] })?.word).toBe('levels');
    expect(seatLayerPickerSceneChoice({ floors: [], areas })?.word).toBe('areas');
    expect(seatLayerPickerSceneChoice({ floors: [], areas: [] })).toBeUndefined();
    expect(seatLayerPickerSceneChoice(undefined)).toBeUndefined();
  });

  it('lists an area of another level only while all levels are on show', () => {
    const labels = (floorId?: string) => seatLayerPickerSceneChoice({ floors, floorId, areas })?.areas.map(({ label }) => label);
    expect(labels()).toEqual(['North stand', 'Box A']);
    expect(labels('upper')).toEqual(['North stand', 'Box A']);
    expect(labels('ground')).toEqual(['North stand']);
  });

  it('gives the scene the room of the buttons that are not there', () => {
    const all = seatLayerImmersiveInsetPlan(true, 10, 12);
    expect(seatLayerImmersiveInsetPlan(true, 10, 12, { corner: true, deck: true })).toEqual(all);
    expect(seatLayerImmersiveInsetPlan(true, 10, 12, { corner: false, deck: false })).toEqual({ top: 0, bottom: 0 });
    expect(seatLayerImmersiveInsetPlan(true, 10, 12, { corner: true, deck: false })).toEqual({ top: all!.top, bottom: 0 });
  });
});
