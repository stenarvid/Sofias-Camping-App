import type { SQLiteDatabase } from "expo-sqlite";
import { makeId } from "@/src/lib/id";
// Recipes are local records. A source URL identifies where one came from; it
// is not needed to open a recipe after import.
export type Recipe = {
  id: string;
  title: string;
  ingredients: string;
  instructions: string;
  notes: string;
  image_uri: string | null;
  source_url: string | null;
  tried: number;
  created_at: string;
  updated_at: string;
};
export function listRecipes(db: SQLiteDatabase) {
  return db.getAllAsync<Recipe>(
    "SELECT * FROM recipes ORDER BY updated_at DESC",
  );
}
export function getRecipe(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Recipe>("SELECT * FROM recipes WHERE id=?", id);
}
export async function saveRecipe(
  db: SQLiteDatabase,
  input: Omit<Recipe, "id" | "created_at" | "updated_at"> & { id?: string },
) {
  if (!input.title.trim() || input.title.length > 160)
    throw new Error("Give the recipe a title of 1–160 characters.");
  if (
    input.ingredients.length > 30000 ||
    input.instructions.length > 50000 ||
    input.notes.length > 10000
  )
    throw new Error("This recipe is too long. Shorten it before saving.");
  if (input.source_url && !/^https?:\/\//i.test(input.source_url))
    throw new Error("Use an http or https source URL.");
  const id = input.id || makeId("recipe");
  const now = new Date().toISOString();
  if (input.id) {
    const result = await db.runAsync(
      "UPDATE recipes SET title=?,ingredients=?,instructions=?,notes=?,image_uri=?,source_url=?,tried=?,updated_at=? WHERE id=?",
      input.title.trim(),
      input.ingredients.trim(),
      input.instructions.trim(),
      input.notes.trim(),
      input.image_uri,
      input.source_url,
      input.tried ? 1 : 0,
      now,
      id,
    );
    if (!result.changes) throw new Error("This recipe no longer exists.");
  } else
    await db.runAsync(
      "INSERT INTO recipes (id,title,ingredients,instructions,notes,image_uri,source_url,tried,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
      id,
      input.title.trim(),
      input.ingredients.trim(),
      input.instructions.trim(),
      input.notes.trim(),
      input.image_uri,
      input.source_url,
      input.tried ? 1 : 0,
      now,
      now,
    );
  return id;
}
export function deleteRecipe(db: SQLiteDatabase, id: string) {
  return db.runAsync("DELETE FROM recipes WHERE id=?", id);
}
