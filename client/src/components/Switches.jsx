import { Moon, Sun } from 'lucide-react';
import { useLanguage } from '../lib/language.jsx';
import { useTheme } from '../lib/theme.jsx';

export function ThemeSwitch() {
  const { theme, toggleTheme } = useTheme(), { t } = useLanguage();
  const label = t(theme === 'dark' ? 'toLight' : 'toDark'), Icon = theme === 'dark' ? Sun : Moon;
  return <button className="icon-btn" onClick={toggleTheme} aria-label={label} title={label}><Icon size={19} aria-hidden="true" /></button>;
}
export function LanguageSwitch() {
  const { lang, t, toggleLang } = useLanguage();
  return <button className="icon-btn lang-btn" onClick={toggleLang} lang={lang === 'bn' ? 'en' : 'bn'} aria-label={t('switchLang')} title={t('switchLang')}>{t('langShort')}</button>;
}
