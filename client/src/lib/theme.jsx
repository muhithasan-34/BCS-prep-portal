import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { read, write } from './storage.js';

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);
const system = window.matchMedia('(prefers-color-scheme: dark)');

// choice: 'system' | 'light' | 'dark' is what the user picked; theme: 'light' | 'dark' is what is shown.
export function ThemeProvider({ children }) {
  const [choice, setChoice] = useState(() => { const v = read('theme'); return v === 'light' || v === 'dark' ? v : 'system'; });
  const [systemDark, setSystemDark] = useState(system.matches);
  useEffect(() => {
    const change = (e) => setSystemDark(e.matches);
    system.addEventListener('change', change);
    return () => system.removeEventListener('change', change);
  }, []);
  const theme = choice === 'system' ? (systemDark ? 'dark' : 'light') : choice;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#17221d' : '#ffffff');
  }, [theme]);
  const setTheme = useCallback((v) => { setChoice(v); write('theme', v === 'system' ? null : v); }, []);
  const value = useMemo(() => ({ theme, choice, setTheme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark') }), [theme, choice, setTheme]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}
