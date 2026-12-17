import type { CatalogManifest, CoverageReport, Vehicle } from '../types/models';

export interface CatalogPayload {
  vehicles: Vehicle[];
  manifest: CatalogManifest;
  coverage: CoverageReport;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function assertRecord(value: unknown, label: string): asserts value is Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${label} must be an object.`);
}

function requiredString(record: Record<string, unknown>, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label}.${key} must be a non-empty string.`);
  }
  return value;
}

function requiredNumber(record: Record<string, unknown>, key: string, label: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${label}.${key} must be a finite number.`);
  }
  return value;
}

function validateOptionalStrings(record: Record<string, unknown>, keys: string[], label: string) {
  for (const key of keys) {
    if (record[key] !== undefined && typeof record[key] !== 'string') {
      throw new Error(`${label}.${key} must be a string when present.`);
    }
  }
}

function parseVehicle(value: unknown, index: number): Vehicle {
  const label = `vehicles[${index}]`;
  assertRecord(value, label);
  for (const key of ['id', 'providerId', 'slug', 'name', 'category', 'sourceUrl']) {
    requiredString(value, key, label);
  }
  validateOptionalStrings(
    value,
    [
      'manufacturer',
      'variant',
      'baseVehicleId',
      'image',
      'thumbnail',
      'imageCredit',
      'imageSourceUrl',
      'description',
      'realWorldReference',
    ],
    label,
  );
  if (!Array.isArray(value.aliases) || value.aliases.some((alias) => typeof alias !== 'string')) {
    throw new Error(`${label}.aliases must be an array of strings.`);
  }
  if (!isRecord(value.metadata)) throw new Error(`${label}.metadata must be an object.`);
  if (
    value.registrationCost !== undefined &&
    (typeof value.registrationCost !== 'number' || value.registrationCost < 0)
  ) {
    throw new Error(`${label}.registrationCost must be a non-negative number when present.`);
  }
  return value as unknown as Vehicle;
}

function parseManifest(value: unknown): CatalogManifest {
  const label = 'manifest';
  assertRecord(value, label);
  for (const key of [
    'version',
    'provider',
    'providerId',
    'sourceUrl',
    'secondarySourceUrl',
    'imageSourceUrl',
    'attribution',
    'usage',
    'updatedAt',
    'sourceUpdatedAt',
    'gameBuild',
  ]) {
    requiredString(value, key, label);
  }
  for (const key of ['schemaVersion', 'count', 'baseModelCount', 'imageCount']) {
    const number = requiredNumber(value, key, label);
    if (!Number.isInteger(number) || number < (key === 'imageCount' ? 0 : 1)) {
      throw new Error(`${label}.${key} has an invalid count.`);
    }
  }
  return value as unknown as CatalogManifest;
}

function parseCoverage(value: unknown): CoverageReport {
  const label = 'coverage';
  assertRecord(value, label);
  requiredNumber(value, 'schemaVersion', label);
  requiredString(value, 'generatedAt', label);
  requiredString(value, 'gameBuild', label);
  requiredNumber(value, 'totalCatalogRecords', label);
  for (const [section, keys] of [
    ['primary', ['records', 'variants']],
    ['baseModels', ['reference', 'matched', 'added', 'missing']],
    ['versions', ['reference', 'added']],
    ['images', ['available', 'associatedVehicles', 'vehiclesMissing']],
  ] as const) {
    const nested = value[section];
    assertRecord(nested, `${label}.${section}`);
    for (const key of keys) requiredNumber(nested, key, `${label}.${section}`);
  }
  return value as unknown as CoverageReport;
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
  if (!Array.isArray(vehiclesRaw) || !vehiclesRaw.length) {
    throw new Error('The local vehicle catalog must be a non-empty array.');
  }
  const vehicles = vehiclesRaw.map(parseVehicle);
  const manifest = parseManifest(manifestRaw);
  const coverage = parseCoverage(coverageRaw);
  if (vehicles.length !== manifest.count || coverage.baseModels.missing !== 0) {
    throw new Error('The local catalog snapshot is incomplete.');
  }
  return { vehicles, manifest, coverage };
}
