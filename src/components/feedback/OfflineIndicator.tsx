import { useEffect, useState } from 'react';
import { useAppData } from '../../app/AppDataProvider';
import { Icon } from '../ui/Icon';

export function OfflineIndicator() {
  const { t, notify } = useAppData();
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      notify(t('online'), 'success');
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [notify, t]);
  if (online) return null;
  return (
    <div className="offline-indicator">
      <Icon name="wifi-slash" />
      {t('offline')}
    </div>
  );
}
