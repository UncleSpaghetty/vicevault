import { z } from 'zod';

export const characterSchema = z.enum(['jason', 'lucia']);

export const vehicleSchema = z.object({
  id: z.string().min(1),
  providerId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  manufacturer: z.string().optional(),
  category: z.string().min(1),
  variant: z.string().optional(),
  baseVehicleId: z.string().optional(),
  aliases: z.array(z.string()),
  image: z.string().optional(),
  thumbnail: z.string().optional(),
  imageCredit: z.string().optional(),
  imageSourceUrl: z.string().url().optional(),
  sourceUrl: z.string().url(),
  description: z.string().optional(),
  registrationCost: z.number().nonnegative().optional(),
  realWorldReference: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()),
});

export const catalogManifestSchema = z.object({
  schemaVersion: z.number().int().positive(),
  version: z.string(),
  provider: z.string(),
  providerId: z.string(),
  sourceUrl: z.string().url(),
  secondarySourceUrl: z.string().url(),
  imageSourceUrl: z.string().url(),
  attribution: z.string(),
  usage: z.string(),
  updatedAt: z.string(),
  sourceUpdatedAt: z.string(),
  gameBuild: z.string(),
  count: z.number().int().positive(),
  baseModelCount: z.number().int().positive(),
  imageCount: z.number().int().nonnegative(),
});

export const ownedVehicleSchema = z.object({
  id: z.string().uuid(),
  vehicleId: z.string().min(1),
  vehicleSnapshot: z.object({
    name: z.string().min(1),
    category: z.string().min(1),
    image: z.string().optional(),
  }),
  character: characterSchema,
  garageId: z.string().uuid().optional(),
  customName: z.string().max(80).optional(),
  color: z.string().max(60).optional(),
  plate: z.string().max(20).optional(),
  notes: z.string().max(2000).optional(),
  favorite: z.boolean(),
  customImageId: z.string().uuid().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const garageSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  capacity: z.number().int().positive().max(999).optional(),
  notes: z.string().max(500).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const settingsSchema = z.object({
  id: z.literal('current'),
  language: z.enum(['en', 'it']),
  collectionViewMode: z.enum(['list', 'grid']),
  collectionSortOrder: z.enum(['recent', 'name-asc', 'name-desc']),
  catalogSortOrder: z.enum(['name-asc', 'name-desc', 'category']),
  updatedAt: z.string().datetime(),
});
