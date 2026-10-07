import type { SQLiteDatabase } from "expo-sqlite";
import { File, Paths } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { extensionFromUri, restorePhoto } from "./photos";
import { validateItemTree } from "./itemTree";
import { validatePackingDetails } from "./packing";
import { validatePinSticker, validatePinDetails } from "./pinStickers";
import { validateJournal } from "@/src/db/journals";

import { mergeLegacyJournals } from "@/src/db/mergeJournals";
const VERSION = 8;

type Attachment = { uri: string; extension: string; base64: string };
type Backup = {
  app: "Uteliv" | "CampMate";
  version: number;
  exportedAt: string;
  data: Record<string, any[]>;
  attachments: Attachment[];
};

// Keep legacy journal tables for importing older exports, even though trips
// are now the user's single source of adventure history.
const tables = [
  "categories",
  "owned_items",
  "kits",
  "kit_items",
  "trips",
  "trip_items",
  "trip_photos",
  "journals",
  "journal_posts",
  "trip_posts",
  "recipes",
  "reminders",
] as const;

export async function createBackup(db: SQLiteDatabase) {
  const data: Record<string, any[]> = {};
  for (const table of tables)
    data[table] = await db.getAllAsync<any>(`SELECT * FROM ${table}`);

  const uris = new Set<string>();
  data.owned_items.forEach((r) => r.image_uri && uris.add(r.image_uri));
  data.kits.forEach((r) => r.image_uri && uris.add(r.image_uri));
  data.trip_photos.forEach((r) => r.uri && uris.add(r.uri));
  data.trip_posts.forEach((r) => r.image_uri && uris.add(r.image_uri));
  data.recipes.forEach((r) => r.image_uri && uris.add(r.image_uri));
  // Native notification IDs belong to this device and cannot be reused on restore.
  data.reminders = data.reminders.map((r) => ({ ...r, notification_id: null }));
  data.journal_posts.forEach((r) => r.image_uri && uris.add(r.image_uri));
  const attachments: Attachment[] = [];
  for (const uri of uris) {
    try {
      const file = new File(uri);
      if (file.exists)
        attachments.push({
          uri,
          extension: extensionFromUri(uri),
          base64: await file.base64(),
        });
    } catch {
      /* keep backup usable even if one old photo is missing */
    }
  }
  const payload: Backup = {
    app: "Uteliv",
    version: VERSION,
    exportedAt: new Date().toISOString(),
    data,
    attachments,
  };
  const file = new File(
    Paths.cache,
    `Uteliv-backup-${new Date().toISOString().slice(0, 10)}.json`,
  );
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(payload));
  if (await Sharing.isAvailableAsync())
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      dialogTitle: "Export Uteliv backup",
    });
  return file.uri;
}

