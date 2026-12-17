export type Character = 'jason' | 'lucia';
export type Language = 'en' | 'it';
export type CollectionViewMode = 'list' | 'grid';
export type CollectionSortOrder = 'recent' | 'name-asc' | 'name-desc';
export type CatalogSortOrder = 'name-asc' | 'name-desc' | 'category';

export interface Vehicle {
  id: string;
  providerId: string;
  slug: string;
  name: string;
  manufacturer?: string;
  category: string;
  variant?: string;
  baseVehicleId?: string;
  aliases: string[];
  image?: string;
  thumbnail?: string;
  imageCredit?: string;
  imageSourceUrl?: string;
  sourceUrl: string;
  description?: string;
  registrationCost?: number;
  realWorldReference?: string;
  metadata: Record<string, unknown>;
}

export interface VehicleSnapshot {
  name: string;
  category: string;
  image?: string;
}

export interface OwnedVehicle {
  id: string;
  vehicleId: string;
  vehicleSnapshot: VehicleSnapshot;
  character: Character;
  garageId?: string;
  customName?: string;
  color?: string;
  plate?: string;
  notes?: string;
  favorite: boolean;
  customImageId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Garage {
  id: string;
  name: string;
  capacity?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomImage {
  id: string;
  /** ArrayBuffer is used for WebKit-safe IndexedDB persistence; Blob remains for v1 data. */
  blob: Blob | ArrayBuffer;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface UserSettings {
  id: 'current';
  language: Language;
  collectionViewMode: CollectionViewMode;
  collectionSortOrder: CollectionSortOrder;
  catalogSortOrder: CatalogSortOrder;
  updatedAt: string;
}

export interface CatalogManifest {
  schemaVersion: number;
  version: string;
  provider: string;
  providerId: string;
  sourceUrl: string;
  secondarySourceUrl: string;
  imageSourceUrl: string;
  attribution: string;
  usage: string;
  updatedAt: string;
  sourceUpdatedAt: string;
  gameBuild: string;
  count: number;
  baseModelCount: number;
  imageCount: number;
}

export interface CoverageReport {
  schemaVersion: number;
  generatedAt: string;
  gameBuild: string;
  primary: { records: number; variants: number };
  baseModels: { reference: number; matched: number; added: number; missing: number };
  versions: { reference: number; added: number };
  images: { available: number; associatedVehicles: number; vehiclesMissing: number };
  totalCatalogRecords: number;
}

export interface OwnedVehicleInput {
  character: Character;
  garageId?: string;
  customName?: string;
  color?: string;
  plate?: string;
  notes?: string;
  favorite?: boolean;
}

export interface GarageInput {
  name: string;
  capacity?: number;
  notes?: string;
}

export type ImportMode = 'merge' | 'replace';

export interface ImportPreview {
  ownedVehicles: number;
  garages: number;
  customImages: number;
  exportedAt: string;
  formatVersion: number;
}
