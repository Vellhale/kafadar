import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { palettes, type Colors, type ColorScheme } from './colors';

type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/** 'system': telefonun görünümünü izler */
export type ThemePreference = 'system' | ColorScheme;

const STORAGE_KEY = 'kafadar.theme';
const PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

type ThemeContextValue = {
  colors: Colors;
  scheme: ColorScheme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

// Sağlayıcının dışında (ör. testlerde tek başına çizilen bileşen) koyu palet kullanılır
const ThemeContext = createContext<ThemeContextValue>({
  colors: palettes.dark,
  scheme: 'dark',
  preference: 'system',
  setPreference: () => {},
});

/**
 * Kullanıcının görünüm tercihi (Sistem / Açık / Koyu) cihazda saklanır. Tercih okunana kadar
 * hiçbir şey çizilmez: açılışta yanlış temanın bir an görünüp değişmesini önler (açılış ekranı
 * o sırada zaten görünürdür).
 */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setStored] = useState<ThemePreference | null>(null);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (!cancelled) setStored(PREFERENCES.includes(value as ThemePreference) ? (value as ThemePreference) : 'system');
      })
      .catch(() => {
        if (!cancelled) setStored('system');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sistem pencereleri (uyarı kutusu, klavye) de seçilen temayı izlesin. Web'de bu işlev yok.
  useEffect(() => {
    if (preference === null || typeof Appearance.setColorScheme !== 'function') return;
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setStored(next);
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  const scheme: ColorScheme = preference === 'light' || preference === 'dark' ? preference : system === 'light' ? 'light' : 'dark';

  const value = useMemo<ThemeContextValue>(
    () => ({ colors: palettes[scheme], scheme, preference: preference ?? 'system', setPreference }),
    [scheme, preference, setPreference],
  );

  if (preference === null) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function useColors(): Colors {
  return useContext(ThemeContext).colors;
}

/**
 * Renklere bağlı stil sayfası. Dosyanın sonunda `const useStyles = makeStyles((colors) => ({ ... }))`
 * diye tanımlanır, bileşende `const styles = useStyles()` ile alınır. Her palet için bir kez kurulur;
 * tema değişince bileşen yeni paletin stilleriyle yeniden çizilir.
 */
export function makeStyles<S extends NamedStyles>(factory: (colors: Colors) => S & NamedStyles): () => S {
  const cache = new Map<Colors, S>();
  return function useStyles() {
    const colors = useColors();
    let styles = cache.get(colors);
    if (!styles) {
      styles = StyleSheet.create(factory(colors)) as S;
      cache.set(colors, styles);
    }
    return styles;
  };
}
