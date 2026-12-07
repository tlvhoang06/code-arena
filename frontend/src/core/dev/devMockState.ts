export const DEV_MOCK_API_STORAGE_KEY = 'codearena_dev_mock_api';
export const DEV_MOCK_CHANGE_EVENT = 'codearena:dev-mock-changed';

/**
 * Checks whether the opt-in DEV Mock API adapter should handle requests.
 * Defaults OFF (`LIVE`), never runs in production builds or Vitest (`MODE === 'test'`).
 */
export function isDevMockApiEnabled(): boolean {
  if (!import.meta.env.DEV || import.meta.env.MODE === 'test') {
    return false;
  }
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const mockParam = params.get('mock');
    if (mockParam === '1' || mockParam === 'true') {
      window.sessionStorage.setItem(DEV_MOCK_API_STORAGE_KEY, '1');
      return true;
    }
    if (mockParam === '0' || mockParam === 'false') {
      window.sessionStorage.removeItem(DEV_MOCK_API_STORAGE_KEY);
      return false;
    }
    return window.sessionStorage.getItem(DEV_MOCK_API_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Toggles the opt-in DEV Mock API adapter in sessionStorage and notifies listeners.
 */
export function setDevMockApiEnabled(enabled: boolean): void {
  if (!import.meta.env.DEV || import.meta.env.MODE === 'test' || typeof window === 'undefined') {
    return;
  }
  try {
    if (enabled) {
      window.sessionStorage.setItem(DEV_MOCK_API_STORAGE_KEY, '1');
    } else {
      window.sessionStorage.removeItem(DEV_MOCK_API_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(DEV_MOCK_CHANGE_EVENT, { detail: { enabled } }));
  } catch {
    // Ignore storage access errors
  }
}
