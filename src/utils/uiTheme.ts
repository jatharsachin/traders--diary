export type UiThemeMode = 'dark' | 'light';
export const UI_THEME_STORAGE_KEY = 'tdp_ui_theme';

export function resolveUiTheme(mode?: string | null): UiThemeMode {
  return mode === 'light' ? 'light' : 'dark';
}

export function getStoredUiTheme(): UiThemeMode {
  try {
    return resolveUiTheme(localStorage.getItem(UI_THEME_STORAGE_KEY));
  } catch {
    return 'dark';
  }
}

export function applyUiTheme(value?: string): UiThemeMode {
  const mode = resolveUiTheme(value);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = mode;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      getComputedStyle(root).getPropertyValue('--bg').trim());
    root.classList.toggle('light', mode === 'light');
    root.classList.toggle('dark', mode === 'dark');
  }
  return mode;
}

export function setStoredUiTheme(value: UiThemeMode) {
  try {
    localStorage.setItem(UI_THEME_STORAGE_KEY, value);
  } catch {
    // Keep the switch usable in browsers with restricted storage.
  }
  return applyUiTheme(value);
}
