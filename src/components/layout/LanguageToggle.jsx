import { Languages } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export default function LanguageToggle({ className = "" }) {
  const { language, setLanguage } = useLanguage();
  const bangla = language === "bn";
  return (
    <button
      type="button"
      translate="no"
      className={`lang-toggle ${className}`.trim()}
      lang={bangla ? "en" : "bn"}
      aria-label={bangla ? "Switch to English" : "বাংলায় দেখুন"}
      onClick={() => setLanguage(bangla ? "en" : "bn")}
    >
      <Languages size={18} aria-hidden="true" />
      <span>{bangla ? "English" : "বাংলা"}</span>
    </button>
  );
}
