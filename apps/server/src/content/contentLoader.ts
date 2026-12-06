// Content Loader - Loads and validates game content registry

import { readFileSync, existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { createLogger } from '../monitoring/logger.js';
import {
  validateContentRegistry,
  validateVehicleConfig,
  validateWeaponConfig,
  validateItemConfig,
  validateNpcConfig,
  validateGangConfig,
  validateMissionConfig,
  validateShopConfig,
  validateMapConfig,
  validateBuildingConfig,
  ContentRegistry,
  VehicleConfig,
  WeaponConfig,
  ItemConfig,
  NpcConfig,
  GangConfig,
  MissionConfig,
  ShopConfig,
  MapConfig,
  BuildingConfig,
  createFullContentRegistry,
} from '@serverbros/content-schema';

const logger = createLogger('content-loader');

let contentRegistry: ContentRegistry | null = null;
let vehiclesMap = new Map<string, VehicleConfig>();
let weaponsMap = new Map<string, WeaponConfig>();
let itemsMap = new Map<string, ItemConfig>();
let npcsMap = new Map<string, NpcConfig>();
let gangsMap = new Map<string, GangConfig>();
let missionsMap = new Map<string, MissionConfig>();
let shopsMap = new Map<string, ShopConfig>();
let mapsMap = new Map<string, MapConfig>();
let buildingsMap = new Map<string, BuildingConfig>();

export async function loadContentRegistry(): Promise<ContentRegistry> {
  if (contentRegistry) return contentRegistry;

  logger.info('Loading content registry...');

  // Try to load from content directory
  const contentDir = resolve(process.cwd(), 'content');
  let registry: ContentRegistry | null = null;

  if (existsSync(contentDir)) {
    registry = await loadFromDirectory(contentDir);
  }

  // Fall back to default content
  if (!registry) {
    logger.warn('No content directory found, using default content');
    registry = createFullContentRegistry();
  }

  // Validate registry
  const validation = validateContentRegistry(registry);
  if (!validation.success) {
    logger.error('Content registry validation failed', { errors: validation.error.errors });
    throw new Error('Invalid content registry');
  }

  contentRegistry = validation.data;
  buildIndexes(contentRegistry);
  logger.info('Content registry loaded successfully', {
    vehicles: contentRegistry.vehicles.length,
    weapons: contentRegistry.weapons.length,
    items: contentRegistry.items.length,
    gangs: contentRegistry.gangs.length,
    missions: contentRegistry.missions.length,
    shops: contentRegistry.shops.length,
    maps: contentRegistry.maps.length,
    buildings: contentRegistry.buildings.length,
  });

  return contentRegistry;
}

async function loadFromDirectory(contentDir: string): Promise<ContentRegistry | null> {
  try {
    const registryPath = join(contentDir, 'registry.json');
    if (existsSync(registryPath)) {
      const data = JSON.parse(readFileSync(registryPath, 'utf-8'));
      return data as ContentRegistry;
    }

    // Load individual files
    const registry: Partial<ContentRegistry> = {};

    // Vehicles
    const vehiclesDir = join(contentDir, 'vehicles');
    if (existsSync(vehiclesDir)) {
      registry.vehicles = [];
      for (const file of readdirSync(vehiclesDir)) {
        if (file.endsWith('.json')) {
          const data = JSON.parse(readFileSync(join(vehiclesDir, file), 'utf-8'));
          const result = validateVehicleConfig(data);
          if (result.success) registry.vehicles!.push(result.data);
          else logger.error(`Invalid vehicle ${file}`, { errors: result.error.errors });
        }
      }
    }

    // Similar for other content types...
    // (weapons, items, npcs, gangs, missions, shops, maps, buildings)

    return registry as ContentRegistry;
  } catch (error) {
    logger.error('Failed to load content from directory', { error });
    return null;
  }
}

function buildIndexes(registry: ContentRegistry): void {
  vehiclesMap.clear();
  weaponsMap.clear();
  itemsMap.clear();
  npcsMap.clear();
  gangsMap.clear();
  missionsMap.clear();
  shopsMap.clear();
  mapsMap.clear();
  buildingsMap.clear();

  for (const vehicle of registry.vehicles) vehiclesMap.set(vehicle.id, vehicle);
  for (const weapon of registry.weapons) weaponsMap.set(weapon.id, weapon);
  for (const item of registry.items) itemsMap.set(item.id, item);
  for (const npc of registry.npcs) npcsMap.set(npc.id, npc);
  for (const gang of registry.gangs) gangsMap.set(gang.id, gang);
  for (const mission of registry.missions) missionsMap.set(mission.id, mission);
  for (const shop of registry.shops) shopsMap.set(shop.id, shop);
  for (const map of registry.maps) mapsMap.set(map.id, map);
  for (const building of registry.buildings) buildingsMap.set(building.id, building);
}

export function getContentRegistry(): ContentRegistry {
  if (!contentRegistry) throw new Error('Content registry not loaded');
  return contentRegistry;
}

export function getVehicleConfig(id: string): VehicleConfig | undefined {
  return vehiclesMap.get(id);
}

export function getWeaponConfig(id: string): WeaponConfig | undefined {
  return weaponsMap.get(id);
}

export function getItemConfig(id: string): ItemConfig | undefined {
  return itemsMap.get(id);
}

export function getNpcConfig(id: string): NpcConfig | undefined {
  return npcsMap.get(id);
}

export function getGangConfig(id: string): GangConfig | undefined {
  return gangsMap.get(id);
}

export function getMissionConfig(id: string): MissionConfig | undefined {
  return missionsMap.get(id);
}

export function getShopConfig(id: string): ShopConfig | undefined {
  return shopsMap.get(id);
}

export function getMapConfig(id: string): MapConfig | undefined {
  return mapsMap.get(id);
}

export function getBuildingConfig(id: string): BuildingConfig | undefined {
  return buildingsMap.get(id);
}

export function getAllVehicles(): VehicleConfig[] {
  return Array.from(vehiclesMap.values());
}

export function getAllWeapons(): WeaponConfig[] {
  return Array.from(weaponsMap.values());
}

export function getAllItems(): ItemConfig[] {
  return Array.from(itemsMap.values());
}

export function getAllGangs(): GangConfig[] {
  return Array.from(gangsMap.values());
}

export function getAllMissions(): MissionConfig[] {
  return Array.from(missionsMap.values());
}

export function getAllShops(): ShopConfig[] {
  return Array.from(shopsMap.values());
}

export function getAllMaps(): MapConfig[] {
  return Array.from(mapsMap.values());
}

export function getAllBuildings(): BuildingConfig[] {
  return Array.from(buildingsMap.values());
}