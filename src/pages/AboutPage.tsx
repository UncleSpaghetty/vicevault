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
          <h1>Your collection. Your device.</h1>
          <p>{t('appDescription')}</p>
        </div>
      </section>
      <section className="detail-card">
        <h2>
          <Icon name="lock-key" />
          Privacy by design
        </h2>
        <p>{t('localPrivacy')}</p>
      </section>
      <section className="detail-card">
        <h2>
          <Icon name="database" />
          Data and image credits
        </h2>
        <p>{t('dataCredits')}</p>
        <ul className="credit-list">
          <li>
            <a
              href="https://leonidapedia.wiki/downloads/use-the-data"
              target="_blank"
              rel="noreferrer"
            >
              LeonidaPedia data catalog <Icon name="arrow-square-out" />
            </a>
          </li>
          <li>
            <a href="https://leonidapedia.wiki/downloads/images" target="_blank" rel="noreferrer">
              LeonidaPedia vehicle picture pack <Icon name="arrow-square-out" />
            </a>
          </li>
          <li>
            <a
              href="https://kerosene.gg/research/database/vehicles/"
              target="_blank"
              rel="noreferrer"
            >
              Kerosene model database <Icon name="arrow-square-out" />
            </a>
          </li>
          <li>Phosphor Icons, MIT License</li>
        </ul>
        <p className="data-note">Catalog snapshot: {manifest?.version ?? 'unavailable'}</p>
      </section>
      <section className="detail-card disclaimer-card">
        <h2>
          <Icon name="scales" />
          Independent fan project
        </h2>
        <p>{t('disclaimer')}</p>
        <p>
          Grand Theft Auto and related names, artwork and vehicle media are trademarks or copyright
          of their respective owners. Media is presented for identification and fan-site reference
          under the source’s published usage guidance.
        </p>
      </section>
      <footer className="about-footer">
        ViceVault 1.0.0 · No tracking · No cloud sync · No account
      </footer>
    </main>
  );
}
