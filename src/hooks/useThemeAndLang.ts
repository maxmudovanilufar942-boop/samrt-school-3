import { useEffect, useState } from 'react';
import { LangCode } from '../utils/i18n';

const THEME_KEY = 'smartschool_theme';
const LANG_KEY = 'smartschool_lang';

export function useThemeAndLang() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(THEME_KEY) === 'dark';
  });

  const [lang, setLang] = useState<LangCode>(() => {
    if (typeof window === 'undefined') return 'uz';
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'ru' || saved === 'en' ? saved : 'uz';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem(THEME_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_KEY, 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  return {
    darkMode,
    setDarkMode,
    toggleDarkMode: () => setDarkMode((prev) => !prev),
    lang,
    setLang,
  };
}
