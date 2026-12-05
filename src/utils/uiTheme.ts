export type UiThemeMode = 'dark' | 'light' | 'system';

// Brand new UI preference key — completely unrelated to any existing user data key
export const UI_THEME_STORAGE_KEY = 'tdp_ui_theme';

export function getStoredUiTheme(): UiThemeMode {
  try {
    const raw = localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'system') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function resolveUiTheme(mode: UiThemeMode): 'dark' | 'light' {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    return 'dark';
  }
  return mode;
}

export function applyUiTheme(mode: UiThemeMode): 'dark' | 'light' {
  const resolved = resolveUiTheme(mode);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.classList.remove('dark', 'light');
    root.classList.add(resolved);
  }
  return resolved;
}

export function setStoredUiTheme(mode: UiThemeMode): 'dark' | 'light' {
  try {
    localStorage.setItem(UI_THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
  return applyUiTheme(mode);
}

export function subscribeSystemThemeChange(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mql = window.matchMedia('(prefers-color-scheme: light)');
  const handler = () => onChange();
  if (mql.addEventListener) {
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }
  return () => {};
}
