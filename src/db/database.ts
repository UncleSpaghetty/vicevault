import Dexie, { type EntityTable } from 'dexie';
import type { CustomImage, Garage, OwnedVehicle, UserSettings } from '../types/models';

export const DEFAULT_SETTINGS: UserSettings = {
  id: 'current',
  language: 'en',
  collectionViewMode: 'list',
  collectionSortOrder: 'recent',
  catalogSortOrder: 'name-asc',
  updatedAt: new Date(0).toISOString(),
};

export class ViceVaultDatabase extends Dexie {
  ownedVehicles!: EntityTable<OwnedVehicle, 'id'>;
  garages!: EntityTable<Garage, 'id'>;
  customImages!: EntityTable<CustomImage, 'id'>;
  settings!: EntityTable<UserSettings, 'id'>;

  constructor(name = 'ViceVault') {
    super(name);
    this.version(1).stores({
      ownedVehicles: 'id, vehicleId, character, garageId, favorite, createdAt, updatedAt',
      garages: 'id, name, createdAt, updatedAt',
      customImages: 'id, createdAt',
      settings: 'id',
    });
    this.version(2)
      .stores({
        ownedVehicles: 'id, vehicleId, character, garageId, favorite, createdAt, updatedAt',
        garages: 'id, name, createdAt, updatedAt',
        customImages: 'id, createdAt',
        settings: 'id',
      })
      .upgrade(async (transaction) => {
        await transaction
          .table<OwnedVehicle, string>('ownedVehicles')
          .toCollection()
          .modify((owned) => {
            owned.vehicleSnapshot ??= { name: 'Unavailable vehicle', category: 'Unknown' };
          });
      });
  }
}

export const db = new ViceVaultDatabase();
