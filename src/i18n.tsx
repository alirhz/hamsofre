import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";

export type Language = "en" | "fa";

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (persian: string, english: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    const savedLanguage = window.localStorage.getItem("hamsofre_language");
    return savedLanguage === "fa" ? "fa" : "en";
  });

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    window.localStorage.setItem("hamsofre_language", language);
    document.title = language === "fa"
      ? "هم‌سفره | دستیار هوشمند آشپزی و برنامه‌ریزی غذایی با هوش مصنوعی"
      : "HamSofre | AI Cooking Assistant and Meal Planner";
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) {
      description.content = language === "fa"
        ? "هم‌سفره، دستیار آشپزی ایرانی و برنامه‌ریزی هوشمند غذایی با هوش مصنوعی است."
        : "HamSofre is your AI-powered cooking assistant and meal planner. Discover recipes, plan meals, and make the most of your ingredients.";
    }
  }, [language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t: (persian: string, english: string) => (language === "fa" ? persian : english),
    }),
    [language],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
