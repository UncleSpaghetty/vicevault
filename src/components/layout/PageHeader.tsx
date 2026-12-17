import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppData } from '../../app/AppDataProvider';
import { Icon } from '../ui/Icon';

export function PageHeader({
  title,
  subtitle,
  actions,
  back = false,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  back?: boolean;
}) {
  const navigate = useNavigate();
  const { t } = useAppData();
  return (
    <header className={`page-header ${back ? 'page-header--back' : ''}`}>
      {back ? (
        <button
          className="icon-button page-header__back"
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t('back')}
        >
          <Icon name="arrow-left" />
        </button>
      ) : null}
      <div className="page-header__copy">
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-header__actions">{actions}</div> : null}
    </header>
  );
}
