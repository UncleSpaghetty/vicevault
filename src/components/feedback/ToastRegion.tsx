import { useAppData } from '../../app/AppDataProvider';
import { Icon } from '../ui/Icon';

export function ToastRegion() {
  const { toasts, dismissToast, t } = useAppData();
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div className={`toast toast--${toast.tone}`} key={toast.id} role="status">
          <Icon
            name={
              toast.tone === 'success'
                ? 'check-circle'
                : toast.tone === 'error'
                  ? 'warning-circle'
                  : 'info'
            }
            weight="fill"
          />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label={t('dismissNotification')}
          >
            <Icon name="x" />
          </button>
        </div>
      ))}
    </div>
  );
}
