import { describe, expect, it } from 'vitest';
import { garageSchema, ownedVehicleSchema, vehicleSchema } from '../../src/schemas';

describe('data validation', () => {
  it('rejects malformed source data as stable records', () => {
    expect(() => vehicleSchema.parse({ id: '', name: '', aliases: [], metadata: {} })).toThrow();
  });

  it('requires independent UUIDs for owned vehicles', () => {
    expect(() => ownedVehicleSchema.parse({ id: '0', vehicleId: 'model-1' })).toThrow();
  });

  it('rejects zero or negative garage capacity', () => {
    expect(() =>
      garageSchema.parse({
        id: crypto.randomUUID(),
        name: 'Test',
        capacity: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }),
    ).toThrow();
  });
});
