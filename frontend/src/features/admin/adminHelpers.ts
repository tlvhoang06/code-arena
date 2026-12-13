import { ApiClientError } from '@/core/api/httpClient';

export interface ParsedApiError {
  status: number | null;
  message: string;
}

/** Extracts normalized HTTP status and human-readable message from an unknown error. */
export function parseApiError(error: unknown, fallback: string): ParsedApiError {
  if (error instanceof ApiClientError) {
    return {
      status: error.status > 0 ? error.status : null,
      message: error.message || fallback,
    };
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return { status: null, message: error.message };
  }
  return { status: null, message: fallback };
}

/** Formats an ISO timestamp into compact tabular `DD/MM HH:mm` local notation. */
export function formatCompactDateTime(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
