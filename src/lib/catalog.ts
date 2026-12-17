import { catalogManifestSchema, vehicleSchema } from '../schemas';
import type { CatalogManifest, CoverageReport, Vehicle } from '../types/models';
import { z } from 'zod';

const coverageSchema = z.object({
  schemaVersion: z.number(),
  generatedAt: z.string(),
  gameBuild: z.string(),
  primary: z.object({ records: z.number(), variants: z.number() }).passthrough(),
  baseModels: z
    .object({ reference: z.number(), matched: z.number(), added: z.number(), missing: z.number() })
    .passthrough(),
  versions: z.object({ reference: z.number(), added: z.number() }).passthrough(),
  images: z
    .object({ available: z.number(), associatedVehicles: z.number(), vehiclesMissing: z.number() })
    .passthrough(),
  totalCatalogRecords: z.number(),
});

export interface CatalogPayload {
  vehicles: Vehicle[];
  manifest: CatalogManifest;
  coverage: CoverageReport;
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(path, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Unable to load ${path} (${response.status}).`);
  return response.json();
}

export async function loadCatalog(): Promise<CatalogPayload> {
  const [vehiclesRaw, manifestRaw, coverageRaw] = await Promise.all([
    fetchJson('/catalog/vehicles.json'),
    fetchJson('/catalog/manifest.json'),
    fetchJson('/catalog/coverage-report.json'),
  ]);
  const vehicles = z.array(vehicleSchema).min(1).parse(vehiclesRaw);
  const manifest = catalogManifestSchema.parse(manifestRaw);
  const coverage = coverageSchema.parse(coverageRaw);
  if (vehicles.length !== manifest.count || coverage.baseModels.missing !== 0) {
    throw new Error('The local catalog snapshot is incomplete.');
  }
  return { vehicles, manifest, coverage };
}
