import { beforeEach, describe, expect, it } from 'vitest';
import { db, DEFAULT_SETTINGS } from '../../src/db/database';
import { createBackup, importBackup, parseBackup } from '../../src/lib/backup';
import type { Garage, OwnedVehicle } from '../../src/types/models';

const garageId = 'e7b3c3a8-d9f9-4d65-a932-c7ac31f532b0';
const ownedId = 'fd6b2173-ae98-469a-8a7f-19848ee100e2';
const garage: Garage = {
  id: garageId,
  name: 'Main Garage',
  capacity: 10,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const owned: OwnedVehicle = {
  id: ownedId,
  vehicleId: 'leonidapedia:comet7',
  vehicleSnapshot: { name: 'Pfister Comet S2', category: 'Sports' },
  character: 'jason',
  garageId,
  favorite: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

beforeEach(async () => {
  await db.open();
  await db.transaction(
    'rw',
    db.ownedVehicles,
    db.garages,
    db.customImages,
    db.settings,
    async () => {
      await Promise.all([
        db.ownedVehicles.clear(),
        db.garages.clear(),
        db.customImages.clear(),
        db.settings.clear(),
      ]);
      await db.settings.put({ ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() });
    },
  );
});

describe('backup validation and import', () => {
  it('round-trips collection data', async () => {
    await db.garages.add(garage);
    await db.ownedVehicles.add(owned);
    const backup = await createBackup();
    expect(parseBackup(JSON.stringify(backup)).preview.ownedVehicles).toBe(1);
    await db.ownedVehicles.clear();
    await importBackup(backup, 'replace');
    expect(await db.ownedVehicles.get(ownedId)).toMatchObject({ garageId, favorite: true });
  });

  it('rejects broken relations before mutating the database', async () => {
    const invalid = JSON.stringify({
      application: 'ViceVault',
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      ownedVehicles: [{ ...owned, garageId: crypto.randomUUID() }],
      garages: [garage],
      settings: { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() },
      customImages: [],
    });
    expect(() => parseBackup(invalid)).toThrow(/missing from the backup/);
    expect(await db.ownedVehicles.count()).toBe(0);
  });

  it('remaps duplicate ids during merge instead of overwriting current data', async () => {
    await db.garages.add(garage);
    await db.ownedVehicles.add(owned);
    const backup = await createBackup();
    await importBackup(backup, 'merge');
    expect(await db.ownedVehicles.count()).toBe(2);
    expect(await db.garages.count()).toBe(2);
  });

  it('round-trips WebKit-safe custom image bytes', async () => {
    const imageId = crypto.randomUUID();
    await db.ownedVehicles.add({ ...owned, customImageId: imageId });
    await db.customImages.add({
      id: imageId,
      blob: new Uint8Array([137, 80, 78, 71]).buffer,
      mimeType: 'image/png',
      size: 4,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    const backup = await createBackup();
    expect(backup.customImages[0]?.dataUrl).toMatch(/^data:image\/png;base64,/);
    await db.transaction('rw', db.ownedVehicles, db.customImages, async () => {
      await db.ownedVehicles.clear();
      await db.customImages.clear();
    });
    await importBackup(backup, 'replace');
    const restored = await db.customImages.get(imageId);
    expect((restored?.blob as ArrayBuffer).byteLength).toBe(4);
    expect(restored?.size).toBe(4);
  });
});
