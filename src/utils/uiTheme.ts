export type UiThemeMode = 'dark';

// Brand new UI preference key — completely unrelated to any existing user data key
export const UI_THEME_STORAGE_KEY = 'tdp_ui_theme';

export function getStoredUiTheme(): UiThemeMode {
  // App is dark-only; ignore any legacy stored 'light' or 'system' values without deleting tdp_ui_theme
  return 'dark';
}

export function resolveUiTheme(_mode?: string): 'dark' {
  void _mode;
  return 'dark';
}

export function applyUiTheme(_mode?: string): 'dark' {
  void _mode;
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.setAttribute('data-theme', 'dark');
    root.classList.remove('light');
    root.classList.add('dark');
  }
  return 'dark';
}

export function setStoredUiTheme(_mode?: string): 'dark' {
  void _mode;
  try {
    localStorage.setItem(UI_THEME_STORAGE_KEY, 'dark');
  } catch {
    // ignore storage errors
  }
  return applyUiTheme('dark');
}
