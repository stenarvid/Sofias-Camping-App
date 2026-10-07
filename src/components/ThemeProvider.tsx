import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import { useSQLiteContext } from "expo-sqlite";
import { themes, type ThemeId, type Palette } from "@/src/lib/theme";
import { readTheme, saveTheme } from "@/src/db/themePreference";

const ThemeContext = createContext<{
  colors: Palette;
  theme: ThemeId;
  setTheme: (theme: ThemeId) => Promise<void>;
} | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [theme, updateTheme] = useState<ThemeId>("spring");
  const [ready, setReady] = useState(false);
  // Wait for the saved choice before showing navigation, avoiding a flash of
  // the default palette when the user selected another season or theme.
  useEffect(() => {
    readTheme(db)
      .then(updateTheme)
      .catch(() => {})
      .finally(() => setReady(true));
  }, [db]);
  const setTheme = async (next: ThemeId) => {
    await saveTheme(db, next);
    updateTheme(next);
  };
  if (!ready) return null;
  return (
    <ThemeContext.Provider value={{ colors: themes[theme], theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("ThemeProvider is missing.");
  return context;
}
