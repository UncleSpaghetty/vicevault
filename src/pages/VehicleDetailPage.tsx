import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAppData } from '../app/AppDataProvider';
import { PageHeader } from '../components/layout/PageHeader';
import { VehicleImage } from '../components/vehicles/VehicleImage';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { AddVehicleDialog } from '../features/collection/AddVehicleDialog';

function objectRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function formatTechnical(key: string, value: unknown): string {
  if (typeof value !== 'number' && typeof value !== 'string') return String(value);
  const labels: Record<string, [string, string]> = {
    mass_kg: ['Mass', 'kg'],
    gears_forward: ['Gears', ''],
    gearbox_max_speed_kmh: ['Gearbox limit', 'km/h'],
    gearbox_max_speed_mph: ['Gearbox limit', 'mph'],
    derived_peak_power: ['Derived power', ''],
    fuel_tank_l: ['Fuel tank', 'L'],
    brake_force: ['Brake force', ''],
  };
  const [, unit] = labels[key] ?? [key, ''];
  return `${typeof value === 'number' ? Math.round(value * 10) / 10 : value}${unit ? ` ${unit}` : ''}`;
}

export function VehicleDetailPage() {
  const { vehicleId } = useParams();
  const { catalogById, ownedVehicles, t } = useAppData();
  const [addOpen, setAddOpen] = useState(false);
  const vehicle = vehicleId ? catalogById.get(vehicleId) : undefined;
  if (!vehicle) {
    return (
      <main className="page">
        <PageHeader title={t('unavailable')} back />
        <div className="empty-state">
          <Icon name="car-profile" />
          <h2>{t('noResultsTitle')}</h2>
          <Link className="button button--primary" to="/catalog">
            {t('browseCatalog')}
          </Link>
        </div>
      </main>
    );
  }
  const ratings = objectRecord(vehicle.metadata.ratings);
  const technical = objectRecord(vehicle.metadata.technical);
  const ownedCount = ownedVehicles.filter((owned) => owned.vehicleId === vehicle.id).length;
  return (
    <main className="page detail-page">
      <PageHeader
        title={t('viewDetails')}
        back
        actions={
          ownedCount ? (
            <span className="count-pill">
              <Icon name="garage" />
              {ownedCount}
            </span>
          ) : undefined
        }
      />
      <section className="vehicle-hero">
        <VehicleImage
          vehicle={vehicle}
          unavailableText={t('imageUnavailable')}
          previewUnavailableText={t('previewUnavailable')}
          eager
        />
        {vehicle.imageCredit ? (
          <a
            href={vehicle.imageSourceUrl}
            target="_blank"
            rel="noreferrer"
            className="image-credit"
          >
            {vehicle.imageCredit}
          </a>
        ) : null}
      </section>
      <section className="detail-card detail-card--identity">
        <div>
          <p className="eyebrow">{vehicle.category}</p>
          <h1>{vehicle.name}</h1>
          {vehicle.variant ? <span className="chip chip--accent">{vehicle.variant}</span> : null}
        </div>
        <p className="detail-description">{vehicle.description}</p>
      </section>
      {ratings && Object.keys(ratings).length ? (
        <section className="detail-card">
          <h2>{t('ratings')}</h2>
          <div className="rating-grid">
            {Object.entries(ratings).map(([label, value]) =>
              typeof value === 'number' ? (
                <div key={label}>
                  <div className="rating-grid__label">
                    <span>{label}</span>
                    <b>{value.toFixed(1)}</b>
                  </div>
                  <div className="rating-bar">
                    <span style={{ width: `${Math.min(100, value * 10)}%` }} />
                  </div>
                </div>
              ) : null,
            )}
          </div>
        </section>
      ) : null}
      {technical && Object.keys(technical).length ? (
        <section className="detail-card">
          <h2>{t('technical')}</h2>
          <dl className="spec-grid">
            {Object.entries(technical).map(([key, value]) => (
              <div key={key}>
                <dt>{key.replaceAll('_', ' ')}</dt>
                <dd>{formatTechnical(key, value)}</dd>
              </div>
            ))}
          </dl>
          <p className="data-note">{t('gearboxNote')}</p>
        </section>
      ) : null}
      <section className="detail-card detail-source">
        <div>
          <span>{t('source')}</span>
          <strong>{String(vehicle.metadata.source ?? 'LeonidaPedia')}</strong>
        </div>
        <a href={vehicle.sourceUrl} target="_blank" rel="noreferrer">
          <Icon name="arrow-square-out" />
          {t('openSource')}
        </a>
      </section>
      <div className="sticky-cta">
        <Button icon="plus" onClick={() => setAddOpen(true)}>
          {t('addToGarage')}
        </Button>
      </div>
      {addOpen ? (
        <AddVehicleDialog vehicle={vehicle} open onClose={() => setAddOpen(false)} />
      ) : null}
    </main>
  );
}
