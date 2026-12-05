import { useEffect, useState } from 'react';
import { Eye, Moon, Sun } from 'lucide-react';

type ColorMode = 'light' | 'dark' | 'comfort';
const COLOR_MODE_KEY = 'ai-learning-companion.color-mode.v1';

function readColorMode(): ColorMode {
  try {
    const saved = window.localStorage.getItem(COLOR_MODE_KEY);
    if (saved === 'dark' || saved === 'comfort') return saved;
  } catch {
    // Keep the accessible light theme when browser storage is unavailable.
  }
  return 'light';
}

export function ThemePicker() {
  const [mode, setMode] = useState<ColorMode>(readColorMode);

  useEffect(() => {
    document.documentElement.dataset.colorMode = mode;
    try {
      window.localStorage.setItem(COLOR_MODE_KEY, mode);
    } catch {
      // Theme switching still works for the current visit.
    }
  }, [mode]);

  return (
    <div className="display-mode-picker" role="group" aria-label="Display appearance" data-mode={mode}>
      {([
        { id: 'light', label: 'Light' },
        { id: 'dark', label: 'Dark' },
        { id: 'comfort', label: 'Eye care' },
      ] as const).map((item) => (
        <button
          key={item.id}
          type="button"
          className={mode === item.id ? 'display-mode-button is-active' : 'display-mode-button'}
          aria-pressed={mode === item.id}
          title={item.id === 'comfort' ? 'Switch to warm eye comfort mode' : 'Switch to ' + item.label.toLowerCase() + ' mode'}
          onClick={() => setMode(item.id)}
        >
          <span className="display-mode-icon" aria-hidden="true">
            {item.id === 'light' ? <Sun size={14} /> : item.id === 'dark' ? <Moon size={14} /> : <Eye size={14} />}
          </span>
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
}
