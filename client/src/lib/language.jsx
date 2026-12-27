import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { strings } from '../locales.js';
import { formatters } from './format.js';
import { read, write } from './storage.js';

const LanguageContext = createContext(null);
export const useLanguage = () => useContext(LanguageContext);

// t('key', { n: 5 }) → text in the current language, numbers in its digits
// n(5)               → ৫ or 5
// pick(topic, 'name')→ topic.nameEn in English when it exists, otherwise topic.name
export function LanguageProvider({ children }) {
  const [lang, setState] = useState(() => (read('lang') === 'en' ? 'en' : 'bn'));
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((v) => { write('lang', v); setState(v); }, []);
  const value = useMemo(() => {
    const f = formatters[lang], column = lang === 'en' ? 1 : 0;
    const t = (key, vars = {}) => {
      const text = strings[key]?.[column];
      if (text === undefined) return key;
      return text.replace(/\{(\w+)\}/g, (_, k) => (typeof vars[k] === 'number' ? f.n(vars[k]) : vars[k] ?? ''));
    };
    const pick = (obj, field) => (lang === 'en' && obj?.[`${field}En`]) || obj?.[field] || '';
    return { lang, setLang, toggleLang: () => setLang(lang === 'en' ? 'bn' : 'en'), t, pick, ...f };
  }, [lang, setLang]);
  return <LanguageContext value={value}>{children}</LanguageContext>;
}
