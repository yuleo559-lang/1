import type { ExtractPoint } from "../extraction/types";
import type { ContainerKind } from "../inventory/containers";

export interface MapLighting {
  fogColor: number;
  fogDensity: number;
  sun: number;
  hemiSky: number;
  ambient: number;
  exposure: number;
}

export interface MapDefinition {
  id: string;
  displayName: string;
  displayNameZh: string;
  difficulty: string;
  risk: number;
  unlockLevel: number;
  layout: string;
  lighting: MapLighting;
  spawn: { x: number; z: number };
  enemyIds: string[];
  enemyCount: number;
  lootRarityWeights: Record<string, number>;
  extractRule: string;
  extracts: ExtractPoint[];
  visitZones: Array<{ id: string; x: number; z: number; radiusM: number }>;
}

export interface MapCatalog {
  defaultMapId: string;
  maps: MapDefinition[];
}

export interface MapPlacement {
  kind: ContainerKind;
  label: string;
  x: number;
  z: number;
  table: string;
  searchSec: number;
}

export interface BuiltMapProbe {
  id: string;
  layout: string;
  meshCount: number;
  colliderCount: number;
  fogDensity: number;
  enemyIds: string[];
  signature: string;
}
