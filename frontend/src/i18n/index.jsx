import { createContext, useContext, useState } from 'react';
import mr from './mr.json';
import en from './en.json';

const dictionaries = { mr, en };
const I18nContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('bg_lang') || 'mr');

  const toggleLanguage = () => {
    setLang((prev) => {
      const next = prev === 'mr' ? 'en' : 'mr';
      localStorage.setItem('bg_lang', next);
      return next;
    });
  };

  const t = (key, vars = {}) => {
    const parts = key.split('.');
    let value = dictionaries[lang];
    for (const part of parts) {
      value = value?.[part];
    }
    if (typeof value !== 'string') return key;
    return Object.entries(vars).reduce(
      (str, [k, v]) => str.replaceAll(`{{${k}}}`, String(v)),
      value
    );
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, toggleLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside LanguageProvider');
  return ctx;
}

export function formatINR(amount, lang = 'mr') {
  const locale = lang === 'mr' ? 'mr-IN-u-nu-deva' : 'en-IN';
  return `₹${Number(amount || 0).toLocaleString(locale, { maximumFractionDigits: 2 })}`;
}

export function formatNum(num, lang = 'mr') {
  const locale = lang === 'mr' ? 'mr-IN-u-nu-deva' : 'en-IN';
  return Number(num || 0).toLocaleString(locale);
}
