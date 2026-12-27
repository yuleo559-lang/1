import type { EquipmentCatalog, TraderCatalog } from "./types";

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} HTTP ${response.status}`);
  return response.json() as Promise<unknown>;
}

export async function loadEquipmentCatalog(): Promise<EquipmentCatalog> {
  return await fetchJson("./data/equipment.json") as EquipmentCatalog;
}

export async function loadTraderCatalog(): Promise<TraderCatalog> {
  return await fetchJson("./data/traders.json") as TraderCatalog;
}
