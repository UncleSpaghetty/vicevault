import { describe, expect, it } from 'vitest';
import { imageOutputName, normalizeCatalog } from '../../scripts/sync-vehicles.mjs';

describe('catalog asset naming', () => {
  it('uses stable content-versioned image paths', () => {
    const first = new Uint8Array([1, 2, 3]);
    const updated = new Uint8Array([1, 2, 4]);
    expect(imageOutputName('My Vehicle', first)).toBe(imageOutputName('My Vehicle', first));
    expect(imageOutputName('My Vehicle', first)).not.toBe(imageOutputName('My Vehicle', updated));
    expect(imageOutputName('My Vehicle', first)).toMatch(/^my-vehicle-[a-f0-9]{12}\.webp$/);
  });
});

describe('catalog normalization', () => {
  it('uses stable provider ids, preserves variants and fills exact Kerosene model gaps', () => {
    const result = normalizeCatalog({
      primaryRows: [
        {
          id: 'akane',
          name: 'Declasse Akane',
          description: 'Compact coupe.',
          group: 'Cars',
          filter: 'Coupes',
          texture: 'GRID_AKANE',
          award_hash: '1234',
          class: 'Coupes',
          standout: false,
          model: 'akane',
        },
        {
          id: 'special-akane',
          name: 'Special Akane',
          description: 'A one-off vehicle.',
          group: 'Cars',
          filter: 'Coupes',
          texture: 'GRID_SPECIAL',
          award_hash: '5678',
          class: 'Coupes',
          standout: true,
          model: null,
        },
      ],
      handlingRows: [],
      keroseneRows: [
        {
          model: 'akane',
          name: 'Akane',
          category: 'Coupes',
          type: 'Model',
          baseName: null,
          presets: null,
          archive: 'cars',
          joaat: '0x1',
          modelKey: '0x2',
        },
        {
          model: 'missingcar',
          name: 'Missing Car',
          category: 'Sports',
          type: 'Model',
          baseName: null,
          presets: null,
          archive: 'cars',
          joaat: '0x3',
          modelKey: '0x4',
        },
      ],
      pictures: new Map([['akane', { outputName: 'akane.webp' }]]),
    });
    expect(result.vehicles.map((vehicle) => vehicle.id)).toContain('leonidapedia:akane');
    expect(result.vehicles.map((vehicle) => vehicle.id)).toContain('kerosene:missingcar');
    expect(
      result.vehicles.find((vehicle) => vehicle.id === 'leonidapedia:special-akane')?.variant,
    ).toBe('Standout vehicle');
    expect(result.coverage.missingBaseModels).toEqual([]);
  });
});
