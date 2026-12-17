import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import { z } from 'zod';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const publicCatalogDir = join(root, 'public', 'catalog');
const LEONIDAPEDIA_MANIFEST = 'https://leonidapedia.wiki/downloads/index.json';
const KEROSENE_PAGE = 'https://kerosene.gg/research/database/vehicles/';

try {
  process.loadEnvFile?.(join(root, '.env'));
} catch {
  // .env is optional; no credentials are needed for either source.
}

const downloadItemSchema = z.object({
  id: z.string(),
  url: z.string().url(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  bytes: z.number().int().positive(),
  files: z.number().int().positive(),
  rows: z.number().int().positive().nullable(),
  date: z.string(),
  build: z.string(),
  page: z.string().url(),
  contents: z
    .array(z.object({ file: z.string(), rows: z.number().int().nonnegative() }))
    .optional(),
});

const downloadsManifestSchema = z.object({
  name: z.string(),
  build: z.string(),
  generated: z.string(),
  items: z.array(downloadItemSchema),
});

const menuVehicleSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  group: z.string().min(1),
  filter: z.string().nullable().optional(),
  unlock_by: z.string().nullable().optional(),
  unlock_id: z.string().nullable().optional(),
  texture: z.string().min(1),
  award_hash: z.string().min(1),
  class: z.string().min(1),
  standout: z.boolean(),
  how: z.string().nullable().optional(),
  where: z.string().nullable().optional(),
  ratings: z.record(z.string(), z.number()).optional(),
  model: z.string().nullable().optional(),
});

const handlingVehicleSchema = z.object({
  handling: z.string(),
  catalog_ids: z.array(z.string()).optional(),
  summary: z.record(z.string(), z.unknown()).optional(),
});

const kerosenePayloadSchema = z.object({
  id: z.literal('vehicles'),
  columns: z.array(z.object({ key: z.string() })),
  rows: z.array(z.array(z.unknown())).min(327),
});

const normalizedVehicleSchema = z.object({
  id: z.string().min(1),
  providerId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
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
  metadata: z.record(z.string(), z.unknown()),
});

const normalizedCatalogSchema = z.array(normalizedVehicleSchema).min(543);

function assertPathWithin(parent, target) {
  const resolvedParent = resolve(parent);
  const resolvedTarget = resolve(target);
  const rel = relative(resolvedParent, resolvedTarget);
  if (rel === '..' || rel.startsWith(`..${sep}`) || resolvedTarget === resolvedParent) {
    throw new Error(`Refusing unsafe output path: ${resolvedTarget}`);
  }
  return resolvedTarget;
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function imageOutputName(key, bytes) {
  return `${slugify(key)}-${sha256(bytes).slice(0, 12)}.webp`;
}

function slugify(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function parseJsonLines(bytes, schema, expectedRows, name) {
  const text = new TextDecoder().decode(bytes);
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length !== expectedRows) {
    throw new Error(`${name}: expected ${expectedRows} rows, received ${lines.length}.`);
  }
  return lines.map((line, index) => {
    try {
      return schema.parse(JSON.parse(line));
    } catch (error) {
      throw new Error(`${name}: invalid JSONL row ${index + 1}.`, { cause: error });
    }
  });
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else value += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(value);
      value = '';
    } else if (char === '\n') {
      row.push(value.replace(/\r$/, ''));
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = '';
    } else value += char;
  }
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  return rows;
}

async function fetchWithRetry(url, options = {}) {
  const timeoutMs = Number(process.env.VEHICLE_SYNC_TIMEOUT_MS ?? 30000);
  const maxRetries = Number(process.env.VEHICLE_SYNC_MAX_RETRIES ?? 2);
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      if (response.ok) return response;
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === maxRetries) {
        throw new Error(`HTTP ${response.status} ${response.statusText} from ${url}`);
      }
      const retryAfter = Number(response.headers.get('retry-after'));
      await new Promise((done) => setTimeout(done, (retryAfter || 2 ** attempt) * 1000));
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) throw error;
      await new Promise((done) => setTimeout(done, 2 ** attempt * 500));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError;
}

