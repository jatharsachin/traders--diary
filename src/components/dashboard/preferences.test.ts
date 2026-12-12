import { expect, it } from 'vitest';
import { getStoredUiTheme, setStoredUiTheme, UI_THEME_STORAGE_KEY } from '../../utils/uiTheme';
import { readLayout } from '../../utils/widgetLayout';

it('defaults to black without changing legacy preferences on read', () => {
  localStorage.setItem(UI_THEME_STORAGE_KEY, 'system');
  expect(getStoredUiTheme()).toBe('dark');
  expect(localStorage.getItem(UI_THEME_STORAGE_KEY)).toBe('system');
  setStoredUiTheme('light');
  expect(getStoredUiTheme()).toBe('light');
  setStoredUiTheme('dark');
  expect(getStoredUiTheme()).toBe('dark');
});

it('preserves order and visibility while ignoring obsolete or duplicate widgets', () => {
  const saved = JSON.stringify([{ id: 'weekly', visible: false }, { id: 'weekly', visible: true }, { id: 'analytics', visible: true }]);
  localStorage.setItem('layoutA', saved);
  const result = readLayout('layoutA');
  expect(result[0]).toEqual({ id: 'weekly', visible: false });
  expect(result.map(item => item.id)).toEqual(['weekly', 'equity', 'brokers', 'heatmap']);
  expect(localStorage.getItem('layoutA')).toBe(saved);
  localStorage.setItem('layoutB', '{bad');
  expect(readLayout('layoutB').every(row => row.visible)).toBe(true);
});
