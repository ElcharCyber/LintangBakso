import { AlertCircle, RefreshCw } from 'lucide-react';

type ErrorStateProps = {
  title?: string;
  message: string;
  onRetry?: () => void;
  loading?: boolean;
};

export default function ErrorState({
  title = 'Terjadi kesalahan',
  message,
  onRetry,
  loading = false,
}: ErrorStateProps) {
  return (
    <div className="dashboard-api-error" role="alert">
      <div className="flex items-start gap-2.5">
        <AlertCircle size={18} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">{title}</p>
          <p>{message}</p>
        </div>
      </div>

      {onRetry && (
        <button type="button" onClick={onRetry} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Memuat...' : 'Coba Lagi'}
        </button>
      )}
    </div>
  );
}
