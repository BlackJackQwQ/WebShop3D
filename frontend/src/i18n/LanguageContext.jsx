import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  translate,
  translateCategory,
  translateRole,
  translations,
} from './translations';

const STORAGE_KEY = 'webshop3d:language';

const LanguageContext = createContext(null);

function detectLanguage() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && translations[stored]) return stored;
  } catch {
    // Storage can be unavailable in private mode.
  }

  try {
    const browser = navigator.language || navigator.languages?.[0] || '';
    if (browser.toLowerCase().startsWith('vi')) return 'vi';
  } catch {
    // Ignore and use the default.
  }

  return DEFAULT_LANGUAGE;
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(detectLanguage);

  useEffect(() => {
    document.documentElement.setAttribute('lang', language);
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Storage can be unavailable in private mode.
    }
  }, [language]);

  const setLanguage = useCallback((next) => {
    setLanguageState(previous => (translations[next] ? next : previous));
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState(previous => (previous === 'en' ? 'vi' : 'en'));
  }, []);

  const t = useCallback((key, vars) => translate(language, key, vars), [language]);

  const categoryLabel = useCallback(
    (name) => translateCategory(language, name),
    [language]
  );

  const roleLabel = useCallback(
    (role) => translateRole(language, role),
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      t,
      categoryLabel,
      roleLabel,
      languages: LANGUAGES,
      currentLanguage: LANGUAGES.find(item => item.id === language) || LANGUAGES[0],
    }),
    [language, setLanguage, toggleLanguage, t, categoryLabel, roleLabel]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return value;
}
