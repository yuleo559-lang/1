import type { MapCatalog, MapDefinition } from "./types";

export async function loadMapCatalog(): Promise<MapCatalog> {
  const response = await fetch("./data/maps.json");
  if (!response.ok) throw new Error(`maps.json HTTP ${response.status}`);
  return await response.json() as MapCatalog;
}

export function getMap(catalog: MapCatalog, id: string): MapDefinition {
  return catalog.maps.find((row) => row.id === id) ?? catalog.maps[0];
}

export { dressMap, applyMapLighting, placementsFor, enemyHomes } from "./builder";
export type { MapCatalog, MapDefinition, BuiltMapProbe } from "./types";
