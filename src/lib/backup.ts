import { z } from 'zod';
import { db } from '../db/database';
import { garageSchema, ownedVehicleSchema, settingsSchema } from '../schemas';
import type { CustomImage, ImportMode, ImportPreview } from '../types/models';
import { blobToDataUrl, dataUrlToBlob } from './images';

const backupImageSchema = z.object({
  id: z.string().uuid(),
  mimeType: z.string().regex(/^image\/(jpeg|png|webp)$/),
  size: z
    .number()
    .int()
    .nonnegative()
    .max(10 * 1024 * 1024),
  createdAt: z.string().datetime(),
  dataUrl: z
    .string()
    .startsWith('data:image/')
    .max(14 * 1024 * 1024),
});

export const backupSchema = z.object({
  application: z.literal('ViceVault'),
  formatVersion: z.literal(1),
  exportedAt: z.string().datetime(),
  ownedVehicles: z.array(ownedVehicleSchema),
  garages: z.array(garageSchema),
  settings: settingsSchema,
  customImages: z.array(backupImageSchema),
});

export type BackupPayload = z.infer<typeof backupSchema>;

function storedImageBlob(image: CustomImage): Blob {
  return image.blob instanceof Blob ? image.blob : new Blob([image.blob], { type: image.mimeType });
}

export async function createBackup(): Promise<BackupPayload> {
  const [ownedVehicles, garages, settings, customImages] = await Promise.all([
    db.ownedVehicles.toArray(),
    db.garages.toArray(),
    db.settings.get('current'),
    db.customImages.toArray(),
  ]);
  if (!settings) throw new Error('Settings are not initialized.');
  const encodedImages = await Promise.all(
    customImages.map(async (image) => ({
      id: image.id,
      mimeType: image.mimeType,
      size: image.size,
      createdAt: image.createdAt,
      dataUrl: await blobToDataUrl(storedImageBlob(image)),
    })),
  );
  return backupSchema.parse({
    application: 'ViceVault',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    ownedVehicles,
    garages,
    settings,
    customImages: encodedImages,
  });
}

export function parseBackup(value: string): { payload: BackupPayload; preview: ImportPreview } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  const payload = backupSchema.parse(parsed);
  const garageIds = new Set(payload.garages.map((garage) => garage.id));
  const imageIds = new Set(payload.customImages.map((image) => image.id));
  for (const owned of payload.ownedVehicles) {
    if (owned.garageId && !garageIds.has(owned.garageId)) {
      throw new Error(`Vehicle ${owned.id} references a garage missing from the backup.`);
    }
    if (owned.customImageId && !imageIds.has(owned.customImageId)) {
      throw new Error(`Vehicle ${owned.id} references an image missing from the backup.`);
    }
  }
  return {
    payload,
    preview: {
      ownedVehicles: payload.ownedVehicles.length,
      garages: payload.garages.length,
      customImages: payload.customImages.length,
      exportedAt: payload.exportedAt,
      formatVersion: payload.formatVersion,
    },
  };
}

export async function importBackup(payload: BackupPayload, mode: ImportMode): Promise<void> {
  const decodedImages = await Promise.all(
    payload.customImages.map(async (image) => {
      const blob = await dataUrlToBlob(image.dataUrl);
      return {
        id: image.id,
        mimeType: image.mimeType,
        size: image.size,
        createdAt: image.createdAt,
        blob: await blob.arrayBuffer(),
      };
    }),
  );

  await db.transaction(
    'rw',
    db.ownedVehicles,
    db.garages,
    db.customImages,
    db.settings,
    async () => {
      if (mode === 'replace') {
        await Promise.all([db.ownedVehicles.clear(), db.garages.clear(), db.customImages.clear()]);
        await db.garages.bulkPut(payload.garages);
        await db.customImages.bulkPut(decodedImages);
        await db.ownedVehicles.bulkPut(payload.ownedVehicles);
        await db.settings.put({ ...payload.settings, updatedAt: new Date().toISOString() });
        return;
      }

      const [existingOwned, existingGarages, existingImages] = await Promise.all([
        db.ownedVehicles.toCollection().primaryKeys(),
        db.garages.toCollection().primaryKeys(),
        db.customImages.toCollection().primaryKeys(),
      ]);
      const occupiedOwned = new Set(existingOwned);
      const occupiedGarages = new Set(existingGarages);
      const occupiedImages = new Set(existingImages);
      const garageRemap = new Map<string, string>();
      const imageRemap = new Map<string, string>();

      const garages = payload.garages.map((garage) => {
        const id = occupiedGarages.has(garage.id) ? crypto.randomUUID() : garage.id;
        occupiedGarages.add(id);
        garageRemap.set(garage.id, id);
        return { ...garage, id };
      });
      const images = decodedImages.map((image) => {
        const id = occupiedImages.has(image.id) ? crypto.randomUUID() : image.id;
        occupiedImages.add(id);
        imageRemap.set(image.id, id);
        return { ...image, id };
      });
      const ownedVehicles = payload.ownedVehicles.map((owned) => {
        const id = occupiedOwned.has(owned.id) ? crypto.randomUUID() : owned.id;
        occupiedOwned.add(id);
        return {
          ...owned,
          id,
          garageId: owned.garageId ? garageRemap.get(owned.garageId) : undefined,
          customImageId: owned.customImageId ? imageRemap.get(owned.customImageId) : undefined,
        };
      });
      await db.garages.bulkPut(garages);
      await db.customImages.bulkPut(images);
      await db.ownedVehicles.bulkPut(ownedVehicles);
      await db.settings.put({ ...payload.settings, updatedAt: new Date().toISOString() });
    },
  );
}

export function downloadBackup(payload: BackupPayload): void {
  const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `vicevault-backup-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
