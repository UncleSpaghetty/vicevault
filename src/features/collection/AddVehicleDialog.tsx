import { type FormEvent, useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { prepareCustomImage } from '../../lib/images';
import type { Character, Vehicle } from '../../types/models';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';

export function AddVehicleDialog({
  vehicle,
  open,
  onClose,
}: {
  vehicle?: Vehicle;
  open: boolean;
  onClose: () => void;
}) {
  const { garages, addOwnedVehicle, addGarage, setCustomImage, notify, t } = useAppData();
  const [character, setCharacter] = useState<Character>('jason');
  const [garageId, setGarageId] = useState('');
  const [customName, setCustomName] = useState('');
  const [color, setColor] = useState('');
  const [plate, setPlate] = useState('');
  const [notes, setNotes] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [createGarage, setCreateGarage] = useState(false);
  const [newGarageName, setNewGarageName] = useState('');
  const [photo, setPhoto] = useState<File>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  if (!vehicle) return null;
  const selectedVehicle = vehicle;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(undefined);
    try {
      let selectedGarageId = garageId || undefined;
      if (createGarage) {
        if (!newGarageName.trim()) throw new Error(t('garageName'));
        selectedGarageId = await addGarage({ name: newGarageName });
      }
      const ownedId = await addOwnedVehicle(selectedVehicle, {
        character,
        garageId: selectedGarageId,
        customName,
        color,
        plate,
        notes,
        favorite,
      });
      if (photo) await setCustomImage(ownedId, await prepareCustomImage(photo));
      notify(t('added'), 'success');
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t('saveError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('addToGarage')}
      description={vehicle.name}
      sheet
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose} disabled={saving}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="add-vehicle-form" icon="plus" loading={saving}>
            {t('add')}
          </Button>
        </>
      }
    >
      <form id="add-vehicle-form" className="form" onSubmit={(event) => void submit(event)}>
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
          <select
            value={garageId}
            onChange={(event) => setGarageId(event.target.value)}
            disabled={createGarage}
          >
            <option value="">{t('noGarage')}</option>
            {garages.map((garage) => (
              <option key={garage.id} value={garage.id}>
                {garage.name}
              </option>
            ))}
          </select>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={createGarage}
            onChange={(event) => setCreateGarage(event.target.checked)}
          />
          <span>{t('createDuringAdd')}</span>
        </label>
        {createGarage ? (
          <label className="field">
            <span>{t('newGarageName')}</span>
            <input
              value={newGarageName}
              onChange={(event) => setNewGarageName(event.target.value)}
              maxLength={80}
              required
            />
          </label>
        ) : null}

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
            rows={3}
          />
        </label>
        <label className="field file-field">
          <span>
            {t('photo')} <small>{t('optional')}</small>
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setPhoto(event.target.files?.[0])}
          />
          <small>{photo?.name ?? t('imageHelp')}</small>
        </label>
        <label className="check-row">
          <input
            type="checkbox"
            checked={favorite}
            onChange={(event) => setFavorite(event.target.checked)}
          />
          <Icon name="heart" />
          <span>{t('favorite')}</span>
        </label>
        {error ? (
          <p className="form-error" role="alert">
            <Icon name="warning-circle" />
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
