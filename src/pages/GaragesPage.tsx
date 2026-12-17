import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../app/AppDataProvider';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { Icon } from '../components/ui/Icon';
import { GarageFormDialog } from '../features/garages/GarageFormDialog';
import type { Garage } from '../types/models';

export function GaragesPage() {
  const { garages, ownedVehicles, deleteGarage, notify, t } = useAppData();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Garage>();
  const [deleting, setDeleting] = useState<Garage>();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteGarage(deleting.id);
      setDeleting(undefined);
      notify(t('saved'), 'success');
    } catch {
      notify(t('saveError'), 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="page">
      <PageHeader
        title={t('garages')}
        back
        actions={
          <Button icon="plus" onClick={() => setFormOpen(true)}>
            {t('createGarage')}
          </Button>
        }
      />
      {garages.length ? (
        <section className="garage-grid">
          {garages.map((garage) => {
            const count = ownedVehicles.filter((owned) => owned.garageId === garage.id).length;
            const full = Boolean(garage.capacity && count >= garage.capacity);
            return (
              <article className="garage-card" key={garage.id}>
                <Link to={`/garages/${garage.id}`} className="garage-card__main">
                  <span className="garage-card__icon">
                    <Icon name="warehouse" />
                  </span>
                  <div>
                    <h2>{garage.name}</h2>
                    <p>
                      {garage.capacity
                        ? t('occupied', { used: count, capacity: garage.capacity })
                        : t('unlimited', { used: count })}
                    </p>
                  </div>
                  <Icon name="caret-right" />
                </Link>
                {garage.capacity ? (
                  <div className="capacity-bar">
                    <span
                      style={{ width: `${Math.min(100, (count / garage.capacity) * 100)}%` }}
                      className={full ? 'is-full' : ''}
                    />
                  </div>
                ) : null}
                {garage.notes ? <p className="garage-card__notes">{garage.notes}</p> : null}
                <div className="garage-card__actions">
                  <button type="button" onClick={() => setEditing(garage)}>
                    <Icon name="pencil-simple" />
                    {t('edit')}
                  </button>
                  <button className="is-danger" type="button" onClick={() => setDeleting(garage)}>
                    <Icon name="trash" />
                    {t('delete')}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <EmptyState
          icon="warehouse"
          title={t('garages')}
          body="Create a garage to group vehicles by in-game location."
          action={
            <Button icon="plus" onClick={() => setFormOpen(true)}>
              {t('createGarage')}
            </Button>
          }
        />
      )}
      {formOpen ? <GarageFormDialog open onClose={() => setFormOpen(false)} /> : null}
      {editing ? (
        <GarageFormDialog open garage={editing} onClose={() => setEditing(undefined)} />
      ) : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(undefined)}
        onConfirm={remove}
        title={t('delete')}
        message={t('confirmGarageDelete')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        destructive
        busy={busy}
      />
    </main>
  );
}
