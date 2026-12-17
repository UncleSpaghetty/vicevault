import { PageHeader } from '../components/layout/PageHeader';
import { Icon } from '../components/ui/Icon';
import { useAppData } from '../app/AppDataProvider';

export function AboutPage() {
  const { manifest, t } = useAppData();
  return (
    <main className="page about-page">
      <PageHeader title={t('about')} back />
      <section className="about-hero">
        <img src="/pwa-192.png" width="96" height="96" alt="ViceVault app icon" />
        <div>
          <p className="eyebrow">
            VICE<strong>VAULT</strong>
          </p>
          <h1>{t('aboutHeroTitle')}</h1>
          <p>{t('appDescription')}</p>
        </div>
      </section>
      <section className="detail-card">
        <h2>
          <Icon name="lock-key" />
          {t('privacyByDesign')}
        </h2>
        <p>{t('localPrivacy')}</p>
      </section>
      <section className="detail-card">
        <h2>
          <Icon name="database" />
          {t('dataAndImageCredits')}
        </h2>
        <p>{t('dataCredits')}</p>
        <ul className="credit-list">
          <li>
            <a
              href="https://leonidapedia.wiki/downloads/use-the-data"
              target="_blank"
              rel="noreferrer"
            >
              {t('leonidaDataCatalog')} <Icon name="arrow-square-out" />
            </a>
          </li>
          <li>
            <a href="https://leonidapedia.wiki/downloads/images" target="_blank" rel="noreferrer">
              {t('leonidaPicturePack')} <Icon name="arrow-square-out" />
            </a>
          </li>
          <li>
            <a
              href="https://kerosene.gg/research/database/vehicles/"
              target="_blank"
              rel="noreferrer"
            >
              {t('keroseneDatabase')} <Icon name="arrow-square-out" />
            </a>
          </li>
          <li>{t('iconCredit')}</li>
        </ul>
        <p className="data-note">
          {t('catalogSnapshot', { version: manifest?.version ?? t('unavailable') })}
        </p>
      </section>
      <section className="detail-card disclaimer-card">
        <h2>
          <Icon name="scales" />
          {t('independentFanProject')}
        </h2>
        <p>{t('disclaimer')}</p>
        <p>{t('rightsNotice')}</p>
      </section>
      <footer className="about-footer">{t('aboutFooter')}</footer>
    </main>
  );
}
