import type {
  CatalogSortOrder,
  CollectionSortOrder,
  Garage,
  OwnedVehicle,
  Vehicle,
} from '../types/models';

function normalized(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function vehicleMatchesSearch(vehicle: Vehicle, query: string): boolean {
  const needle = normalized(query);
  if (!needle) return true;
  return [vehicle.name, vehicle.manufacturer, vehicle.category, ...vehicle.aliases]
    .filter((value): value is string => Boolean(value))
    .some((value) => normalized(value).includes(needle));
}

export function sortVehicles(vehicles: Vehicle[], order: CatalogSortOrder): Vehicle[] {
  const copy = [...vehicles];
  return copy.sort((left, right) => {
    if (order === 'name-desc') return right.name.localeCompare(left.name, 'en');
    if (order === 'category') {
      return (
        left.category.localeCompare(right.category, 'en') ||
        left.name.localeCompare(right.name, 'en')
      );
    }
    return left.name.localeCompare(right.name, 'en');
  });
}

export function ownedDisplayName(owned: OwnedVehicle, vehicle?: Vehicle): string {
  return owned.customName?.trim() || vehicle?.name || owned.vehicleSnapshot.name;
}

export function sortOwnedVehicles(
  owned: OwnedVehicle[],
  order: CollectionSortOrder,
  catalogById: Map<string, Vehicle>,
): OwnedVehicle[] {
  const copy = [...owned];
  return copy.sort((left, right) => {
    if (order === 'recent') return right.createdAt.localeCompare(left.createdAt);
    const leftName = ownedDisplayName(left, catalogById.get(left.vehicleId));
    const rightName = ownedDisplayName(right, catalogById.get(right.vehicleId));
    return order === 'name-desc'
      ? rightName.localeCompare(leftName)
      : leftName.localeCompare(rightName);
  });
}

export function isGarageFull(
  garage: Garage,
  owned: OwnedVehicle[],
  excludingOwnedVehicleId?: string,
): boolean {
  if (!garage.capacity) return false;
  const occupied = owned.filter(
    (vehicle) => vehicle.garageId === garage.id && vehicle.id !== excludingOwnedVehicleId,
  ).length;
  return occupied >= garage.capacity;
}
