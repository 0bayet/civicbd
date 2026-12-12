import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createDomTranslator } from "@/i18n/engine";
import { translateToBengali } from "@/i18n/dictionary";

const STORAGE_KEY = "civicbd-language";
const LanguageContext = createContext(null);

function readStored() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "bn" ? "bn" : "en";
  } catch {
    return "en";
  }
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(readStored);

  const setLanguage = useCallback((next) => {
    const value = next === "bn" ? "bn" : "en";
    setLanguageState(value);
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === "bn" ? "bn" : "en";
    if (language !== "bn") return undefined;
    const translator = createDomTranslator(translateToBengali, document.body);
    translator.start();
    return () => translator.stop();
  }, [language]);

  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside <LanguageProvider>");
  return context;
}
