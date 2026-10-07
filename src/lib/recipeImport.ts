export type RecipeDraft = {
  title: string;
  ingredients: string;
  instructions: string;
  source_url: string;
};
const plain = (value: string) =>
  value
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
function steps(value: any, depth = 0): string[] {
  // Recipe JSON-LD may nest steps, sections and arrays in several shapes.
  // Bound recursion so malformed pages cannot exhaust the stack.
  if (depth > 20) return [];
  if (typeof value === "string") return [plain(value)];
  if (Array.isArray(value))
    return value.flatMap((entry) => steps(entry, depth + 1));
  if (value && typeof value === "object")
    return value.itemListElement
      ? steps(value.itemListElement, depth + 1)
      : steps(value.text ?? value.name, depth + 1);
  return [];
}
export function parseRecipeHtml(html: string, url: string): RecipeDraft {
  if (html.length > 2_000_000)
    throw new Error("This page is too large. Add the recipe manually instead.");
  // Read structured Recipe data only; page markup and embedded JavaScript
  // must never be executed inside the app.
  const scripts = html.matchAll(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const script of scripts) {
    let data: any;
    try {
      data = JSON.parse(script[1]);
    } catch {
      continue;
    }
    const pending = [data];
    let visited = 0;
    while (pending.length && visited++ < 10000) {
      const node = pending.pop();
      if (!node || typeof node !== "object") continue;
      const types = Array.isArray(node["@type"])
        ? node["@type"]
        : [node["@type"]];
      if (
        types.some(
          (type: unknown) =>
            typeof type === "string" && /(^|\/)Recipe$/.test(type),
        ) &&
        typeof node.name === "string"
      ) {
        return {
          title: plain(node.name).slice(0, 160),
          ingredients: steps(node.recipeIngredient).join("\n"),
          instructions: steps(node.recipeInstructions).join("\n\n"),
          source_url: url,
        };
      }
      if (Array.isArray(node)) pending.push(...node);
      else
        pending.push(
          ...Object.values(node).filter(
            (value) => value && typeof value === "object",
          ),
        );
    }
  }
  throw new Error(
    "No structured recipe found. This site may block imports. Paste the ingredients and steps manually and keep the source link.",
  );
}
export async function importRecipeUrl(input: string, signal?: AbortSignal) {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Enter a valid recipe URL.");
  }
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("Use a public https recipe URL.");
  const response = await fetch(url.toString(), { signal });
  if (!response.ok)
    throw new Error(
      "The website could not be read. Add the recipe manually instead.",
    );
  if (Number(response.headers.get("content-length")) > 2_000_000)
    throw new Error("Page too large to import.");
  return parseRecipeHtml(await response.text(), url.toString());
}