async function downloadAndVerify(item) {
  console.log(`[catalog] Downloading ${item.id} (${Math.round(item.bytes / 1024 / 1024)} MB).`);
  const response = await fetchWithRetry(item.url, { headers: { Accept: 'application/zip' } });
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength !== item.bytes) {
    throw new Error(`${item.id}: expected ${item.bytes} bytes, received ${bytes.byteLength}.`);
  }
  const actual = sha256(bytes);
  if (actual !== item.sha256.toLowerCase()) {
    throw new Error(`${item.id}: SHA-256 mismatch (expected ${item.sha256}, received ${actual}).`);
  }
  return bytes;
}

function safeUnzip(bytes, archiveId) {
  const files = unzipSync(bytes);
  for (const name of Object.keys(files)) {
    const normalized = name.replaceAll('\\', '/');
    if (
      normalized.startsWith('/') ||
      normalized.includes('../') ||
      /^[a-zA-Z]:/.test(normalized) ||
      normalized.includes('\0')
    ) {
      throw new Error(`${archiveId}: unsafe ZIP entry ${name}.`);
    }
  }
  return files;
}

function findContentRows(item, file) {
  const entry = item.contents?.find((content) => content.file === file);
  if (!entry) throw new Error(`${item.id}: manifest does not describe ${file}.`);
  return entry.rows;
}

function toKeroseneRecords(payload) {
  const indexes = Object.fromEntries(payload.columns.map((column, index) => [column.key, index]));
  const read = (row, key) => row[indexes[key]];
  return payload.rows.map((row) => ({
    model: z.string().min(1).parse(read(row, 'name')),
    name: z.string().min(1).parse(read(row, 'label')),
    category: z.string().min(1).parse(read(row, 'category')),
    type: z.enum(['Model', 'Version']).parse(read(row, 'type')),
    baseName: z.string().nullable().parse(read(row, 'base')),
    presets: z.string().nullable().parse(read(row, 'presets')),
    archive: z.string().min(1).parse(read(row, 'archive')),
    joaat: z.string().min(1).parse(read(row, 'joaat')),
    modelKey: z.string().min(1).parse(read(row, 'key')),
  }));
}

