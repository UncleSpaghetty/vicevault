import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../../app/AppDataProvider';
import { ownedDisplayName } from '../../lib/filters';
import type { OwnedVehicle } from '../../types/models';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Icon } from '../ui/Icon';
import { VehicleImage } from './VehicleImage';

export function OwnedVehicleCard({
  owned,
  compact = false,
}: {
  owned: OwnedVehicle;
  compact?: boolean;
}) {
  const { catalogById, garages, customImages, updateOwnedVehicle, deleteOwnedVehicle, notify, t } =
    useAppData();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const vehicle = catalogById.get(owned.vehicleId);
  const garage = garages.find((item) => item.id === owned.garageId);
  const customImage = owned.customImageId ? customImages.get(owned.customImageId) : undefined;
  const displayName = ownedDisplayName(owned, vehicle);

  async function remove() {
    setDeleting(true);
    try {
      await deleteOwnedVehicle(owned.id);
      setConfirmDelete(false);
    } catch {
      notify(t('saveError'), 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <article className={`vehicle-card owned-card ${compact ? 'owned-card--compact' : ''}`}>
      <Link className="owned-card__main" to={`/collection/${owned.id}`}>
        <VehicleImage
          vehicle={vehicle}
          fallbackName={owned.vehicleSnapshot.name}
          fallbackCategory={owned.vehicleSnapshot.category}
          customImage={customImage}
          unavailableText={t('imageUnavailable')}
          previewUnavailableText={t('previewUnavailable')}
        />
        <div className="vehicle-card__body">
          <div className="vehicle-card__title-row">
            <h2>{displayName}</h2>
            {owned.favorite ? <Icon name="heart" weight="fill" className="favorite-icon" /> : null}
          </div>
          {owned.customName ? (
            <p className="owned-card__original">{vehicle?.name ?? owned.vehicleSnapshot.name}</p>
          ) : null}
          <p>{vehicle?.category ?? owned.vehicleSnapshot.category}</p>
          <div className="owned-card__metadata">
            <span>
              <Icon name="user" />
              {owned.character === 'jason' ? 'Jason' : 'Lucia'}
            </span>
            <span>
              <Icon name="warehouse" />
              {garage?.name ?? t('noGarage')}
            </span>
          </div>
        </div>
      </Link>
      <details className="context-menu">
        <summary aria-label={t('menu')}>
          <Icon name="dots-three" weight="bold" />
        </summary>
        <div className="context-menu__popover">
          <Link to={`/collection/${owned.id}`}>
            <Icon name="pencil-simple" />
            {t('edit')}
          </Link>
          <button
            type="button"
            onClick={() => void updateOwnedVehicle(owned.id, { favorite: !owned.favorite })}
          >
            <Icon name={owned.favorite ? 'heart-break' : 'heart'} />
            {t('favorite')}
          </button>
          <button
            type="button"
            onClick={() =>
              void updateOwnedVehicle(owned.id, {
                character: owned.character === 'jason' ? 'lucia' : 'jason',
              })
            }
          >
            <Icon name="arrows-left-right" />
            {owned.character === 'jason' ? 'Lucia' : 'Jason'}
          </button>
          <button className="is-danger" type="button" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" />
            {t('remove')}
          </button>
        </div>
      </details>
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        title={t('remove')}
        message={t('confirmVehicleDelete')}
        confirmLabel={t('remove')}
        cancelLabel={t('cancel')}
        destructive
        busy={deleting}
      />
    </article>
  );
}
