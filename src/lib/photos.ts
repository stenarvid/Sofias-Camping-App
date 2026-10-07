import { Directory, File, Paths } from "expo-file-system";
import { makeId } from "./id";

// Picked images may live in a temporary cache. Copies in the app's document
// directory remain available to journal posts, recipes and backup export.
const photoDir = new Directory(Paths.document, "campmate-photos");

function ensurePhotoDir() {
  if (!photoDir.exists) photoDir.create({ intermediates: true });
}

export function extensionFromUri(uri: string) {
  const clean = uri.split("?")[0];
  const match = clean.match(/\.([a-zA-Z0-9]+)$/);
  return match?.[1] || "jpg";
}

function decodeBase64(input: string) {
  // Expo FileSystem writes byte arrays; backup attachments arrive as base64 text.
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const clean = input.replace(/[^A-Za-z0-9+/=]/g, "");
  const out: number[] = [];
  let i = 0;
  while (i < clean.length) {
    const e1 = chars.indexOf(clean.charAt(i++));
    const e2 = chars.indexOf(clean.charAt(i++));
    const c3 = clean.charAt(i++);
    const c4 = clean.charAt(i++);
    const e3 = c3 === "=" ? 64 : chars.indexOf(c3);
    const e4 = c4 === "=" ? 64 : chars.indexOf(c4);
    out.push((e1 << 2) | (e2 >> 4));
    if (e3 !== 64) out.push(((e2 & 15) << 4) | (e3 >> 2));
    if (e4 !== 64) out.push(((e3 & 3) << 6) | e4);
  }
  return Uint8Array.from(out);
}

export function persistPhoto(sourceUri: string, prefix = "photo") {
  ensurePhotoDir();
  const source = new File(sourceUri);
  const target = new File(
    photoDir,
    `${makeId(prefix)}.${extensionFromUri(sourceUri)}`,
  );
  source.copy(target);
  return target.uri;
}

export function restorePhoto(
  base64: string,
  extension = "jpg",
  prefix = "restored",
) {
  ensurePhotoDir();
  const target = new File(photoDir, `${makeId(prefix)}.${extension}`);
  target.create();
  target.write(decodeBase64(base64));
  return target.uri;
}
