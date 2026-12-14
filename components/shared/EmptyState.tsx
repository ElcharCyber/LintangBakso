import type { ReactNode } from 'react';

type EmptyStateProps = {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
};

export default function EmptyState({
  title = 'Belum ada data',
  description = 'Data belum tersedia untuk ditampilkan saat ini.',
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="ui-state-card">
      {icon}
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
