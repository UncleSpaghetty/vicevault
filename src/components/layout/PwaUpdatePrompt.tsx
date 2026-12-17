import { useRegisterSW } from 'virtual:pwa-register/react';
import { useAppData } from '../../app/AppDataProvider';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';

export function PwaUpdatePrompt() {
  const { t } = useAppData();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="update-prompt" role="status">
      <Icon name="arrows-clockwise" />
      <span>{t('updateReady')}</span>
      <Button variant="secondary" onClick={() => void updateServiceWorker(true)}>
        {t('reload')}
      </Button>
    </div>
  );
}
