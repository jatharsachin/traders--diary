import React, { useEffect, useState } from 'react';
import { Moon, Sun, Monitor } from 'lucide-react';
import {
  getStoredUiTheme,
  setStoredUiTheme,
  subscribeSystemThemeChange,
  applyUiTheme,
  type UiThemeMode,
} from '../../utils/uiTheme';

export const ThemeToggle: React.FC = () => {
  const [mode, setMode] = useState<UiThemeMode>(() => getStoredUiTheme());

  useEffect(() => {
    applyUiTheme(mode);
    if (mode !== 'system') return;
    return subscribeSystemThemeChange(() => applyUiTheme('system'));
  }, [mode]);

  const cycleMode = () => {
    const order: UiThemeMode[] = ['dark', 'light', 'system'];
    const next = order[(order.indexOf(mode) + 1) % order.length];
    setMode(next);
    setStoredUiTheme(next);
  };

  const label =
    mode === 'dark' ? 'Theme: Dark (click for Light)'
    : mode === 'light' ? 'Theme: Light (click for System)'
    : 'Theme: System (click for Dark)';

  return (
    <button
      type="button"
      onClick={cycleMode}
      className="tdp-icon-btn"
      title={label}
      aria-label={label}
      style={{ width: 'auto', padding: '0 10px', gap: 6, fontSize: 'var(--text-xs)', fontWeight: 600 }}
    >
      {mode === 'dark' && <Moon size={14} />}
      {mode === 'light' && <Sun size={14} />}
      {mode === 'system' && <Monitor size={14} />}
      <span style={{ textTransform: 'capitalize' }}>{mode}</span>
    </button>
  );
};
