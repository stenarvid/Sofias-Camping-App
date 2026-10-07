import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { Recipe } from "@/src/db/recipes";
// Escape user-entered recipe text before placing it in the shared HTML file.
const escape = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
export async function shareRecipeFile(recipe: Recipe) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error(
      "File sharing is unavailable on this device. Use Share text instead.",
    );
  let photo = "";
  if (recipe.image_uri) {
    // Embed the photo so the recipient can open one self-contained file.
    const image = new File(recipe.image_uri);
    if (image.exists)
      photo = `<img alt="Recipe photo" style="max-width:100%" src="data:${image.type || "image/jpeg"};base64,${await image.base64()}">`;
  }
  const file = new File(Paths.cache, "CampMate-recipe.html");
  file.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${escape(recipe.title)}</title></head><body style="font-family:system-ui;max-width:720px;margin:auto;padding:24px"><h1>${escape(recipe.title)}</h1>${photo}<h2>Ingredients</h2><pre style="white-space:pre-wrap">${escape(recipe.ingredients)}</pre><h2>Instructions</h2><pre style="white-space:pre-wrap">${escape(recipe.instructions)}</pre><h2>Notes</h2><pre style="white-space:pre-wrap">${escape(recipe.notes)}</pre><p>Source: ${escape(recipe.source_url || "Personal recipe")}</p></body></html>`,
  );
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/html",
    dialogTitle: "Share recipe with photo",
  });
}
