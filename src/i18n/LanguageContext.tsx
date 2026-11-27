import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LangCode, StringKey, strings } from './strings';

const LANG_KEY = '@babyrecovery_lang';

interface LanguageContextValue {
  lang: LangCode;
  t: (key: StringKey) => string;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'bn',
  t: key => strings.bn[key],
  toggleLang: () => {},
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [lang, setLang] = useState<LangCode>('bn');

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY).then(saved => {
      if (saved === 'en' || saved === 'bn') setLang(saved);
    });
  }, []);

  const toggleLang = () => {
    setLang(prev => {
      const next: LangCode = prev === 'bn' ? 'en' : 'bn';
      AsyncStorage.setItem(LANG_KEY, next);
      return next;
    });
  };

  const t = (key: StringKey) => strings[lang][key];

  return (
    <LanguageContext.Provider value={{ lang, t, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLang = () => useContext(LanguageContext);