async function fetchKerosene() {
  const pageResponse = await fetchWithRetry(KEROSENE_PAGE, { headers: { Accept: 'text/html' } });
  const html = await pageResponse.text();
  const match = html.match(/href=["']([^"']*research-db\/vehicles\.json[^"']*)["']/i);
  const jsonUrl = new URL(match?.[1] ?? '/research-db/vehicles.json', KEROSENE_PAGE).href;
  const response = await fetchWithRetry(jsonUrl, { headers: { Accept: 'application/json' } });
  return {
    url: jsonUrl,
    records: toKeroseneRecords(kerosenePayloadSchema.parse(await response.json())),
  };
}

function technicalSummary(summary) {
  if (!summary) return undefined;
  const keys = [
    'mass_kg',
    'gears_forward',
    'gearbox_max_speed_kmh',
    'gearbox_max_speed_mph',
    'derived_peak_power',
    'fuel_tank_l',
    'brake_force',
  ];
  const result = Object.fromEntries(
    keys.filter((key) => summary[key] != null).map((key) => [key, summary[key]]),
  );
  return Object.keys(result).length ? result : undefined;
}

export function normalizeCatalog({ primaryRows, handlingRows, keroseneRows, pictures }) {
  const handlingByCatalogId = new Map();
  for (const handling of handlingRows) {
    for (const catalogId of handling.catalog_ids ?? [])
      handlingByCatalogId.set(catalogId, handling);
  }

  const vehicles = primaryRows.map((row) => {
    const image = pictures.get(row.id);
    const handling = handlingByCatalogId.get(row.id);
    return {
      id: `leonidapedia:${row.id}`,
      providerId: row.id,
      slug: slugify(row.id),
      name: row.name,
      category: row.class,
      ...(row.standout ? { variant: 'Standout vehicle' } : {}),
      aliases: [row.model, row.texture].filter((value) => typeof value === 'string'),
      ...(image
        ? {
            image: `/catalog/images/${image.outputName}`,
            thumbnail: `/catalog/images/${image.outputName}`,
            imageCredit: 'Game media decoded by LeonidaPedia',
            imageSourceUrl: 'https://leonidapedia.wiki/downloads/images',
          }
        : {}),
      sourceUrl: 'https://leonidapedia.wiki/downloads/game-data#data-vehicles',
      description: row.description,
      metadata: {
        source: 'LeonidaPedia',
        group: row.group,
        filter: row.filter,
        unlockBy: row.unlock_by,
        how: row.how,
        where: row.where,
        ratings: row.ratings,
        model: row.model,
        standout: row.standout,
        technical: technicalSummary(handling?.summary),
      },
    };
  });

  const byExactModel = new Map();
  const byExactName = new Map();
  for (const vehicle of vehicles) {
    const model = vehicle.metadata.model;
    if (typeof model === 'string') byExactModel.set(model.toLowerCase(), vehicle);
    if (!byExactName.has(vehicle.name.toLowerCase()))
      byExactName.set(vehicle.name.toLowerCase(), vehicle);
  }

  const baseRows = keroseneRows.filter((row) => row.type === 'Model');
  const versionRows = keroseneRows.filter((row) => row.type === 'Version');
  const addedBase = [];
  const matchedBase = [];
  for (const row of baseRows) {
    const match = byExactModel.get(row.model.toLowerCase());
    if (match) {
      match.metadata.kerosene = {
        model: row.model,
        category: row.category,
        archive: row.archive,
        joaat: row.joaat,
        modelKey: row.modelKey,
      };
      matchedBase.push(row.model);
      continue;
    }
    const image = pictures.get(row.model);
    const vehicle = {
      id: `kerosene:${row.model}`,
      providerId: row.model,
      slug: slugify(row.model),
      name: row.name,
      category: row.category,
      aliases: [row.model],
      ...(image
        ? {
            image: `/catalog/images/${image.outputName}`,
            thumbnail: `/catalog/images/${image.outputName}`,
            imageCredit: 'Game media decoded by LeonidaPedia',
            imageSourceUrl: 'https://leonidapedia.wiki/downloads/images',
          }
        : {}),
      sourceUrl: KEROSENE_PAGE,
      description: 'Base vehicle model verified against the game model table by Kerosene.',
      metadata: {
        source: 'Kerosene',
        model: row.model,
        rowType: row.type,
        archive: row.archive,
        joaat: row.joaat,
        modelKey: row.modelKey,
      },
    };
    vehicles.push(vehicle);
    byExactModel.set(row.model.toLowerCase(), vehicle);
    byExactName.set(row.name.toLowerCase(), vehicle);
    addedBase.push(row.model);
  }

  const addedVersions = [];
  for (const row of versionRows) {
    if (byExactName.has(row.name.toLowerCase())) continue;
    const base = row.baseName ? byExactName.get(row.baseName.toLowerCase()) : undefined;
    if (!base) continue;
    const stableVariant = `${row.model}-${slugify(row.name)}`;
    vehicles.push({
      id: `kerosene-version:${stableVariant}`,
      providerId: stableVariant,
      slug: slugify(stableVariant),
      name: row.name,
      category: row.category,
      variant: 'Preset version',
      baseVehicleId: base.id,
      aliases: [row.model],
      ...(base.image
        ? {
            image: base.image,
            thumbnail: base.thumbnail,
            imageCredit: base.imageCredit,
            imageSourceUrl: base.imageSourceUrl,
          }
        : {}),
      sourceUrl: KEROSENE_PAGE,
      description: `Verified preset version of ${row.baseName}.`,
      metadata: {
        source: 'Kerosene',
        model: row.model,
        rowType: row.type,
        presets: row.presets,
        archive: row.archive,
        joaat: row.joaat,
        modelKey: row.modelKey,
      },
    });
    addedVersions.push(row.name);
  }

  const ids = new Set();
  for (const vehicle of vehicles) {
    if (ids.has(vehicle.id)) throw new Error(`Duplicate stable vehicle id: ${vehicle.id}.`);
    ids.add(vehicle.id);
  }
  return {
    vehicles: vehicles.sort((a, b) => a.name.localeCompare(b.name, 'en')),
    coverage: {
      referenceBaseModels: baseRows.length,
      matchedBaseModels: matchedBase.length,
      addedBaseModels: addedBase,
      missingBaseModels: baseRows
        .filter((row) => !byExactModel.has(row.model.toLowerCase()))
        .map((row) => row.model),
      referenceVersions: versionRows.length,
      addedVersions,
    },
  };
}

async function atomicJsonWrite(catalogDir, path, value) {
  assertPathWithin(catalogDir, path);
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(temporary, path);
}

async function replaceCatalogDirectory(stagedPath) {
  const target = assertPathWithin(join(root, 'public'), publicCatalogDir);
  const backup = assertPathWithin(join(root, 'public'), `${target}.previous`);
  await rm(backup, { recursive: true, force: true });
  let movedOld = false;
  try {
    await rename(target, backup);
    movedOld = true;
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  try {
    await rename(stagedPath, target);
  } catch (error) {
    if (movedOld) await rename(backup, target);
    throw error;
  }
  if (movedOld) await rm(backup, { recursive: true, force: true });
}

async function validateSnapshot(catalogDir) {
  const [vehiclesRaw, manifestRaw, coverageRaw] = await Promise.all([
    readFile(join(catalogDir, 'vehicles.json'), 'utf8'),
    readFile(join(catalogDir, 'manifest.json'), 'utf8'),
    readFile(join(catalogDir, 'coverage-report.json'), 'utf8'),
  ]);
  const vehicles = normalizedCatalogSchema.parse(JSON.parse(vehiclesRaw));
  const manifest = JSON.parse(manifestRaw);
  const coverage = JSON.parse(coverageRaw);
  if (
    typeof manifest.version !== 'string' ||
    typeof manifest.provider !== 'string' ||
    manifest.count !== vehicles.length ||
    typeof coverage.generatedAt !== 'string' ||
    typeof coverage.gameBuild !== 'string' ||
    coverage.totalCatalogRecords !== vehicles.length ||
    coverage.baseModels?.missing !== 0 ||
    ![
      coverage.schemaVersion,
      coverage.primary?.records,
      coverage.primary?.variants,
      coverage.baseModels?.reference,
      coverage.baseModels?.matched,
      coverage.baseModels?.added,
      coverage.versions?.reference,
      coverage.versions?.added,
      coverage.images?.available,
      coverage.images?.associatedVehicles,
      coverage.images?.vehiclesMissing,
    ].every(Number.isFinite)
  ) {
    throw new Error('Catalog snapshot is incomplete or internally inconsistent.');
  }
  const imageNames = new Set(await readdir(join(catalogDir, 'images')));
  for (const vehicle of vehicles) {
    if (!vehicle.image) continue;
    const prefix = '/catalog/images/';
    if (!vehicle.image.startsWith(prefix) || vehicle.image.slice(prefix.length).includes('/')) {
      throw new Error(`Snapshot contains an invalid image path: ${vehicle.image}.`);
    }
    if (!imageNames.has(vehicle.image.slice(prefix.length))) {
      throw new Error(`Snapshot image is missing: ${vehicle.image}.`);
    }
  }
  return { vehicles, manifest };
}

export async function syncVehicles() {
  const allowFallback =
    process.argv.includes('--allow-snapshot-fallback') ||
    process.env.VEHICLE_ALLOW_SNAPSHOT_FALLBACK === 'true';
  const stageDir = assertPathWithin(
    join(root, 'public'),
    join(root, 'public', `.catalog-${process.pid}`),
  );
  const stagedImages = join(stageDir, 'images');
  const stagedOutputPaths = {
    vehicles: join(stageDir, 'vehicles.json'),
    manifest: join(stageDir, 'manifest.json'),
    coverage: join(stageDir, 'coverage-report.json'),
  };
  await mkdir(join(root, 'public'), { recursive: true });
  await rm(stageDir, { recursive: true, force: true });
  try {
    console.log('[catalog] Fetching LeonidaPedia download manifest.');
    const manifestResponse = await fetchWithRetry(LEONIDAPEDIA_MANIFEST, {
      headers: { Accept: 'application/json' },
    });
    const downloads = downloadsManifestSchema.parse(await manifestResponse.json());
    const dataItem = downloads.items.find((item) => item.id === 'data-vehicles');
    const imagesItem = downloads.items.find((item) => item.id === 'images-vehicles');
    if (!dataItem || !imagesItem) throw new Error('Required LeonidaPedia archive IDs are absent.');
    if (dataItem.build !== imagesItem.build || dataItem.build !== downloads.build) {
      throw new Error('LeonidaPedia data and image archives target different game builds.');
    }

    const [dataZipBytes, imagesZipBytes, kerosene] = await Promise.all([
      downloadAndVerify(dataItem),
      downloadAndVerify(imagesItem),
      fetchKerosene(),
    ]);
    const dataArchive = safeUnzip(dataZipBytes, dataItem.id);
    const imagesArchive = safeUnzip(imagesZipBytes, imagesItem.id);
    const menuBytes = dataArchive['menu_vehicles.jsonl'];
    const handlingBytes = dataArchive['handling.jsonl'];
    const picturesBytes = imagesArchive['pictures.csv'];
    if (!menuBytes || !handlingBytes || !picturesBytes) {
      throw new Error('A required file is missing from the verified archives.');
    }
    const primaryRows = parseJsonLines(
      menuBytes,
      menuVehicleSchema,
      findContentRows(dataItem, 'menu_vehicles.jsonl'),
      'menu_vehicles.jsonl',
    );
    const handlingRows = parseJsonLines(
      handlingBytes,
      handlingVehicleSchema,
      findContentRows(dataItem, 'handling.jsonl'),
      'handling.jsonl',
    );
    const pictureCsv = parseCsv(new TextDecoder().decode(picturesBytes));
    const [headers, ...pictureRows] = pictureCsv;
    if (!headers || headers.join(',') !== 'file,key,name,picture') {
      throw new Error('pictures.csv has an unexpected schema.');
    }
    const expectedPictures = imagesItem.files - 2;
    if (pictureRows.length !== expectedPictures) {
      throw new Error(
        `Expected ${expectedPictures} picture mappings, received ${pictureRows.length}.`,
      );
    }

    await mkdir(stagedImages, { recursive: true });
    const pictures = new Map();
    for (const row of pictureRows) {
      const [file, key, name] = row;
      if (!file || !key || !name || basename(file) !== file || !file.endsWith('.webp')) {
        throw new Error(`Unsafe or invalid picture mapping: ${JSON.stringify(row)}.`);
      }
      const bytes = imagesArchive[file];
      if (!bytes) throw new Error(`pictures.csv references absent ZIP entry ${file}.`);
      const outputName = imageOutputName(key, bytes);
      await writeFile(assertPathWithin(stagedImages, join(stagedImages, outputName)), bytes);
      pictures.set(key, { file, key, name, outputName });
    }

    const keroseneModels = kerosene.records.filter((row) => row.type === 'Model');
    if (keroseneModels.length < 327) {
      throw new Error(
        `Kerosene returned only ${keroseneModels.length} base models; refusing partial data.`,
      );
    }
    const normalized = normalizeCatalog({
      primaryRows,
      handlingRows,
      keroseneRows: kerosene.records,
      pictures,
    });
    const vehicles = normalizedCatalogSchema.parse(normalized.vehicles);
    if (normalized.coverage.missingBaseModels.length > 0) {
      throw new Error(
        `Base model coverage is incomplete: ${normalized.coverage.missingBaseModels.join(', ')}.`,
      );
    }

    const associatedPictureNames = new Set(
      vehicles
        .map((vehicle) => vehicle.image?.split('/').at(-1))
        .filter((value) => typeof value === 'string'),
    );
    const unassociatedPictures = [...pictures.values()]
      .filter((picture) => !associatedPictureNames.has(picture.outputName))
      .map((picture) => picture.key);
    const vehiclesWithoutImages = vehicles
      .filter((vehicle) => !vehicle.image)
      .map((vehicle) => vehicle.id);
    const digest = sha256(new TextEncoder().encode(JSON.stringify(vehicles))).slice(0, 12);
    const generatedAt = new Date().toISOString();
    const coverage = {
      schemaVersion: 1,
      generatedAt,
      gameBuild: downloads.build,
      primary: {
        source: 'LeonidaPedia',
        records: primaryRows.length,
        variants: primaryRows.filter((row) => row.standout).length,
        checksum: dataItem.sha256,
      },
      baseModels: {
        source: 'Kerosene',
        reference: normalized.coverage.referenceBaseModels,
        matched: normalized.coverage.matchedBaseModels,
        added: normalized.coverage.addedBaseModels.length,
        addedIds: normalized.coverage.addedBaseModels,
        missing: normalized.coverage.missingBaseModels.length,
        missingIds: normalized.coverage.missingBaseModels,
      },
      versions: {
        reference: normalized.coverage.referenceVersions,
        added: normalized.coverage.addedVersions.length,
        addedNames: normalized.coverage.addedVersions,
      },
      images: {
        available: pictures.size,
        associatedVehicles: vehicles.length - vehiclesWithoutImages.length,
        vehiclesMissing: vehiclesWithoutImages.length,
        missingVehicleIds: vehiclesWithoutImages,
        unassociated: unassociatedPictures.length,
        unassociatedIds: unassociatedPictures,
        checksum: imagesItem.sha256,
      },
      totalCatalogRecords: vehicles.length,
    };
    const manifest = {
      schemaVersion: 1,
      version: `leonidapedia-${downloads.build}-${downloads.generated}-${digest}`,
      provider: 'LeonidaPedia + Kerosene coverage audit',
      providerId: 'leonidapedia',
      sourceUrl: dataItem.page,
      secondarySourceUrl: KEROSENE_PAGE,
      imageSourceUrl: imagesItem.page,
      attribution: 'Vehicle data and game media: LeonidaPedia; base-model coverage: Kerosene.',
      usage: 'LeonidaPedia publishes the vehicle picture pack for fan sites and guides.',
      updatedAt: generatedAt,
      sourceUpdatedAt: dataItem.date,
      gameBuild: downloads.build,
      count: vehicles.length,
      baseModelCount: normalized.coverage.referenceBaseModels,
      imageCount: pictures.size,
    };

    await Promise.all([
      atomicJsonWrite(stageDir, stagedOutputPaths.vehicles, vehicles),
      atomicJsonWrite(stageDir, stagedOutputPaths.manifest, manifest),
      atomicJsonWrite(stageDir, stagedOutputPaths.coverage, coverage),
    ]);
    await validateSnapshot(stageDir);
    await replaceCatalogDirectory(stageDir);
    console.log(
      `[catalog] ${vehicles.length} records; ${coverage.baseModels.reference}/${coverage.baseModels.reference} base models; ${coverage.images.associatedVehicles} previews.`,
    );
    return manifest;
  } catch (error) {
    await rm(stageDir, { recursive: true, force: true });
    if (process.argv.includes('--if-missing')) {
      try {
        const existing = await validateSnapshot(publicCatalogDir);
        console.log(
          `[catalog] Reusing validated local snapshot (${existing.vehicles.length} vehicles).`,
        );
        return existing.manifest;
      } catch {
        // Continue with the sync error below; there is no usable local snapshot.
      }
    }
    if (allowFallback) {
      try {
        const existing = await validateSnapshot(publicCatalogDir);
        console.warn(
          `[catalog] Sync failed; retaining explicitly allowed validated snapshot (${existing.vehicles.length} vehicles).`,
        );
        return existing.manifest;
      } catch (snapshotError) {
        throw new Error(
          `Sync failed (${error instanceof Error ? error.message : String(error)}) and no valid fallback snapshot exists: ${snapshotError.message}`,
          { cause: snapshotError },
        );
      }
    }
    throw error;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const run = async () => {
    if (process.argv.includes('--if-missing')) {
      try {
        const existing = await validateSnapshot(publicCatalogDir);
        console.log(
          `[catalog] Reusing validated local snapshot (${existing.vehicles.length} vehicles).`,
        );
        return;
      } catch {
        console.log('[catalog] No valid local snapshot found; initializing the catalog.');
      }
    }
    await syncVehicles();
  };
  run().catch((error) => {
    console.error(`[catalog] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
