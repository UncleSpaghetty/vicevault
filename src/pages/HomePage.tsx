import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../app/AppDataProvider';
import { PageHeader } from '../components/layout/PageHeader';
import { OwnedVehicleCard } from '../components/vehicles/OwnedVehicleCard';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Icon } from '../components/ui/Icon';
import { SearchBar } from '../components/ui/SearchBar';
import { ownedDisplayName, sortOwnedVehicles } from '../lib/filters';

type OwnerFilter = 'all' | 'jason' | 'lucia';

export function HomePage() {
  const { ownedVehicles, catalogById, garages, settings, updateSettings, t } = useAppData();
  const [query, setQuery] = useState('');
  const [owner, setOwner] = useState<OwnerFilter>('all');
  const [garageId, setGarageId] = useState('all');
  const [category, setCategory] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState(settings.collectionSortOrder);

  const categories = useMemo(
    () =>
      [
        ...new Set(
          ownedVehicles.map(
            (owned) => catalogById.get(owned.vehicleId)?.category ?? owned.vehicleSnapshot.category,
          ),
        ),
      ].sort(),
    [catalogById, ownedVehicles],
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sortOwnedVehicles(
      ownedVehicles.filter((owned) => {
        const vehicle = catalogById.get(owned.vehicleId);
        const name = ownedDisplayName(owned, vehicle).toLowerCase();
        const original = (vehicle?.name ?? owned.vehicleSnapshot.name).toLowerCase();
        const vehicleCategory = vehicle?.category ?? owned.vehicleSnapshot.category;
        return (
          (!needle ||
            name.includes(needle) ||
            original.includes(needle) ||
            owned.plate?.toLowerCase().includes(needle)) &&
          (owner === 'all' || owned.character === owner) &&
          (garageId === 'all' ||
            (garageId === 'none' ? !owned.garageId : owned.garageId === garageId)) &&
          (category === 'all' || vehicleCategory === category) &&
          (!favoritesOnly || owned.favorite)
        );
      }),
      sort,
      catalogById,
    );
  }, [catalogById, category, favoritesOnly, garageId, ownedVehicles, owner, query, sort]);
  const hasFilters = Boolean(
    query || owner !== 'all' || garageId !== 'all' || category !== 'all' || favoritesOnly,
  );

  function resetFilters() {
    setQuery('');
    setOwner('all');
    setGarageId('all');
    setCategory('all');
    setFavoritesOnly(false);
  }

  return (
    <main className="page">
      <PageHeader
        title={t('myGarage')}
        subtitle={t('vehicles', { count: ownedVehicles.length })}
        actions={
          <div className="page-header__button-group">
            <Link className="icon-button" to="/garages" aria-label={t('garages')}>
              <Icon name="warehouse" />
            </Link>
            <div className="view-toggle" aria-label={t('collectionViewLabel')}>
              <button
                type="button"
                className={settings.collectionViewMode === 'list' ? 'is-active' : ''}
                onClick={() => void updateSettings({ collectionViewMode: 'list' })}
                aria-label={t('viewList')}
                aria-pressed={settings.collectionViewMode === 'list'}
              >
                <Icon name="list" />
              </button>
              <button
                type="button"
                className={settings.collectionViewMode === 'grid' ? 'is-active' : ''}
                onClick={() => void updateSettings({ collectionViewMode: 'grid' })}
                aria-label={t('viewGrid')}
                aria-pressed={settings.collectionViewMode === 'grid'}
              >
                <Icon name="squares-four" />
              </button>
            </div>
          </div>
        }
      />

      {ownedVehicles.length ? (
        <>
          <section className="toolbar" aria-label={t('filters')}>
            <SearchBar value={query} onChange={setQuery} placeholder={t('searchCollection')} />
            <div className="filter-chips" role="group" aria-label={t('owner')}>
              {(['all', 'jason', 'lucia'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={owner === value ? 'is-active' : ''}
                  onClick={() => setOwner(value)}
                  aria-pressed={owner === value}
                >
                  {value === 'all' ? t('all') : value === 'jason' ? 'Jason' : 'Lucia'}
                </button>
              ))}
              <button
                type="button"
                className={favoritesOnly ? 'is-active' : ''}
                onClick={() => setFavoritesOnly((current) => !current)}
                aria-pressed={favoritesOnly}
              >
                <Icon name="heart" weight={favoritesOnly ? 'fill' : 'regular'} />
                {t('favorites')}
              </button>
            </div>
            <div className="toolbar__row">
              <label className="compact-select">
                <span>{t('garage')}</span>
                <select value={garageId} onChange={(event) => setGarageId(event.target.value)}>
                  <option value="all">{t('all')}</option>
                  <option value="none">{t('noGarage')}</option>
                  {garages.map((garage) => (
                    <option key={garage.id} value={garage.id}>
                      {garage.name}
                    </option>
                  ))}
                </select>
              </label>
              {categories.length > 1 ? (
                <label className="compact-select">
                  <span>{t('category')}</span>
                  <select value={category} onChange={(event) => setCategory(event.target.value)}>
                    <option value="all">{t('all')}</option>
                    {categories.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="compact-select compact-select--sort">
                <span>{t('sort')}</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as typeof sort)}
                >
                  <option value="recent">{t('newest')}</option>
                  <option value="name-asc">{t('nameAsc')}</option>
                  <option value="name-desc">{t('nameDesc')}</option>
                </select>
              </label>
            </div>
          </section>

          <div className="results-heading">
            <span>{t('results', { count: filtered.length })}</span>
            {hasFilters ? (
              <button type="button" onClick={resetFilters}>
                {t('resetFilters')}
              </button>
            ) : null}
          </div>
          {filtered.length ? (
            <section
              className={settings.collectionViewMode === 'grid' ? 'owned-grid' : 'owned-list'}
              aria-label={t('myGarage')}
            >
              {filtered.map((owned) => (
                <OwnedVehicleCard
                  key={owned.id}
                  owned={owned}
                  compact={settings.collectionViewMode === 'grid'}
                />
              ))}
            </section>
          ) : (
            <EmptyState
              icon="funnel-x"
              title={t('noResultsTitle')}
              body={t('noResultsBody')}
              action={
                <Button variant="secondary" onClick={resetFilters}>
                  {t('resetFilters')}
                </Button>
              }
            />
          )}
        </>
      ) : (
        <EmptyState
          icon="garage"
          title={t('emptyGarageTitle')}
          body={t('emptyGarageBody')}
          action={
            <Link className="button button--primary" to="/catalog">
              <Icon name="magnifying-glass" />
              {t('browseCatalog')}
            </Link>
          }
        />
      )}
    </main>
  );
}
