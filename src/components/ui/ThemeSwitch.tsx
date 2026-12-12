import { revealTheme } from '../../utils/motion';
import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getStoredUiTheme, setStoredUiTheme, resolveUiTheme } from '../../utils/uiTheme';

export function ThemeSwitch() {
  const [mode, setMode] = useState(() => typeof document === 'undefined'
    ? getStoredUiTheme() : resolveUiTheme(document.documentElement.dataset.theme));
  const next = mode === 'dark' ? 'light' : 'dark';
  const label = `Switch to ${next} theme`;
  return (
    <button type="button" className="btn btn-secondary theme-switch" title={label}
      aria-label={label} onClick={event => revealTheme(event.currentTarget, () => setMode(setStoredUiTheme(next)))}>
      {mode === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
