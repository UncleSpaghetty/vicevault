import { useMemo, useState } from 'react';
import { useAppData } from '../app/AppDataProvider';
import { PageHeader } from '../components/layout/PageHeader';
import { CatalogVehicleCard } from '../components/vehicles/CatalogVehicleCard';
import { EmptyState } from '../components/ui/EmptyState';
import { Icon } from '../components/ui/Icon';
import { Modal } from '../components/ui/Modal';
import { SearchBar } from '../components/ui/SearchBar';
import { sortVehicles, vehicleMatchesSearch } from '../lib/filters';

export function CatalogPage() {
  const { vehicles, ownedVehicles, settings, t } = useAppData();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [categoryDraft, setCategoryDraft] = useState('all');
  const [categorySearch, setCategorySearch] = useState('');
  const [categorySelectorOpen, setCategorySelectorOpen] = useState(false);
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [sort, setSort] = useState(settings.catalogSortOrder);
  const ownedModelIds = useMemo(
    () => new Set(ownedVehicles.map((owned) => owned.vehicleId)),
    [ownedVehicles],
  );
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const vehicle of vehicles) {
      counts.set(vehicle.category, (counts.get(vehicle.category) ?? 0) + 1);
    }
    return [...counts].sort(([left], [right]) =>
      left.localeCompare(right, undefined, { sensitivity: 'base' }),
    );
  }, [vehicles]);
  const visibleCategories = useMemo(() => {
    const normalizedSearch = categorySearch.trim().toLocaleLowerCase();
    return categoryCounts.filter(([name]) => name.toLocaleLowerCase().includes(normalizedSearch));
  }, [categoryCounts, categorySearch]);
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
  const hasFilters = Boolean(query || category !== 'all' || ownedOnly);
  const selectedCategory = categoryCounts.find(([name]) => name === category);
  function openCategorySelector() {
    setCategoryDraft(category);
    setCategorySearch('');
    setCategorySelectorOpen(true);
  }
  function applyCategory() {
    setCategory(categoryDraft);
    setCategorySelectorOpen(false);
  }
  function resetCategory() {
    setCategory('all');
    setCategoryDraft('all');
    setCategorySelectorOpen(false);
  }
  function reset() {
    setQuery('');
    setCategory('all');
    setCategoryDraft('all');
    setOwnedOnly(false);
  }
  return (
    <main className="page">
      <PageHeader title={t('catalog')} subtitle={t('results', { count: filtered.length })} />
      <section className="toolbar toolbar--catalog" aria-label={t('filters')}>
        <SearchBar value={query} onChange={setQuery} placeholder={t('search')} />
        <button
          className={`category-filter-trigger${category !== 'all' ? ' is-active' : ''}`}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={categorySelectorOpen}
          aria-label={`${t('categoryFilter')}: ${selectedCategory?.[0] ?? t('allCategories')}`}
          onClick={openCategorySelector}
        >
          <Icon name="funnel" />
          <span className="category-filter-trigger__label">
            {selectedCategory?.[0] ?? t('allCategories')}
          </span>
          <Icon className="category-filter-trigger__caret" name="caret-down" />
        </button>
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
      {hasFilters ? (
        <div className="results-heading">
          <span>{t('results', { count: filtered.length })}</span>
          <button type="button" onClick={reset}>
            {t('resetFilters')}
          </button>
        </div>
      ) : null}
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
      <Modal
        open={categorySelectorOpen}
        onClose={() => setCategorySelectorOpen(false)}
        title={t('categoryFilter')}
        sheet
        footer={
          <>
            <button className="button button--ghost" type="button" onClick={resetCategory}>
              {t('clearCategory')}
            </button>
            <span className="category-selector__footer-spacer" />
            <button
              className="button button--secondary"
              type="button"
              onClick={() => setCategorySelectorOpen(false)}
            >
              {t('cancel')}
            </button>
            <button className="button button--primary" type="button" onClick={applyCategory}>
              {t('apply')}
            </button>
          </>
        }
      >
        <div className="category-selector">
          <SearchBar
            value={categorySearch}
            onChange={setCategorySearch}
            placeholder={t('searchCategories')}
          />
          <fieldset className="category-selector__options">
            <legend className="sr-only">{t('category')}</legend>
            <label className="category-selector__option">
              <input
                type="radio"
                name="catalog-category"
                value="all"
                checked={categoryDraft === 'all'}
                onChange={() => setCategoryDraft('all')}
              />
              <span className="category-selector__name">{t('allCategories')}</span>
              <span className="category-selector__count">
                {t('vehicles', { count: vehicles.length })}
              </span>
              {categoryDraft === 'all' ? <Icon name="check" /> : null}
            </label>
            {visibleCategories.map(([name, count]) => (
              <label className="category-selector__option" key={name}>
                <input
                  type="radio"
                  name="catalog-category"
                  value={name}
                  checked={categoryDraft === name}
                  onChange={() => setCategoryDraft(name)}
                />
                <span className="category-selector__name">{name}</span>
                <span className="category-selector__count">{t('vehicles', { count })}</span>
                {categoryDraft === name ? <Icon name="check" /> : null}
              </label>
            ))}
            {visibleCategories.length === 0 ? (
              <p className="category-selector__empty" role="status">
                {t('noCategoriesFound')}
              </p>
            ) : null}
          </fieldset>
        </div>
      </Modal>
    </main>
  );
}
