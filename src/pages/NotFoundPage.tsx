import { Link } from 'react-router-dom';
import { useAppData } from '../app/AppDataProvider';
import { EmptyState } from '../components/ui/EmptyState';
import { Icon } from '../components/ui/Icon';

export function NotFoundPage() {
  const { t } = useAppData();
  return (
    <main className="page not-found">
      <EmptyState
        icon="map-trifold"
        title="404"
        body={t('pageNotFound')}
        action={
          <Link className="button button--primary" to="/">
            <Icon name="garage" />
            {t('goHome')}
          </Link>
        }
      />
    </main>
  );
}
