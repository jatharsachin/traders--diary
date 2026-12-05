export type UiDensity = 'comfortable' | 'compact';

export const UI_DENSITY_STORAGE_KEY = 'tdp_ui_density';

export function getStoredUiDensity(): UiDensity {
  try {
    const raw = localStorage.getItem(UI_DENSITY_STORAGE_KEY);
    if (raw === 'compact' || raw === 'comfortable') return raw;
  } catch {
    // ignore storage errors
  }
  return 'comfortable';
}

export function applyUiDensity(density: UiDensity): UiDensity {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-density', density);
  }
  return density;
}

export function setStoredUiDensity(density: UiDensity): UiDensity {
  try {
    localStorage.setItem(UI_DENSITY_STORAGE_KEY, density);
  } catch {
    // ignore storage errors
  }
  return applyUiDensity(density);
}
