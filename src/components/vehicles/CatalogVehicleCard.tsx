import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../../app/AppDataProvider';
import { AddVehicleDialog } from '../../features/collection/AddVehicleDialog';
import type { Vehicle } from '../../types/models';
import { Icon } from '../ui/Icon';
import { VehicleImage } from './VehicleImage';

export function CatalogVehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const { ownedVehicles, t } = useAppData();
  const [addOpen, setAddOpen] = useState(false);
  const ownedCount = ownedVehicles.filter((owned) => owned.vehicleId === vehicle.id).length;
  return (
    <article className="vehicle-card catalog-card">
      <Link
        className="vehicle-card__link"
        to={`/catalog/${encodeURIComponent(vehicle.id)}`}
        aria-label={`${t('viewDetails')}: ${vehicle.name}`}
      >
        <VehicleImage
          vehicle={vehicle}
          unavailableText={t('imageUnavailable')}
          previewUnavailableText={t('previewUnavailable')}
        />
        <div className="vehicle-card__body">
          <div className="vehicle-card__title-row">
            <h2>{vehicle.name}</h2>
            {vehicle.variant ? (
              <span className="variant-dot" title={vehicle.variant}>
                <span className="sr-only">{vehicle.variant}</span>
              </span>
            ) : null}
          </div>
          <p>{vehicle.category}</p>
        </div>
      </Link>
      <button
        className="catalog-card__add"
        type="button"
        onClick={() => setAddOpen(true)}
        aria-label={`${t('add')}: ${vehicle.name}`}
      >
        <Icon name="plus" weight="bold" />
      </button>
      {ownedCount ? (
        <span className="owned-badge">
          <Icon name="check" weight="bold" />
          {ownedCount}
        </span>
      ) : null}
      {addOpen ? (
        <AddVehicleDialog vehicle={vehicle} open onClose={() => setAddOpen(false)} />
      ) : null}
    </article>
  );
}
