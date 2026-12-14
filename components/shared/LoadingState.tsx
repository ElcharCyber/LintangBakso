type LoadingStateProps = {
  message?: string;
};

export default function LoadingState({
  message = 'Memuat data...',
}: LoadingStateProps) {
  return (
    <div className="ui-state-card" role="status" aria-live="polite">
      <div className="ui-spinner" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
