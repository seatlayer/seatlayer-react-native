import type {
  SeatLayerPickerFloorInfo,
  SeatLayerPickerSnapshot,
  SeatLayerPickerVenueArea,
  SeatLayerPickerVenuePlaces,
} from './models';

/**
 * The levels and areas of the 3D view while the buyer looks at the venue.
 *
 * Undefined on the map, with a seat as the target, and with a page that does not
 * name them. While they are there, the map's own column of buttons stands over
 * the scene and the level button lists them.
 */
export function seatLayerPickerScenePlaces(
  snapshot: SeatLayerPickerSnapshot | undefined,
): SeatLayerPickerVenuePlaces | undefined {
  const map = snapshot?.map;
  return map?.buyerView === 'venue3d' && map.view3DTargetSeatId === undefined ? map.view3DPlaces : undefined;
}

/** What the level button says and lists in the 3D view. */
export interface SeatLayerPickerSceneChoice {
  /** The level shown alone; undefined while all of them are. */
  readonly floor?: SeatLayerPickerFloorInfo;
  /** The area last gone to. */
  readonly area?: SeatLayerPickerVenueArea;
  readonly floors: readonly SeatLayerPickerFloorInfo[];
  /** Without the sections of a level that is not on show. */
  readonly areas: readonly SeatLayerPickerVenueArea[];
  /** The name of all there is to choose. */
  readonly word: 'levelsAndAreas' | 'levels' | 'areas';
}

/** Undefined where there is nothing to choose. */
export function seatLayerPickerSceneChoice(
  places: SeatLayerPickerVenuePlaces | undefined,
): SeatLayerPickerSceneChoice | undefined {
  if (places === undefined || places.floors.length + places.areas.length === 0) return undefined;
  const { areaId, areas, floorId, floors } = places;
  const floor = floors.find(({ id }) => id === floorId);
  return Object.freeze({
    floors,
    floor,
    area: areas.find(({ id }) => id === areaId),
    areas: areas.filter((area) => area.floorId === undefined || floor === undefined || area.floorId === floor.id),
    word: areas.length === 0 ? 'levels' : floors.length === 0 ? 'areas' : 'levelsAndAreas',
  });
}
