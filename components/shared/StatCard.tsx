import type { ReactNode } from 'react';

type StatCardProps = {
  title: string;
  value: string;
  description?: string;
  icon: ReactNode;
};

export default function StatCard({
  title,
  value,
  description,
  icon,
}: StatCardProps) {
  return (
    <article className="sales-summary-card">
      <div className="sales-summary-card-top">
        <p className="sales-summary-label">{title}</p>
        <div className="sales-summary-icon">{icon}</div>
      </div>

      <h3 className="sales-summary-value">{value}</h3>

      {description && (
        <p className="sales-summary-description">{description}</p>
      )}
    </article>
  );
}
