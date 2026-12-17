import { type FormEvent, useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import type { Garage } from '../../types/models';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';

export function GarageFormDialog({
  open,
  garage,
  onClose,
}: {
  open: boolean;
  garage?: Garage;
  onClose: () => void;
}) {
  const { addGarage, updateGarage, notify, t } = useAppData();
  const [name, setName] = useState(garage?.name ?? '');
  const [capacity, setCapacity] = useState(garage?.capacity ? String(garage.capacity) : '');
  const [notes, setNotes] = useState(garage?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(undefined);
    try {
      const input = { name, capacity: capacity ? Number(capacity) : undefined, notes };
      if (garage) await updateGarage(garage.id, input);
      else await addGarage(input);
      notify(garage ? t('saved') : t('garageCreated'), 'success');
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
      title={garage ? t('editGarage') : t('createGarage')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="garage-form" loading={saving}>
            {t('save')}
          </Button>
        </>
      }
    >
      <form className="form" id="garage-form" onSubmit={(event) => void submit(event)}>
        <label className="field">
          <span>{t('garageName')}</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            required
            autoFocus
          />
        </label>
        <label className="field">
          <span>
            {t('capacity')} <small>{t('optional')}</small>
          </span>
          <input
            type="number"
            min="1"
            max="999"
            inputMode="numeric"
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
          />
        </label>
        <label className="field">
          <span>
            {t('notes')} <small>{t('optional')}</small>
          </span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={500}
            rows={3}
          />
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
