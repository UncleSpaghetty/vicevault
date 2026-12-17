import type { ReactNode } from 'react';
import { Icon } from './Icon';

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <section className="empty-state" aria-live="polite">
      <span className="empty-state__icon">
        <Icon name={icon} />
      </span>
      <h2>{title}</h2>
      <p>{body}</p>
      {action ? <div className="empty-state__action">{action}</div> : null}
    </section>
  );
}
