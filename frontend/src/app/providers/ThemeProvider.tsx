import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { themePreferencesSchema } from '@/schemas/apiSchemas';
import {
  COAT_THEMES,
  DEFAULT_THEME_PREFERENCES,
  type AnimalKind,
  type CoatThemeDefinition,
  type CoatThemeId,
  type ManualThemeOverrides,
  type ThemeMode,
  type ThemePreferences,
} from '@/types/theme';

export const THEME_STORAGE_KEY = 'dispenser_ui_preferences_v1';

function loadStoredPreferences(): ThemePreferences {
  if (typeof window === 'undefined') return DEFAULT_THEME_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_PREFERENCES;
    const parsed = themePreferencesSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return DEFAULT_THEME_PREFERENCES;
    return parsed.data;
  } catch {
    return DEFAULT_THEME_PREFERENCES;
  }
}

function saveStoredPreferences(prefs: ThemePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage quota or private browsing restriction — ignore safely
  }
}

export interface ThemeContextValue {
  preferences: ThemePreferences;
  activeCoat: CoatThemeDefinition;
  setAnimal: (animal: AnimalKind) => void;
  setCoatTheme: (coatTheme: CoatThemeId) => void;
  setThemeMode: (mode: ThemeMode) => void;
  updateManualOverrides: (patch: Partial<ManualThemeOverrides>) => void;
  resetPreferences: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [preferences, setPreferences] = useState<ThemePreferences>(
    loadStoredPreferences
  );

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.coatTheme = preferences.coatTheme;

    if (preferences.mode === 'manual') {
      root.dataset.spotIntensity = preferences.manual.spotIntensity;

      if (preferences.manual.surfaceTone !== 'default') {
        root.dataset.surfaceTone = preferences.manual.surfaceTone;
      } else {
        delete root.dataset.surfaceTone;
      }

      if (preferences.manual.actionTone !== 'default') {
        root.dataset.actionTone = preferences.manual.actionTone;
      } else {
        delete root.dataset.actionTone;
      }
    } else {
      root.dataset.spotIntensity = 'balanced';
      delete root.dataset.surfaceTone;
      delete root.dataset.actionTone;
    }

    saveStoredPreferences(preferences);
  }, [preferences]);

  const setAnimal = useCallback((animal: AnimalKind) => {
    setPreferences((prev) => {
      const currentCoat = COAT_THEMES.find((t) => t.id === prev.coatTheme);
      if (currentCoat?.animal === animal) {
        return { ...prev, animal };
      }
      const firstForAnimal = COAT_THEMES.find((t) => t.animal === animal);
      return {
        ...prev,
        animal,
        coatTheme: firstForAnimal ? firstForAnimal.id : prev.coatTheme,
      };
    });
  }, []);

  const setCoatTheme = useCallback((coatTheme: CoatThemeId) => {
    const found = COAT_THEMES.find((t) => t.id === coatTheme);
    setPreferences((prev) => ({
      ...prev,
      animal: found ? found.animal : prev.animal,
      coatTheme,
    }));
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setPreferences((prev) => ({
      ...prev,
      mode,
    }));
  }, []);

  const updateManualOverrides = useCallback(
    (patch: Partial<ManualThemeOverrides>) => {
      setPreferences((prev) => ({
        ...prev,
        mode: 'manual',
        manual: { ...prev.manual, ...patch },
      }));
    },
    []
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_THEME_PREFERENCES);
  }, []);

  const activeCoat = useMemo(() => {
    return (
      COAT_THEMES.find((t) => t.id === preferences.coatTheme) ??
      COAT_THEMES[0]!
    );
  }, [preferences.coatTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preferences,
      activeCoat,
      setAnimal,
      setCoatTheme,
      setThemeMode,
      updateManualOverrides,
      resetPreferences,
    }),
    [
      preferences,
      activeCoat,
      setAnimal,
      setCoatTheme,
      setThemeMode,
      updateManualOverrides,
      resetPreferences,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
