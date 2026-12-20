import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemeMode = 'dark' | 'light';
export type ColorPalette = 'emerald' | 'sunset' | 'game' | 'legacy';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  palette: ColorPalette;
  setPalette: (palette: ColorPalette) => void;
}

const THEME_STORAGE_KEY = 'codearena.theme';
const PALETTE_STORAGE_KEY = 'codearena.palette';
const VALID_PALETTES: readonly ColorPalette[] = ['emerald', 'sunset', 'game', 'legacy'];

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredTheme(): ThemeMode | null {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // Ignore storage access errors (e.g., private mode or restricted environments).
  }
  return null;
}

function readStoredPalette(): ColorPalette {
  try {
    const stored = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (stored && (VALID_PALETTES as readonly string[]).includes(stored)) {
      return stored as ColorPalette;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'emerald';
}

function readSystemTheme(): ThemeMode {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches
  ) {
    return 'light';
  }
  return 'dark';
}

function writeStoredTheme(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors.
  }
}

function writeStoredPalette(palette: ColorPalette): void {
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, palette);
  } catch {
    // Ignore storage write errors.
  }
}

/** Provides dark/light theme and accent palette state persisted in localStorage. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [userPreference, setUserPreference] = useState<ThemeMode | null>(readStoredTheme);
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(readSystemTheme);
  const [palette, setPaletteState] = useState<ColorPalette>(readStoredPalette);

  const theme: ThemeMode = userPreference ?? systemTheme;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (palette === 'emerald') {
      document.documentElement.removeAttribute('data-palette');
    } else {
      document.documentElement.setAttribute('data-palette', palette);
    }
  }, [palette]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'light' : 'dark');
    };
    setSystemTheme(mql.matches ? 'light' : 'dark');
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
    return undefined;
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setUserPreference(mode);
    writeStoredTheme(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = (userPreference ?? systemTheme) === 'dark' ? 'light' : 'dark';
    setUserPreference(next);
    writeStoredTheme(next);
  }, [userPreference, systemTheme]);

  const setPalette = useCallback((nextPalette: ColorPalette) => {
    setPaletteState(nextPalette);
    writeStoredPalette(nextPalette);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme, palette, setPalette }),
    [theme, setTheme, toggleTheme, palette, setPalette]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Returns current theme mode and setters; must be called inside ThemeProvider. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}

/** Returns current theme context when rendered inside ThemeProvider, or null otherwise. */
export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext);
}
