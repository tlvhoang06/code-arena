import { env } from './env';
import type { HealthResponse } from './types/api';

export type { HealthResponse };

/**
 * Legacy fetch-based health check kept for backward compatibility until Task 7 migrates App.tsx to httpClient.
 */
export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(`${env.apiBaseUrl}/health`);
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }
  return (await response.json()) as HealthResponse;
}