export async function importBackup(db: SQLiteDatabase) {
  const result = await DocumentPicker.getDocumentAsync({
    type: "application/json",
    copyToCacheDirectory: true,
  });
  if (result.canceled) return false;
  const file = new File(result.assets[0].uri);
  const backup = JSON.parse(await file.text()) as Backup;
  if (
    !backup ||
    (backup.app !== "Uteliv" && backup.app !== "CampMate") ||
    ![1, 2, 3, 4, 5, 6, 7, VERSION].includes(backup.version) ||
    !backup.data ||
    typeof backup.data !== "object" ||
    Array.isArray(backup.data)
  )
    throw new Error("This is not a supported Uteliv backup.");
  // Missing tables are not empty tables: reject truncated exports before any deletion.
  for (const table of tables) {
    const rows = backup.data[table];
    const optionalLegacyTable =
      (backup.version < 4 &&
        (table === "journals" || table === "journal_posts")) ||
      (backup.version < 7 && table === "trip_posts") ||
      (backup.version < 8 && (table === "recipes" || table === "reminders"));
    if (rows === undefined && optionalLegacyTable) continue;
    if (
      !Array.isArray(rows) ||
      rows.some((row) => !row || typeof row !== "object" || Array.isArray(row))
    ) {
      throw new Error(
        `The backup is incomplete or damaged (${table}). Your current data has not been replaced.`,
      );
    }
  }
  if (backup.attachments !== undefined && !Array.isArray(backup.attachments))
    throw new Error("The backup attachments are damaged.");
  // Check linked item trees and user-entered fields before the transaction
  // that replaces any rows. This also catches cycles in imported sub-items.
  for (const journal of backup.data.journals || []) {
    validateJournal(journal.title, journal.latitude, journal.longitude);
    validatePinSticker(journal.pin_sticker ?? "");
    validatePinDetails(journal.pin_color ?? "", journal.place_name ?? "");
  }
  for (const table of ["owned_items", "trip_items"]) {
    for (const item of backup.data[table] || [])
      validatePackingDetails(item.quantity ?? 1, item.fill_percent ?? null);
  }
  validateItemTree(
    (backup.data.owned_items || []).map((item) => ({
      id: item.id,
      parent_item_id: item.parent_item_id ?? null,
    })),
  );
  const tripItems = backup.data.trip_items || [];
  validateItemTree(
    tripItems.map((item) => ({
      id: item.id,
      parent_item_id: item.parent_item_id ?? null,
    })),
  );
  for (const item of tripItems) {
    if (
      item.parent_item_id &&
      !tripItems.some(
        (parent) =>
          parent.id === item.parent_item_id && parent.trip_id === item.trip_id,
      )
    )
      throw new Error("A checklist sub-item belongs to a different trip.");
  }

  for (const trip of backup.data.trips) {
    validatePinSticker(trip.pin_sticker ?? "");
    validatePinDetails(trip.pin_color ?? "", trip.place_name ?? "");
    if (trip.latitude != null || trip.longitude != null)
      validateJournal(trip.name, trip.latitude, trip.longitude);
  }
  for (const recipe of backup.data.recipes || []) {
    if (
      typeof recipe.title !== "string" ||
      !recipe.title.trim() ||
      recipe.title.length > 160 ||
      typeof recipe.ingredients !== "string" ||
      typeof recipe.instructions !== "string" ||
      typeof recipe.notes !== "string" ||
      (recipe.source_url && !/^https?:\/\//i.test(recipe.source_url))
    )
      throw new Error("Invalid recipe in backup.");
  }
  for (const reminder of backup.data.reminders || []) {
    if (
      typeof reminder.label !== "string" ||
      !reminder.label.trim() ||
      !Number.isFinite(Date.parse(reminder.due_at))
    )
      throw new Error("Invalid reminder in backup.");
  }
  // Restored files get new local URIs; every image reference below is rewritten.
  const uriMap = new Map<string, string>();
  for (const a of backup.attachments || []) {
    try {
      uriMap.set(a.uri, restorePhoto(a.base64, a.extension, "import"));
    } catch {
      /* skip corrupt attachment */
    }
  }
  const mappedItems = (backup.data.owned_items || []).map((r) => ({
    ...r,
    image_uri: r.image_uri ? uriMap.get(r.image_uri) || null : null,
  }));
  const mappedKits = (backup.data.kits || []).map((r) => ({
    ...r,
    image_uri: r.image_uri ? uriMap.get(r.image_uri) || null : null,
  }));
  const mappedPhotos = (backup.data.trip_photos || [])
    .filter((r) => uriMap.has(r.uri))
    .map((r) => ({ ...r, uri: uriMap.get(r.uri)! }));
  const mappedPosts = (backup.data.journal_posts || []).map((r) => ({
    ...r,
    image_uri: r.image_uri ? uriMap.get(r.image_uri) || null : null,
  }));

  // Replace database rows as one unit. A failed insert rolls back the user's
  // existing inventory, trips and journals rather than leaving half an import.
  await db.withTransactionAsync(async () => {
    await db.execAsync(
      "DELETE FROM recipes; DELETE FROM reminders; DELETE FROM journal_posts; DELETE FROM journals;",
    );
    await db.execAsync(
      "DELETE FROM trip_photos; DELETE FROM trip_items; DELETE FROM trips; DELETE FROM kit_items; DELETE FROM kits; DELETE FROM owned_items; DELETE FROM categories;",
    );
    for (const r of backup.data.categories || [])
      await db.runAsync(
        "INSERT INTO categories (id,name,icon,created_at) VALUES (?,?,?,?)",
        r.id,
        r.name,
        r.icon,
        r.created_at,
      );
    for (const r of mappedItems)
      await db.runAsync(
        "INSERT INTO owned_items (id,name,description,category_id,image_uri,created_at) VALUES (?,?,?,?,?,?)",
        r.id,
        r.name,
        r.description,
        r.category_id,
        r.image_uri,
        r.created_at,
      );
    // Restore links after all items exist, regardless of their order in the backup.
    for (const r of mappedItems)
      if (r.parent_item_id)
        await db.runAsync(
          "UPDATE owned_items SET parent_item_id = ? WHERE id = ?",
          r.parent_item_id,
          r.id,
        );
    for (const r of mappedKits)
      await db.runAsync(
        "INSERT INTO kits (id,name,description,image_uri,created_at,updated_at) VALUES (?,?,?,?,?,?)",
        r.id,
        r.name,
        r.description,
        r.image_uri,
        r.created_at,
        r.updated_at,
      );
    for (const r of backup.data.kit_items || [])
      await db.runAsync(
        "INSERT INTO kit_items (kit_id,owned_item_id,is_essential) VALUES (?,?,?)",
        r.kit_id,
        r.owned_item_id,
        r.is_essential,
      );
    for (const r of backup.data.trips || [])
      await db.runAsync(
        "INSERT INTO trips (id,name,kit_id,kit_name,start_date,end_date,status,journal_text,rating,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        r.id,
        r.name,
        r.kit_id,
        r.kit_name,
        r.start_date,
        r.end_date,
        r.status,
        r.journal_text,
        r.rating,
        r.created_at,
      );
    for (const r of backup.data.trips)
      await db.runAsync(
        "UPDATE trips SET latitude=?,longitude=?,pin_sticker=?,pin_color=?,place_name=?,updated_at=?,legacy_journal_id=? WHERE id=?",
        r.latitude ?? null,
        r.longitude ?? null,
        r.pin_sticker ?? "",
        r.pin_color ?? "",
        r.place_name ?? "",
        r.updated_at ?? null,
        r.legacy_journal_id ?? null,
        r.id,
      );
    for (const r of backup.data.trip_items || [])
      await db.runAsync(
        "INSERT INTO trip_items (id,trip_id,owned_item_id,name,category_id,category_name,category_icon,is_essential,is_packed,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)",
        r.id,
        r.trip_id,
        r.owned_item_id,
        r.name,
        r.category_id,
        r.category_name,
        r.category_icon,
        r.is_essential,
        r.is_packed,
        r.sort_order,
      );
    for (const r of tripItems)
      if (r.parent_item_id)
        await db.runAsync(
          "UPDATE trip_items SET parent_item_id = ? WHERE id = ?",
          r.parent_item_id,
          r.id,
        );
    for (const r of mappedItems)
      await db.runAsync(
        "UPDATE owned_items SET quantity = ?, fill_percent = ? WHERE id = ?",
        r.quantity ?? 1,
        r.fill_percent ?? null,
        r.id,
      );
    for (const r of tripItems)
      await db.runAsync(
        "UPDATE trip_items SET quantity = ?, fill_percent = ? WHERE id = ?",
        r.quantity ?? 1,
        r.fill_percent ?? null,
        r.id,
      );
    for (const r of mappedPhotos)
      await db.runAsync(
        "INSERT INTO trip_photos (id,trip_id,uri) VALUES (?,?,?)",
        r.id,
        r.trip_id,
        r.uri,
      );
    for (const r of backup.data.journals || [])
      await db.runAsync(
        "INSERT INTO journals (id,title,latitude,longitude,created_at,updated_at,pin_sticker,pin_color,place_name) VALUES (?,?,?,?,?,?,?,?,?)",
        r.id,
        r.title,
        r.latitude,
        r.longitude,
        r.created_at,
        r.updated_at,
        r.pin_sticker ?? "",
        r.pin_color ?? "",
        r.place_name ?? "",
      );
    for (const r of mappedPosts)
      await db.runAsync(
        "INSERT INTO journal_posts (id,journal_id,image_uri,description,emoji,mood,created_at) VALUES (?,?,?,?,?,?,?)",
        r.id,
        r.journal_id,
        r.image_uri,
        r.description,
        r.emoji,
        r.mood,
        r.created_at,
      );
    for (const r of backup.data.trip_posts || [])
      await db.runAsync(
        "INSERT INTO trip_posts (id,trip_id,image_uri,description,emoji,mood,created_at) VALUES (?,?,?,?,?,?,?)",
        r.id,
        r.trip_id,
        r.image_uri ? uriMap.get(r.image_uri) || null : null,
        r.description,
        r.emoji,
        r.mood,
        r.created_at,
      );
    for (const r of backup.data.trips)
      await db.runAsync(
        "UPDATE trips SET scheduled_at=?,ready_at=? WHERE id=?",
        r.scheduled_at ?? null,
        r.ready_at ?? null,
        r.id,
      );
    for (const r of backup.data.recipes || [])
      await db.runAsync(
        "INSERT INTO recipes (id,title,ingredients,instructions,notes,image_uri,source_url,tried,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        r.id,
        r.title,
        r.ingredients,
        r.instructions,
        r.notes,
        r.image_uri ? uriMap.get(r.image_uri) || null : null,
        r.source_url,
        r.tried,
        r.created_at,
        r.updated_at,
      );
    for (const r of backup.data.reminders || [])
      await db.runAsync(
        "INSERT INTO reminders (id,trip_id,label,due_at,notification_id) VALUES (?,?,?,?,NULL)",
        r.id,
        r.trip_id,
        r.label,
        r.due_at,
      );
    await mergeLegacyJournals(db);
  });
  return true;
}
