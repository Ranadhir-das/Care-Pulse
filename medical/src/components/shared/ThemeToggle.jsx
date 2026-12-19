import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function ThemeToggle({ showLabel = false, className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const nextLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      className={`cp-theme-toggle ${showLabel ? 'cp-theme-toggle--labeled' : ''} ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={nextLabel}
      aria-pressed={isDark}
      title={nextLabel}
    >
      <span className="cp-theme-toggle__icon" aria-hidden="true">
        {isDark ? <Sun size={17} strokeWidth={1.85} /> : <Moon size={17} strokeWidth={1.85} />}
      </span>
      {showLabel && <span className="cp-theme-toggle__label">{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
