import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppData } from '../app/AppDataProvider';
import { PageHeader } from '../components/layout/PageHeader';
import { VehicleImage } from '../components/vehicles/VehicleImage';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Icon } from '../components/ui/Icon';
import { prepareCustomImage } from '../lib/images';
import type { Character } from '../types/models';

export function OwnedVehicleDetailPage() {
  const { ownedVehicleId } = useParams();
  const navigate = useNavigate();
  const {
    ownedVehicles,
    catalogById,
    garages,
    customImages,
    updateOwnedVehicle,
    deleteOwnedVehicle,
    setCustomImage,
    removeCustomImage,
    notify,
    t,
  } = useAppData();
  const owned = ownedVehicles.find((vehicle) => vehicle.id === ownedVehicleId);
  const vehicle = owned ? catalogById.get(owned.vehicleId) : undefined;
  const customImage = owned?.customImageId ? customImages.get(owned.customImageId) : undefined;
  const [character, setCharacter] = useState<Character>(owned?.character ?? 'jason');
  const [garageId, setGarageId] = useState(owned?.garageId ?? '');
  const [customName, setCustomName] = useState(owned?.customName ?? '');
  const [color, setColor] = useState(owned?.color ?? '');
  const [plate, setPlate] = useState(owned?.plate ?? '');
  const [notes, setNotes] = useState(owned?.notes ?? '');
  const [favorite, setFavorite] = useState(owned?.favorite ?? false);
  const [photo, setPhoto] = useState<File>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!owned) {
    return (
      <main className="page">
        <PageHeader title={t('unavailable')} back />
        <div className="empty-state">
          <Icon name="warning-circle" />
          <h2>{t('noResultsTitle')}</h2>
          <Link className="button button--primary" to="/">
            {t('goHome')}
          </Link>
        </div>
      </main>
    );
  }
  const selectedOwned = owned;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(undefined);
    try {
      await updateOwnedVehicle(selectedOwned.id, {
        character,
        garageId: garageId || undefined,
        customName,
        color,
        plate,
        notes,
        favorite,
      });
      if (photo) {
        await setCustomImage(selectedOwned.id, await prepareCustomImage(photo));
        setPhoto(undefined);
      }
      notify(t('saved'), 'success');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t('saveError'));
    } finally {
      setSaving(false);
    }
  }

  async function removeVehicle() {
    setDeleting(true);
    try {
      await deleteOwnedVehicle(selectedOwned.id);
      navigate('/');
    } catch {
      notify(t('saveError'), 'error');
      setDeleting(false);
    }
  }

  return (
    <main className="page detail-page owned-detail-page">
      <PageHeader
        title={t('ownedVehicle')}
        back
        actions={
          <button
            className={`icon-button ${favorite ? 'is-favorite' : ''}`}
            type="button"
            onClick={() => setFavorite((current) => !current)}
            aria-label={t('favorite')}
            aria-pressed={favorite}
          >
            <Icon name="heart" weight={favorite ? 'fill' : 'regular'} />
          </button>
        }
      />
      <section className="vehicle-hero vehicle-hero--owned">
        <VehicleImage
          vehicle={vehicle}
          fallbackName={owned.vehicleSnapshot.name}
          fallbackCategory={owned.vehicleSnapshot.category}
          customImage={customImage}
          unavailableText={t('imageUnavailable')}
          previewUnavailableText={t('previewUnavailable')}
          eager
        />
        <div className="vehicle-hero__identity">
          <p>{vehicle?.category ?? owned.vehicleSnapshot.category}</p>
          <h1>{customName || vehicle?.name || owned.vehicleSnapshot.name}</h1>
          {customName ? <span>{vehicle?.name ?? owned.vehicleSnapshot.name}</span> : null}
        </div>
      </section>
      {!vehicle ? (
        <div className="warning-banner">
          <Icon name="warning" />
          {t('missingCatalogVehicle')}
        </div>
      ) : null}

      <form className="detail-form" onSubmit={(event) => void submit(event)}>
        <section className="detail-card">
          <h2>{t('editVehicle')}</h2>
          <fieldset className="form__fieldset">
            <legend>{t('owner')}</legend>
            <div className="segmented-control">
              {(['jason', 'lucia'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={character === value ? 'is-active' : ''}
                  onClick={() => setCharacter(value)}
                  aria-pressed={character === value}
                >
                  <Icon name="user" />
                  {value === 'jason' ? 'Jason' : 'Lucia'}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>{t('garage')}</span>
            <select value={garageId} onChange={(event) => setGarageId(event.target.value)}>
              <option value="">{t('noGarage')}</option>
              {garages.map((garage) => (
                <option key={garage.id} value={garage.id}>
                  {garage.name}
                </option>
              ))}
            </select>
          </label>
          <div className="form__grid">
            <label className="field">
              <span>
                {t('customName')} <small>{t('optional')}</small>
              </span>
              <input
                value={customName}
                onChange={(event) => setCustomName(event.target.value)}
                maxLength={80}
              />
            </label>
            <label className="field">
              <span>
                {t('color')} <small>{t('optional')}</small>
              </span>
              <input
                value={color}
                onChange={(event) => setColor(event.target.value)}
                maxLength={60}
              />
            </label>
            <label className="field">
              <span>
                {t('plate')} <small>{t('optional')}</small>
              </span>
              <input
                value={plate}
                onChange={(event) => setPlate(event.target.value)}
                maxLength={20}
                autoCapitalize="characters"
              />
            </label>
          </div>
          <label className="field">
            <span>
              {t('notes')} <small>{t('optional')}</small>
            </span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={2000}
              rows={5}
            />
          </label>
        </section>

        <section className="detail-card photo-editor">
          <div>
            <h2>{t('photo')}</h2>
            <p>{t('imageHelp')}</p>
          </div>
          <label className="button button--secondary file-button">
            <Icon name="image" />
            <span>{t('choosePhoto')}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => setPhoto(event.target.files?.[0])}
            />
          </label>
          {photo ? (
            <p className="selected-file">
              <Icon name="check-circle" />
              {photo.name}
            </p>
          ) : null}
          {customImage ? (
            <Button
              type="button"
              variant="ghost"
              icon="trash"
              onClick={() => void removeCustomImage(owned.id)}
            >
              {t('removePhoto')}
            </Button>
          ) : null}
        </section>
        {error ? (
          <p className="form-error" role="alert">
            <Icon name="warning-circle" />
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <Button type="submit" icon="floppy-disk" loading={saving}>
            {t('save')}
          </Button>
          <Button
            type="button"
            variant="danger"
            icon="trash"
            onClick={() => setConfirmDelete(true)}
          >
            {t('delete')}
          </Button>
        </div>
      </form>
      {vehicle ? (
        <Link className="model-link" to={`/catalog/${encodeURIComponent(vehicle.id)}`}>
          <span>
            <small>{t('originalModel')}</small>
            <strong>{vehicle.name}</strong>
          </span>
          <Icon name="caret-right" />
        </Link>
      ) : null}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={removeVehicle}
        title={t('delete')}
        message={t('confirmVehicleDelete')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        destructive
        busy={deleting}
      />
    </main>
  );
}
