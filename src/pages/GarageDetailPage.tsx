import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppData } from '../app/AppDataProvider';
import { PageHeader } from '../components/layout/PageHeader';
import { OwnedVehicleCard } from '../components/vehicles/OwnedVehicleCard';
import { EmptyState } from '../components/ui/EmptyState';
import { Icon } from '../components/ui/Icon';
import { GarageFormDialog } from '../features/garages/GarageFormDialog';

export function GarageDetailPage() {
  const { garageId } = useParams();
  const { garages, ownedVehicles, updateOwnedVehicle, notify, t } = useAppData();
  const [editing, setEditing] = useState(false);
  const garage = garages.find((item) => item.id === garageId);
  if (!garage)
    return (
      <main className="page">
        <PageHeader title={t('unavailable')} back />
        <EmptyState
          icon="warehouse"
          title={t('unavailable')}
          body={t('noResultsBody')}
          action={
            <Link className="button button--primary" to="/garages">
              {t('garages')}
            </Link>
          }
        />
      </main>
    );
  const assigned = ownedVehicles.filter((owned) => owned.garageId === garage.id);
  return (
    <main className="page">
      <PageHeader
        title={garage.name}
        subtitle={
          garage.capacity
            ? t('occupied', { used: assigned.length, capacity: garage.capacity })
            : t('unlimited', { used: assigned.length })
        }
        back
        actions={
          <button
            className="icon-button"
            type="button"
            onClick={() => setEditing(true)}
            aria-label={t('editGarage')}
          >
            <Icon name="pencil-simple" />
          </button>
        }
      />
      {garage.notes ? <p className="garage-detail-notes">{garage.notes}</p> : null}
      {assigned.length ? (
        <section className="garage-vehicles">
          {assigned.map((owned) => (
            <div className="garage-vehicle-row" key={owned.id}>
              <OwnedVehicleCard owned={owned} />
              <label className="compact-select">
                <span>{t('move')}</span>
                <select
                  value={owned.garageId ?? ''}
                  onChange={(event) =>
                    void updateOwnedVehicle(owned.id, {
                      garageId: event.target.value || undefined,
                    }).catch((error: unknown) =>
                      notify(error instanceof Error ? error.message : t('saveError'), 'error'),
                    )
                  }
                >
                  <option value="">{t('noGarage')}</option>
                  {garages.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ))}
        </section>
      ) : (
        <EmptyState
          icon="car-profile"
          title={t('noGarageVehicles')}
          body={t('emptyGarageBody')}
          action={
            <Link className="button button--primary" to="/catalog">
              {t('browseCatalog')}
            </Link>
          }
        />
      )}
      {editing ? <GarageFormDialog open garage={garage} onClose={() => setEditing(false)} /> : null}
    </main>
  );
}
