import { useMemo, useState } from 'react';
import { useAppData } from '../app/AppDataProvider';
import { PageHeader } from '../components/layout/PageHeader';
import { CatalogVehicleCard } from '../components/vehicles/CatalogVehicleCard';
import { EmptyState } from '../components/ui/EmptyState';
import { SearchBar } from '../components/ui/SearchBar';
import { sortVehicles, vehicleMatchesSearch } from '../lib/filters';

export function CatalogPage() {
  const { vehicles, ownedVehicles, settings, t } = useAppData();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [sort, setSort] = useState(settings.catalogSortOrder);
  const ownedModelIds = useMemo(
    () => new Set(ownedVehicles.map((owned) => owned.vehicleId)),
    [ownedVehicles],
  );
  const categories = useMemo(
    () => [...new Set(vehicles.map((vehicle) => vehicle.category))].sort(),
    [vehicles],
  );
  const filtered = useMemo(
    () =>
      sortVehicles(
        vehicles.filter(
          (vehicle) =>
            vehicleMatchesSearch(vehicle, query) &&
            (category === 'all' || vehicle.category === category) &&
            (!ownedOnly || ownedModelIds.has(vehicle.id)),
        ),
        sort,
      ),
    [category, ownedModelIds, ownedOnly, query, sort, vehicles],
  );
  function reset() {
    setQuery('');
    setCategory('all');
    setOwnedOnly(false);
  }
  return (
    <main className="page">
      <PageHeader title={t('catalog')} subtitle={t('results', { count: filtered.length })} />
      <section className="toolbar toolbar--catalog" aria-label={t('filters')}>
        <SearchBar value={query} onChange={setQuery} placeholder={t('search')} />
        <div className="filter-chips filter-chips--scroll" role="group" aria-label={t('category')}>
          <button
            type="button"
            className={category === 'all' ? 'is-active' : ''}
            onClick={() => setCategory('all')}
            aria-pressed={category === 'all'}
          >
            {t('all')}
          </button>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              className={category === item ? 'is-active' : ''}
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="toolbar__row toolbar__row--catalog">
          <label className="check-row check-row--compact">
            <input
              type="checkbox"
              checked={ownedOnly}
              onChange={(event) => setOwnedOnly(event.target.checked)}
            />
            <span>{t('ownedOnly')}</span>
          </label>
          <label className="compact-select compact-select--sort">
            <span>{t('sort')}</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
              <option value="name-asc">{t('nameAsc')}</option>
              <option value="name-desc">{t('nameDesc')}</option>
              <option value="category">{t('byCategory')}</option>
            </select>
          </label>
        </div>
      </section>
      {filtered.length ? (
        <section className="catalog-grid" aria-label={t('catalog')}>
          {filtered.map((vehicle) => (
            <CatalogVehicleCard key={vehicle.id} vehicle={vehicle} />
          ))}
        </section>
      ) : (
        <EmptyState
          icon="funnel-x"
          title={t('noResultsTitle')}
          body={t('noResultsBody')}
          action={
            <button className="button button--secondary" type="button" onClick={reset}>
              {t('resetFilters')}
            </button>
          }
        />
      )}
    </main>
  );
}
