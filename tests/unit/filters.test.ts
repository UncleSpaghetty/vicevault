import { describe, expect, it } from 'vitest';
import {
  isGarageFull,
  sortOwnedVehicles,
  sortVehicles,
  vehicleMatchesSearch,
} from '../../src/lib/filters';
import type { Garage, OwnedVehicle, Vehicle } from '../../src/types/models';

const vehicle = (overrides: Partial<Vehicle> = {}): Vehicle => ({
  id: 'leonidapedia:comet7',
  providerId: 'comet7',
  slug: 'comet7',
  name: 'Pfister Comet S2',
  category: 'Sports',
  aliases: ['comet7', 'GRID_SML_L_VEH_COMET7'],
  sourceUrl: 'https://example.com',
  metadata: {},
  ...overrides,
});

const owned = (overrides: Partial<OwnedVehicle> = {}): OwnedVehicle => ({
  id: crypto.randomUUID(),
  vehicleId: 'leonidapedia:comet7',
  vehicleSnapshot: { name: 'Pfister Comet S2', category: 'Sports' },
  character: 'jason',
  favorite: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

describe('catalog search and sorting', () => {
  it('searches names, categories, manufacturers and aliases without accents or case', () => {
    const record = vehicle({ manufacturer: 'Pfister', aliases: ['Còmet'] });
    expect(vehicleMatchesSearch(record, 'PFISTER')).toBe(true);
    expect(vehicleMatchesSearch(record, 'comet')).toBe(true);
    expect(vehicleMatchesSearch(record, 'sports')).toBe(true);
    expect(vehicleMatchesSearch(record, 'boat')).toBe(false);
  });

  it('sorts without mutating source arrays', () => {
    const input = [vehicle({ name: 'Zorrusso' }), vehicle({ id: '2', name: 'Akane' })];
    expect(sortVehicles(input, 'name-asc').map((item) => item.name)).toEqual(['Akane', 'Zorrusso']);
    expect(input[0]?.name).toBe('Zorrusso');
  });

  it('sorts owned instances independently from model ids', () => {
    const records = [
      owned({ customName: 'Weekend car' }),
      owned({ id: crypto.randomUUID(), customName: 'A daily' }),
    ];
    const sorted = sortOwnedVehicles(records, 'name-asc', new Map([[vehicle().id, vehicle()]]));
    expect(sorted.map((item) => item.customName)).toEqual(['A daily', 'Weekend car']);
  });
});

describe('garage capacity', () => {
  const garage: Garage = {
    id: crypto.randomUUID(),
    name: 'Ocean View',
    capacity: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  it('blocks a new vehicle when full but permits editing the current occupant', () => {
    const occupant = owned({ garageId: garage.id });
    expect(isGarageFull(garage, [occupant])).toBe(true);
    expect(isGarageFull(garage, [occupant], occupant.id)).toBe(false);
  });
});
