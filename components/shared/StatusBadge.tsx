export type StatusVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

type StatusBadgeProps = {
  label: string;
  variant?: StatusVariant;
};

export default function StatusBadge({
  label,
  variant = 'neutral',
}: StatusBadgeProps) {
  return <span className={`ui-badge ui-badge--${variant}`}>{label}</span>;
}
