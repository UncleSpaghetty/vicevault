import { type ChangeEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../app/AppDataProvider';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Icon } from '../components/ui/Icon';
import { Modal } from '../components/ui/Modal';
import { parseBackup, type BackupPayload } from '../lib/backup';
import type { ImportMode, ImportPreview } from '../types/models';

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    manifest,
    coverage,
    exportBackup,
    importBackup,
    resetData,
    notify,
    t,
  } = useAppData();
  const [backupPayload, setBackupPayload] = useState<BackupPayload>();
  const [preview, setPreview] = useState<ImportPreview>();
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [importing, setImporting] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => window.__vicevaultInstallPrompt ?? null,
  );
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);

  useEffect(() => {
    const update = () => setInstallPrompt(window.__vicevaultInstallPrompt ?? null);
    window.addEventListener('vicevault-install-ready', update);
    return () => window.removeEventListener('vicevault-install-ready', update);
  }, []);

  async function handleBackupFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = parseBackup(await file.text());
      setBackupPayload(parsed.payload);
      setPreview(parsed.preview);
      setImportMode('merge');
    } catch (error) {
      notify(error instanceof Error ? error.message : t('saveError'), 'error');
    }
  }

  async function confirmImport() {
    if (!backupPayload) return;
    setImporting(true);
    try {
      await importBackup(backupPayload, importMode);
      notify(t('backupImported'), 'success');
      setBackupPayload(undefined);
      setPreview(undefined);
    } catch (error) {
      notify(error instanceof Error ? error.message : t('saveError'), 'error');
    } finally {
      setImporting(false);
    }
  }

  async function confirmReset() {
    setResetting(true);
    try {
      await resetData();
      setResetOpen(false);
      notify(t('dataReset'), 'success');
    } catch {
      notify(t('saveError'), 'error');
    } finally {
      setResetting(false);
    }
  }

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    window.__vicevaultInstallPrompt = undefined;
    setInstallPrompt(null);
  }

  return (
    <main className="page settings-page">
      <PageHeader title={t('settings')} />

      <section className="settings-section">
        <div className="section-heading">
          <span className="section-heading__icon">
            <Icon name="sliders-horizontal" />
          </span>
          <div>
            <h2>{t('preferences')}</h2>
            <p>Make ViceVault fit the way you browse.</p>
          </div>
        </div>
        <div className="settings-card">
          <label className="setting-row">
            <span>
              <strong>{t('language')}</strong>
              <small>English / Italiano</small>
            </span>
            <select
              value={settings.language}
              onChange={(event) =>
                void updateSettings({ language: event.target.value as 'en' | 'it' })
              }
            >
              <option value="en">English</option>
              <option value="it">Italiano</option>
            </select>
          </label>
          <label className="setting-row">
            <span>
              <strong>{t('defaultView')}</strong>
              <small>{t(settings.collectionViewMode === 'list' ? 'viewList' : 'viewGrid')}</small>
            </span>
            <select
              value={settings.collectionViewMode}
              onChange={(event) =>
                void updateSettings({ collectionViewMode: event.target.value as 'list' | 'grid' })
              }
            >
              <option value="list">{t('viewList')}</option>
              <option value="grid">{t('viewGrid')}</option>
            </select>
          </label>
          <label className="setting-row">
            <span>
              <strong>{t('defaultCollectionSort')}</strong>
            </span>
            <select
              value={settings.collectionSortOrder}
              onChange={(event) =>
                void updateSettings({
                  collectionSortOrder: event.target.value as typeof settings.collectionSortOrder,
                })
              }
            >
              <option value="recent">{t('newest')}</option>
              <option value="name-asc">{t('nameAsc')}</option>
              <option value="name-desc">{t('nameDesc')}</option>
            </select>
          </label>
          <label className="setting-row">
            <span>
              <strong>{t('defaultCatalogSort')}</strong>
            </span>
            <select
              value={settings.catalogSortOrder}
              onChange={(event) =>
                void updateSettings({
                  catalogSortOrder: event.target.value as typeof settings.catalogSortOrder,
                })
              }
            >
              <option value="name-asc">{t('nameAsc')}</option>
              <option value="name-desc">{t('nameDesc')}</option>
              <option value="category">{t('byCategory')}</option>
            </select>
          </label>
        </div>
      </section>

      <section className="settings-section">
        <div className="section-heading">
          <span className="section-heading__icon">
            <Icon name="warehouse" />
          </span>
          <div>
            <h2>{t('garages')}</h2>
            <p>Create locations and track their capacity.</p>
          </div>
        </div>
        <Link className="settings-link" to="/garages">
          <span>
            <strong>{t('garages')}</strong>
            <small>{t('createGarage')}</small>
          </span>
          <Icon name="caret-right" />
        </Link>
      </section>

      <section className="settings-section">
        <div className="section-heading">
          <span className="section-heading__icon">
            <Icon name="database" />
          </span>
          <div>
            <h2>{t('catalogInfo')}</h2>
            <p>Static build-time data. No provider requests are made by this app.</p>
          </div>
        </div>
        <dl className="stats-card">
          <div>
            <dt>{t('modelsAvailable')}</dt>
            <dd>{manifest?.count ?? '—'}</dd>
          </div>
          <div>
            <dt>{t('baseModels')}</dt>
            <dd>
              {manifest?.baseModelCount ?? '—'} / {coverage?.baseModels.reference ?? '—'}
            </dd>
          </div>
          <div>
            <dt>{t('previewImages')}</dt>
            <dd>{manifest?.imageCount ?? '—'}</dd>
          </div>
          <div>
            <dt>{t('updated')}</dt>
            <dd>{manifest?.sourceUpdatedAt ?? '—'}</dd>
          </div>
          <div>
            <dt>Game build</dt>
            <dd>{manifest?.gameBuild ?? '—'}</dd>
          </div>
          <div>
            <dt>{t('version')}</dt>
            <dd className="stats-card__version">{manifest?.version ?? '—'}</dd>
          </div>
        </dl>
        <div className="source-links">
          <a href={manifest?.sourceUrl} target="_blank" rel="noreferrer">
            LeonidaPedia <Icon name="arrow-square-out" />
          </a>
          <a href={manifest?.secondarySourceUrl} target="_blank" rel="noreferrer">
            Kerosene <Icon name="arrow-square-out" />
          </a>
        </div>
      </section>

      <section className="settings-section">
        <div className="section-heading">
          <span className="section-heading__icon">
            <Icon name="hard-drives" />
          </span>
          <div>
            <h2>{t('backup')}</h2>
            <p>{t('backupWarning')}</p>
          </div>
        </div>
        <div className="settings-card settings-card--actions">
          <Button
            variant="secondary"
            icon="download-simple"
            onClick={() =>
              void exportBackup()
                .then(() => notify(t('backupExported'), 'success'))
                .catch(() => notify(t('saveError'), 'error'))
            }
          >
            {t('exportBackup')}
          </Button>
          <label className="button button--secondary file-button">
            <Icon name="upload-simple" />
            <span>{t('importBackup')}</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(event) => void handleBackupFile(event)}
            />
          </label>
          <Button variant="danger" icon="trash" onClick={() => setResetOpen(true)}>
            {t('resetCollection')}
          </Button>
        </div>
      </section>

      {installPrompt || isIos ? (
        <section className="settings-section">
          <div className="section-heading">
            <span className="section-heading__icon">
              <Icon name="device-mobile" />
            </span>
            <div>
              <h2>{t('installApp')}</h2>
              <p>
                {isIos && !installPrompt
                  ? t('iosInstall')
                  : 'Install ViceVault for a faster, offline-first experience.'}
              </p>
            </div>
          </div>
          {installPrompt ? (
            <Button icon="download-simple" onClick={() => void install()}>
              {t('install')}
            </Button>
          ) : null}
        </section>
      ) : null}

      <section className="settings-section">
        <div className="section-heading">
          <span className="section-heading__icon">
            <Icon name="info" />
          </span>
          <div>
            <h2>ViceVault</h2>
            <p>Version 1.0.0</p>
          </div>
        </div>
        <Link className="settings-link" to="/about">
          <span>
            <strong>{t('about')}</strong>
            <small>{t('dataCredits')}</small>
          </span>
          <Icon name="caret-right" />
        </Link>
      </section>

      <Modal
        open={Boolean(backupPayload && preview)}
        onClose={() => {
          setBackupPayload(undefined);
          setPreview(undefined);
        }}
        title={t('importBackup')}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setBackupPayload(undefined);
                setPreview(undefined);
              }}
            >
              {t('cancel')}
            </Button>
            <Button loading={importing} onClick={() => void confirmImport()}>
              {t('importBackup')}
            </Button>
          </>
        }
      >
        {preview ? (
          <div className="import-preview">
            <span className="import-preview__icon">
              <Icon name="file-arrow-up" />
            </span>
            <p>
              {t('importSummary', {
                vehicles: preview.ownedVehicles,
                garages: preview.garages,
                images: preview.customImages,
              })}
            </p>
            <small>{new Date(preview.exportedAt).toLocaleString(settings.language)}</small>
            <fieldset>
              <legend>Import mode</legend>
              <label className="check-row">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                <span>{t('importMerge')}</span>
              </label>
              <label className="check-row">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                <span>{t('importReplace')}</span>
              </label>
            </fieldset>
            {importMode === 'replace' ? (
              <p className="warning-banner">
                <Icon name="warning" />
                {t('confirmReplace')}
              </p>
            ) : null}
          </div>
        ) : null}
      </Modal>
      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={confirmReset}
        title={t('resetCollection')}
        message={t('confirmReset')}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        destructive
        busy={resetting}
      />
    </main>
  );
}
