import type { SQLiteDatabase } from "expo-sqlite";
import type { Journal, JournalPost } from "@/src/types/models";
import { makeId } from "@/src/lib/id";
import { validatePinSticker, validatePinDetails } from "@/src/lib/pinStickers";

// "Journal" is the map and post view of a trip. These queries deliberately
// read trips/trip_posts; there is no second journal to keep in sync.
export function validateJournal(
  title: string,
  latitude: number,
  longitude: number,
) {
  if (!title.trim() || title.trim().length > 120)
    throw new Error("Give your journal a title of 1–120 characters.");
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  )
    throw new Error("Choose a valid spot on the map.");
}

export function listJournals(db: SQLiteDatabase) {
  return db.getAllAsync<Journal>(`SELECT j.*, j.name AS title, COALESCE(j.updated_at,j.created_at) AS updated_at, (SELECT COUNT(*) FROM trip_posts p WHERE p.trip_id = j.id) AS post_count,
    (SELECT image_uri FROM trip_posts p WHERE p.trip_id = j.id AND image_uri IS NOT NULL ORDER BY created_at DESC, rowid DESC LIMIT 1) AS cover_uri
    FROM trips j ORDER BY COALESCE(j.updated_at,j.created_at) DESC, j.rowid DESC`);
}

export function getJournal(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Journal>(
    "SELECT *, name AS title, COALESCE(updated_at,created_at) AS updated_at FROM trips WHERE id = ?",
    id,
  );
}

export async function createJournal(
  db: SQLiteDatabase,
  input: {
    title: string;
    latitude: number;
    longitude: number;
    pinSticker?: string;
    pinColor?: string;
    placeName?: string;
  },
) {
  validateJournal(input.title, input.latitude, input.longitude);
  validatePinSticker(input.pinSticker ?? "");
  validatePinDetails(input.pinColor ?? "", input.placeName ?? "");
  const id = makeId("journal");
  const now = new Date().toISOString();
  await db.runAsync(
    "INSERT INTO trips (id,name,latitude,longitude,created_at,updated_at,pin_sticker,pin_color,place_name,start_date,status) VALUES (?,?,?,?,?,?,?,?,?,?,'active')",
    id,
    input.title.trim(),
    input.latitude,
    input.longitude,
    now,
    now,
    input.pinSticker ?? "",
    input.pinColor ?? "",
    (input.placeName ?? "").trim(),
    now.slice(0, 10),
  );
  return id;
}

export async function setJournalPinSticker(
  db: SQLiteDatabase,
  id: string,
  sticker: string,
) {
  validatePinSticker(sticker);
  const result = await db.runAsync(
    "UPDATE trips SET pin_sticker = ? WHERE id = ?",
    sticker,
    id,
  );
  if (!result.changes) throw new Error("This journal no longer exists.");
}

export function listJournalPosts(db: SQLiteDatabase, journalId: string) {
  return db.getAllAsync<JournalPost>(
    "SELECT *, trip_id AS journal_id FROM trip_posts WHERE trip_id = ? ORDER BY created_at DESC, rowid DESC",
    journalId,
  );
}

export async function addJournalPost(
  db: SQLiteDatabase,
  input: {
    journalId: string;
    imageUri: string | null;
    description: string;
    emoji: string;
    mood: string;
  },
) {
  if (!input.description.trim() && !input.imageUri && !input.mood.trim())
    throw new Error("Add a photo, description or mood to your post.");
  if (
    input.description.length > 1000 ||
    input.mood.length > 160 ||
    input.emoji.length > 32
  )
    throw new Error(
      "Keep your description under 1000 characters, mood under 160, and emoji under 32.",
    );
  const id = makeId("post");
  const now = new Date().toISOString();
  // Refresh the parent trip's sort time together with the new post so the
  // latest journal activity moves to the top of the map/list history.
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "INSERT INTO trip_posts (id,trip_id,image_uri,description,emoji,mood,created_at) VALUES (?,?,?,?,?,?,?)",
      id,
      input.journalId,
      input.imageUri,
      input.description.trim(),
      input.emoji.trim() || "🏕️",
      input.mood.trim(),
      now,
    );
    await db.runAsync(
      "UPDATE trips SET updated_at = ? WHERE id = ?",
      now,
      input.journalId,
    );
  });
  return id;
}

export async function deleteJournal(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM trips WHERE id = ?", id);
}

export async function deleteJournalPost(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM trip_posts WHERE id = ?", id);
}

export async function updateJournalPlace(
  db: SQLiteDatabase,
  id: string,
  input: { sticker: string; color: string; placeName: string },
) {
  validatePinSticker(input.sticker);
  validatePinDetails(input.color, input.placeName);
  const result = await db.runAsync(
    "UPDATE trips SET pin_sticker = ?, pin_color = ?, place_name = ? WHERE id = ?",
    input.sticker,
    input.color,
    input.placeName.trim(),
    id,
  );
  if (!result.changes) throw new Error("This journal no longer exists.");
}

export async function setTripLocation(
  db: SQLiteDatabase,
  id: string,
  latitude: number,
  longitude: number,
) {
  validateJournal("Trip", latitude, longitude);
  const result = await db.runAsync(
    "UPDATE trips SET latitude = ?, longitude = ? WHERE id = ?",
    latitude,
    longitude,
    id,
  );
  if (!result.changes) throw new Error("Trip no longer exists.");
}
export async function createPlainTrip(
  db: SQLiteDatabase,
  name: string,
  startDate: string,
) {
  if (!name.trim() || name.trim().length > 120)
    throw new Error("Give your trip a name of 1-120 characters.");
  const id = makeId("trip");
  await db.runAsync(
    "INSERT INTO trips (id,name,start_date,created_at) VALUES (?,?,?,?)",
    id,
    name.trim(),
    startDate,
    new Date().toISOString(),
  );
  return id;
}
