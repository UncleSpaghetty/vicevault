import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { ViceVaultDatabase } from '../../src/db/database';
import type { Garage, OwnedVehicle } from '../../src/types/models';

describe('IndexedDB persistence and relations', () => {
  let testDb: ViceVaultDatabase;
  beforeEach(async () => {
    testDb = new ViceVaultDatabase(`ViceVault-test-${crypto.randomUUID()}`);
    await testDb.open();
  });
  afterEach(async () => testDb.delete());

  it('creates, updates and removes owned vehicle instances independently', async () => {
    const first: OwnedVehicle = {
      id: crypto.randomUUID(),
      vehicleId: 'leonidapedia:banshee',
      vehicleSnapshot: { name: 'Bravado Banshee', category: 'Sports' },
      character: 'jason',
      favorite: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const second = { ...first, id: crypto.randomUUID(), character: 'lucia' as const };
    await testDb.ownedVehicles.bulkAdd([first, second]);
    await testDb.ownedVehicles.update(first.id, { favorite: true });
    await testDb.ownedVehicles.delete(second.id);
    expect(await testDb.ownedVehicles.count()).toBe(1);
    expect((await testDb.ownedVehicles.get(first.id))?.favorite).toBe(true);
  });

  it('deleting a garage transactionally unassigns rather than deletes vehicles', async () => {
    const garage: Garage = {
      id: crypto.randomUUID(),
      name: 'Port Gellhorn',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const owned: OwnedVehicle = {
      id: crypto.randomUUID(),
      vehicleId: 'leonidapedia:akane',
      vehicleSnapshot: { name: 'Declasse Akane', category: 'Coupes' },
      character: 'jason',
      garageId: garage.id,
      favorite: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await testDb.garages.add(garage);
    await testDb.ownedVehicles.add(owned);
    await testDb.transaction('rw', testDb.garages, testDb.ownedVehicles, async () => {
      await testDb.ownedVehicles
        .where('garageId')
        .equals(garage.id)
        .modify({ garageId: undefined });
      await testDb.garages.delete(garage.id);
    });
    expect(await testDb.garages.count()).toBe(0);
    expect(await testDb.ownedVehicles.count()).toBe(1);
    expect((await testDb.ownedVehicles.get(owned.id))?.garageId).toBeUndefined();
  });

  it('migrates v1 owned vehicles with an identifying snapshot', async () => {
    const name = `ViceVault-migration-${crypto.randomUUID()}`;
    const legacy = new Dexie(name);
    legacy.version(1).stores({
      ownedVehicles: 'id, vehicleId, character, garageId, favorite, createdAt, updatedAt',
      garages: 'id, name, createdAt, updatedAt',
      customImages: 'id, createdAt',
      settings: 'id',
    });
    await legacy.open();
    const id = crypto.randomUUID();
    await legacy.table('ownedVehicles').add({
      id,
      vehicleId: 'retired-provider-id',
      character: 'jason',
      favorite: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    legacy.close();

    const migrated = new ViceVaultDatabase(name);
    await migrated.open();
    expect((await migrated.ownedVehicles.get(id))?.vehicleSnapshot).toEqual({
      name: 'Unavailable vehicle',
      category: 'Unknown',
    });
    await migrated.delete();
  });
});
