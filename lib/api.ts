
const API_TIMEOUT_MS = 60_000;

export class ApiRequestError extends Error {
  status: number;
  details?: Array<{ field?: string; message: string }>;

  constructor(
    message: string,
    status: number,
    details?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.details = details;
  }
}

export interface ApiResponseMeta {
  timestamp?: string;
  isFallback?: boolean;
  fallbackReason?: string;
}

export interface ApiRequestResult<T> {
  data: T;
  meta?: ApiResponseMeta;
}

type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data?: T;
  meta?: ApiResponseMeta;
  error?: {
    message?: string;
    details?: Array<{ field?: string; message: string }>;
  };
};

export async function apiRequestWithMeta<T>(
  url: string,
  options: RequestInit = {},
): Promise<ApiRequestResult<T>> {
  const controller = new AbortController();
  const externalSignal = options.signal;
  let timedOut = false;

  const abortFromCaller = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal?.aborted) {
    abortFromCaller();
  } else {
    externalSignal?.addEventListener('abort', abortFromCaller, {
      once: true,
    });
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, API_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      credentials: 'include',
      signal: controller.signal,
    });

    const result = (await response.json().catch(() => null)) as
      | ApiEnvelope<T>
      | null;

    if (!response.ok || !result?.success) {
      const message =
        result?.error?.message ||
        result?.message ||
        'Terjadi kesalahan saat menghubungi server.';
      
        if (typeof window !== 'undefined') {
          const isLoginCall = url.startsWith('/api/auth/login');

          if (response.status === 401 && !isLoginCall) {
            window.location.replace(
              new URL('/login', window.location.origin).toString(),
            );
          } else if (response.status === 403) {
            window.location.replace(
              new URL('/forbidden', window.location.origin).toString(),
            );
          }
        }

      throw new ApiRequestError(
        message,
        response.status,
        result?.error?.details,
      );
    }

    if (result.data === undefined) {
      throw new ApiRequestError(
        'Format respons server tidak sesuai.',
        response.status,
      );
    }

    return {
      data: result.data,
      meta: result.meta,
    };
  } catch (error) {
    if (timedOut) {
      throw new ApiRequestError(
        'Permintaan membutuhkan waktu lebih dari 60 detik. Silakan coba kembali.',
        408,
      );
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', abortFromCaller);
  }
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const result = await apiRequestWithMeta<T>(url, options);
  return result.data;
}
