import type { SQLiteDatabase } from "expo-sqlite";
import { makeId } from "@/src/lib/id";

// Called inside a transaction, both on upgrade and when importing older backups.
export async function mergeLegacyJournals(db: SQLiteDatabase) {
  const journals = await db.getAllAsync<any>("SELECT * FROM journals");
  for (const journal of journals) {
    // Legacy journal IDs usually become trip IDs. A collision can occur when
    // importing old data alongside a trip, so preserve both records.
    const collision = await db.getFirstAsync(
      "SELECT id FROM trips WHERE id = ?",
      journal.id,
    );
    const id = collision ? makeId("trip") : journal.id;
    await db.runAsync(
      `INSERT INTO trips
      (id,name,start_date,status,created_at,updated_at,latitude,longitude,pin_sticker,pin_color,place_name,legacy_journal_id)
      VALUES (?,?,?,'completed',?,?,?,?,?,?,?,?)`,
      id,
      journal.title,
      journal.created_at.slice(0, 10),
      journal.created_at,
      journal.updated_at,
      journal.latitude,
      journal.longitude,
      journal.pin_sticker,
      journal.pin_color,
      journal.place_name,
      journal.id,
    );
    await db.runAsync(
      `INSERT INTO trip_posts (id,trip_id,image_uri,description,emoji,mood,created_at)
      SELECT id,?,image_uri,description,emoji,mood,created_at FROM journal_posts WHERE journal_id = ?`,
      id,
      journal.id,
    );
  }
  // Remove the old rows only after their trip and posts have been copied.
  await db.execAsync("DELETE FROM journal_posts; DELETE FROM journals;");
}
