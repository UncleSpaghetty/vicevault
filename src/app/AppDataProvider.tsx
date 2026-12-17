import { useLiveQuery } from 'dexie-react-hooks';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { db, DEFAULT_SETTINGS } from '../db/database';
import { translations, type TranslationKey } from '../i18n/translations';
import type { BackupPayload } from '../lib/backup';
import { loadCatalog } from '../lib/catalog';
import { isGarageFull } from '../lib/filters';
import type {
  CatalogManifest,
  CoverageReport,
  CustomImage,
  Garage,
  GarageInput,
  ImportMode,
  OwnedVehicle,
  OwnedVehicleInput,
  UserSettings,
  Vehicle,
} from '../types/models';

interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppDataContextValue {
  vehicles: Vehicle[];
  catalogById: Map<string, Vehicle>;
  manifest?: CatalogManifest;
  coverage?: CoverageReport;
  ownedVehicles: OwnedVehicle[];
  garages: Garage[];
  customImages: Map<string, CustomImage>;
  settings: UserSettings;
  loading: boolean;
  catalogError?: string;
  storageError?: string;
  retryCatalog: () => void;
  t: (key: TranslationKey, variables?: Record<string, string | number>) => string;
  toasts: ToastMessage[];
  notify: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  addOwnedVehicle: (vehicle: Vehicle, input: OwnedVehicleInput) => Promise<string>;
  updateOwnedVehicle: (id: string, updates: Partial<OwnedVehicleInput>) => Promise<void>;
  deleteOwnedVehicle: (id: string) => Promise<void>;
  addGarage: (input: GarageInput) => Promise<string>;
  updateGarage: (id: string, input: GarageInput) => Promise<void>;
  deleteGarage: (id: string) => Promise<void>;
  updateSettings: (updates: Partial<Omit<UserSettings, 'id' | 'updatedAt'>>) => Promise<void>;
  setCustomImage: (ownedVehicleId: string, blob: Blob) => Promise<void>;
  removeCustomImage: (ownedVehicleId: string) => Promise<void>;
  exportBackup: () => Promise<void>;
  importBackup: (payload: BackupPayload, mode: ImportMode) => Promise<void>;
  resetData: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

function cleanOptional(value: string | undefined): string | undefined {
  const cleaned = value?.trim();
  return cleaned || undefined;
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>>>();
  const [catalogError, setCatalogError] = useState<string>();
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState<string>();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    let active = true;
    loadCatalog()
      .then((payload) => {
        if (active) setCatalog(payload);
      })
      .catch((error: unknown) => {
        if (active) setCatalogError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      active = false;
    };
  }, [catalogAttempt]);

  useEffect(() => {
    let active = true;
    db.open()
      .then(async () => {
        const existing = await db.settings.get('current');
        if (!existing)
          await db.settings.put({ ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() });
        if (active) setStorageReady(true);
      })
      .catch((error: unknown) => {
        if (active) setStorageError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      active = false;
    };
  }, []);

  const ownedVehicleRows = useLiveQuery(() => db.ownedVehicles.toArray());
  const garageRows = useLiveQuery(() => db.garages.orderBy('createdAt').toArray());
  const customImageRows = useLiveQuery(() => db.customImages.toArray());
  const liveSettings = useLiveQuery(() => db.settings.get('current'));
  const ownedVehicles = useMemo(() => ownedVehicleRows ?? [], [ownedVehicleRows]);
  const garages = useMemo(() => garageRows ?? [], [garageRows]);
  const settings = liveSettings ?? DEFAULT_SETTINGS;

  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  const catalogById = useMemo(
    () => new Map((catalog?.vehicles ?? []).map((vehicle) => [vehicle.id, vehicle])),
    [catalog?.vehicles],
  );
  const customImages = useMemo(
    () => new Map((customImageRows ?? []).map((image) => [image.id, image])),
    [customImageRows],
  );

  const t = useCallback(
    (key: TranslationKey, variables: Record<string, string | number> = {}) => {
      let value: string = translations[settings.language][key];
      for (const [variable, replacement] of Object.entries(variables)) {
        value = value.replaceAll(`{${variable}}`, String(replacement));
      }
      return value;
    },
    [settings.language],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4200);
  }, []);

  const assertGarageAvailable = useCallback(
    async (garageId: string | undefined, excludingOwnedVehicleId?: string) => {
      if (!garageId) return;
      const garage = await db.garages.get(garageId);
      if (!garage) throw new Error('The selected garage no longer exists.');
      const owned = await db.ownedVehicles.toArray();
      if (isGarageFull(garage, owned, excludingOwnedVehicleId)) throw new Error(t('garageFull'));
    },
    [t],
  );

  const addOwnedVehicle = useCallback(
    async (vehicle: Vehicle, input: OwnedVehicleInput) => {
      const { ownedVehicleSchema } = await import('../schemas');
      await assertGarageAvailable(input.garageId);
      const now = new Date().toISOString();
      const record = ownedVehicleSchema.parse({
        id: crypto.randomUUID(),
        vehicleId: vehicle.id,
        vehicleSnapshot: {
          name: vehicle.name,
          category: vehicle.category,
          ...(vehicle.image ? { image: vehicle.image } : {}),
        },
        character: input.character,
        garageId: input.garageId,
        customName: cleanOptional(input.customName),
        color: cleanOptional(input.color),
        plate: cleanOptional(input.plate),
        notes: cleanOptional(input.notes),
        favorite: input.favorite ?? false,
        createdAt: now,
        updatedAt: now,
      });
      await db.ownedVehicles.add(record);
      return record.id;
    },
    [assertGarageAvailable],
  );

  const updateOwnedVehicle = useCallback(
    async (id: string, updates: Partial<OwnedVehicleInput>) => {
      const { ownedVehicleSchema } = await import('../schemas');
      const existing = await db.ownedVehicles.get(id);
      if (!existing) throw new Error('Owned vehicle not found.');
      if ('garageId' in updates) await assertGarageAvailable(updates.garageId, id);
      const updated = ownedVehicleSchema.parse({
        ...existing,
        ...updates,
        customName: cleanOptional(updates.customName ?? existing.customName),
        color: cleanOptional(updates.color ?? existing.color),
        plate: cleanOptional(updates.plate ?? existing.plate),
        notes: cleanOptional(updates.notes ?? existing.notes),
        updatedAt: new Date().toISOString(),
      });
      await db.ownedVehicles.put(updated);
    },
    [assertGarageAvailable],
  );

  const deleteOwnedVehicle = useCallback(async (id: string) => {
    await db.transaction('rw', db.ownedVehicles, db.customImages, async () => {
      const existing = await db.ownedVehicles.get(id);
      if (existing?.customImageId) await db.customImages.delete(existing.customImageId);
      await db.ownedVehicles.delete(id);
    });
  }, []);

  const addGarage = useCallback(async (input: GarageInput) => {
    const { garageSchema } = await import('../schemas');
    const now = new Date().toISOString();
    const garage = garageSchema.parse({
      id: crypto.randomUUID(),
      name: input.name.trim(),
      capacity: input.capacity,
      notes: cleanOptional(input.notes),
      createdAt: now,
      updatedAt: now,
    });
    await db.garages.add(garage);
    return garage.id;
  }, []);

  const updateGarage = useCallback(async (id: string, input: GarageInput) => {
    const { garageSchema } = await import('../schemas');
    const existing = await db.garages.get(id);
    if (!existing) throw new Error('Garage not found.');
    const occupied = await db.ownedVehicles.where('garageId').equals(id).count();
    if (input.capacity && input.capacity < occupied) {
      throw new Error(`Capacity cannot be lower than the ${occupied} assigned vehicles.`);
    }
    await db.garages.put(
      garageSchema.parse({
        ...existing,
        name: input.name.trim(),
        capacity: input.capacity,
        notes: cleanOptional(input.notes),
        updatedAt: new Date().toISOString(),
      }),
    );
  }, []);

  const deleteGarage = useCallback(async (id: string) => {
    await db.transaction('rw', db.garages, db.ownedVehicles, async () => {
      await db.ownedVehicles.where('garageId').equals(id).modify({
        garageId: undefined,
        updatedAt: new Date().toISOString(),
      });
      await db.garages.delete(id);
    });
  }, []);

  const updateSettings = useCallback(
    async (updates: Partial<Omit<UserSettings, 'id' | 'updatedAt'>>) => {
      await db.settings.put({
        ...settings,
        ...updates,
        id: 'current',
        updatedAt: new Date().toISOString(),
      });
    },
    [settings],
  );

  const setCustomImage = useCallback(async (ownedVehicleId: string, blob: Blob) => {
    const bytes = await blob.arrayBuffer();
    await db.transaction('rw', db.customImages, db.ownedVehicles, async () => {
      const owned = await db.ownedVehicles.get(ownedVehicleId);
      if (!owned) throw new Error('Owned vehicle not found.');
      const id = crypto.randomUUID();
      await db.customImages.put({
        id,
        blob: bytes,
        mimeType: blob.type || 'image/webp',
        size: blob.size,
        createdAt: new Date().toISOString(),
      });
      await db.ownedVehicles.update(ownedVehicleId, {
        customImageId: id,
        updatedAt: new Date().toISOString(),
      });
      if (owned.customImageId) await db.customImages.delete(owned.customImageId);
    });
  }, []);

  const removeCustomImage = useCallback(async (ownedVehicleId: string) => {
    await db.transaction('rw', db.customImages, db.ownedVehicles, async () => {
      const owned = await db.ownedVehicles.get(ownedVehicleId);
      if (!owned?.customImageId) return;
      await db.ownedVehicles.update(ownedVehicleId, {
        customImageId: undefined,
        updatedAt: new Date().toISOString(),
      });
      await db.customImages.delete(owned.customImageId);
    });
  }, []);

  const exportBackup = useCallback(async () => {
    const { createBackup, downloadBackup } = await import('../lib/backup');
    downloadBackup(await createBackup());
  }, []);

  const importBackup = useCallback(async (payload: BackupPayload, mode: ImportMode) => {
    const { importBackup: importBackupData } = await import('../lib/backup');
    await importBackupData(payload, mode);
  }, []);

  const resetData = useCallback(async () => {
    await db.transaction(
      'rw',
      db.ownedVehicles,
      db.garages,
      db.customImages,
      db.settings,
      async () => {
        await Promise.all([db.ownedVehicles.clear(), db.garages.clear(), db.customImages.clear()]);
        await db.settings.put({ ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() });
      },
    );
  }, []);

  const value = useMemo<AppDataContextValue>(
    () => ({
      vehicles: catalog?.vehicles ?? [],
      catalogById,
      manifest: catalog?.manifest,
      coverage: catalog?.coverage,
      ownedVehicles,
      garages,
      customImages,
      settings,
      loading:
        (!catalog && !catalogError) ||
        (!storageReady && !storageError) ||
        ownedVehicleRows === undefined ||
        garageRows === undefined ||
        customImageRows === undefined ||
        liveSettings === undefined,
      catalogError,
      storageError,
      retryCatalog: () => {
        setCatalogError(undefined);
        setCatalog(undefined);
        setCatalogAttempt((attempt) => attempt + 1);
      },
      t,
      toasts,
      notify,
      dismissToast,
      addOwnedVehicle,
      updateOwnedVehicle,
      deleteOwnedVehicle,
      addGarage,
      updateGarage,
      deleteGarage,
      updateSettings,
      setCustomImage,
      removeCustomImage,
      exportBackup,
      importBackup,
      resetData,
    }),
    [
      catalog,
      catalogById,
      ownedVehicleRows,
      garageRows,
      ownedVehicles,
      garages,
      customImageRows,
      customImages,
      settings,
      liveSettings,
      catalogError,
      storageReady,
      storageError,
      t,
      toasts,
      notify,
      dismissToast,
      addOwnedVehicle,
      updateOwnedVehicle,
      deleteOwnedVehicle,
      addGarage,
      updateGarage,
      deleteGarage,
      updateSettings,
      setCustomImage,
      removeCustomImage,
      exportBackup,
      importBackup,
      resetData,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData must be used inside AppDataProvider.');
  return value;
}
