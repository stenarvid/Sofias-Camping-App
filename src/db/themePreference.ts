import type { SQLiteDatabase } from "expo-sqlite";
import { isThemeId, type ThemeId } from "@/src/lib/theme";

export async function readTheme(db: SQLiteDatabase): Promise<ThemeId> {
  // Older installs or removed theme IDs fall back to Sakura without changing
  // the saved preference until the user picks a new theme.
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_preferences WHERE key = ?",
    "theme",
  );
  return isThemeId(row?.value) ? row.value : "spring";
}

export async function saveTheme(db: SQLiteDatabase, theme: ThemeId) {
  if (!isThemeId(theme)) throw new Error("Unknown theme.");
  await db.runAsync(
    "INSERT INTO app_preferences (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    "theme",
    theme,
  );
}
