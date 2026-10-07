import type { SQLiteDatabase } from "expo-sqlite";
import type {
  Category,
  Kit,
  KitItemRow,
  OwnedItem,
  Trip,
  TripItem,
  TripPhoto,
} from "@/src/types/models";
import { makeId } from "@/src/lib/id";
import {
  descendants,
  indexChildren,
  validateItemTree,
} from "@/src/lib/itemTree";
import { validatePackingDetails } from "@/src/lib/packing";
import { localDate } from "@/src/db/planning";

export const nowIso = () => new Date().toISOString();

export async function getHomeSummary(db: SQLiteDatabase) {
  const currentTime = new Date();
  const counts = await db.getFirstAsync<{
    trips: number;
    kits: number;
    items: number;
  }>(`
    SELECT (SELECT COUNT(*) FROM trips) AS trips,
           (SELECT COUNT(*) FROM kits) AS kits,
           (SELECT COUNT(*) FROM owned_items) AS items
  `);
  // Prefer the next departure; otherwise show the most recently created active trip.
  // Date-only trips compare against the user's local calendar day.
  const active = await db.getFirstAsync<Trip>(
    `
    SELECT t.*,
      (SELECT COUNT(*) FROM trip_items WHERE trip_id = t.id AND is_packed = 1) AS packed_count,
      (SELECT COUNT(*) FROM trip_items WHERE trip_id = t.id) AS total_count
    FROM trips t WHERE t.status = 'active'
    ORDER BY
      CASE WHEN (t.scheduled_at IS NOT NULL AND t.scheduled_at > ?) OR (t.scheduled_at IS NULL AND t.start_date > ?) THEN 0 ELSE 1 END,
      CASE WHEN (t.scheduled_at IS NOT NULL AND t.scheduled_at > ?) OR (t.scheduled_at IS NULL AND t.start_date > ?) THEN COALESCE(t.scheduled_at, t.start_date) END,
      t.created_at DESC LIMIT 1
  `,
    currentTime.toISOString(),
    localDate(currentTime),
    currentTime.toISOString(),
    localDate(currentTime),
  );
  return { counts: counts ?? { trips: 0, kits: 0, items: 0 }, active };
}

export async function listCategories(db: SQLiteDatabase) {
  return db.getAllAsync<Category>(
    "SELECT * FROM categories ORDER BY name COLLATE NOCASE",
  );
}

export async function saveCategory(
  db: SQLiteDatabase,
  category: Pick<Category, "name" | "icon"> & { id?: string },
) {
  if (category.id) {
    await db.runAsync(
      "UPDATE categories SET name = ?, icon = ? WHERE id = ?",
      category.name.trim(),
      category.icon,
      category.id,
    );
    return category.id;
  }
  const id = makeId("cat");
  await db.runAsync(
    "INSERT INTO categories (id, name, icon, created_at) VALUES (?, ?, ?, ?)",
    id,
    category.name.trim(),
    category.icon,
    nowIso(),
  );
  return id;
}

export async function deleteCategory(db: SQLiteDatabase, id: string) {
  const used = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM owned_items WHERE category_id = ?",
    id,
  );
  if ((used?.count ?? 0) > 0)
    throw new Error("Move or delete the items in this category first.");
  await db.runAsync("DELETE FROM categories WHERE id = ?", id);
}

export async function listOwnedItems(db: SQLiteDatabase) {
  return db.getAllAsync<OwnedItem>(`
    SELECT i.*, c.name AS category_name, c.icon AS category_icon
    FROM owned_items i JOIN categories c ON c.id = i.category_id
    ORDER BY c.name COLLATE NOCASE, i.name COLLATE NOCASE
  `);
}

export async function getOwnedItem(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<OwnedItem>(
    "SELECT * FROM owned_items WHERE id = ?",
    id,
  );
}

export async function saveOwnedItem(
  db: SQLiteDatabase,
  input: {
    id?: string;
    name: string;
    description?: string;
    categoryId: string;
    imageUri?: string | null;
    parentId?: string | null;
    childIds?: string[];
    newChildren?: string[];
    quantity?: number;
    fillPercent?: number | null;
  },
) {
  const id = input.id ?? makeId("item");
  // Validate the proposed parent/child tree before writing any of its links.
  // This also rejects a child being moved under one of its descendants.
  await db.withTransactionAsync(async () => {
    const items = await listOwnedItems(db);
    const existing = items.find((item) => item.id === id);
    if (input.id && !existing) throw new Error("This item no longer exists.");
    const quantity = input.quantity ?? existing?.quantity ?? 1;
    const fillPercent =
      input.fillPercent === undefined
        ? (existing?.fill_percent ?? null)
        : input.fillPercent;
    validatePackingDetails(quantity, fillPercent);
    const parentId =
      input.parentId === undefined
        ? (existing?.parent_item_id ?? null)
        : input.parentId;
    const tree = items
      .filter((item) => item.id !== id)
      .map((item) => ({ ...item }));
    tree.push({ id, parent_item_id: parentId } as OwnedItem);
    if (input.childIds) {
      for (const childId of input.childIds) {
        if (!items.some((item) => item.id === childId))
          throw new Error("A selected sub-item no longer exists.");
      }
      for (const item of tree) {
        if (input.childIds.includes(item.id)) item.parent_item_id = id;
        else if (item.parent_item_id === id) item.parent_item_id = null;
      }
    }
    validateItemTree(tree);
    if (input.id) {
      await db.runAsync(
        "UPDATE owned_items SET name = ?, description = ?, category_id = ?, image_uri = ?, parent_item_id = ? WHERE id = ?",
        input.name.trim(),
        input.description?.trim() || null,
        input.categoryId,
        input.imageUri || null,
        parentId,
        id,
      );
    } else {
      await db.runAsync(
        "INSERT INTO owned_items (id, name, description, category_id, image_uri, created_at, parent_item_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
        id,
        input.name.trim(),
        input.description?.trim() || null,
        input.categoryId,
        input.imageUri || null,
        nowIso(),
        parentId,
      );
    }
    await db.runAsync(
      "UPDATE owned_items SET quantity = ?, fill_percent = ? WHERE id = ?",
      quantity,
      fillPercent,
      id,
    );
    if (input.childIds) {
      await db.runAsync(
        "UPDATE owned_items SET parent_item_id = NULL WHERE parent_item_id = ?",
        id,
      );
      for (const childId of input.childIds)
        await db.runAsync(
          "UPDATE owned_items SET parent_item_id = ? WHERE id = ?",
          id,
          childId,
        );
    }
    for (const name of input.newChildren ?? []) {
      if (!name.trim()) continue;
      await db.runAsync(
        "INSERT INTO owned_items (id, name, category_id, created_at, parent_item_id) VALUES (?, ?, ?, ?, ?)",
        makeId("item"),
        name.trim(),
        input.categoryId,
        nowIso(),
        id,
      );
    }
  });
  return id;
}

export async function deleteOwnedItem(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM owned_items WHERE id = ?", id);
}

export async function listKits(db: SQLiteDatabase) {
  return db.getAllAsync<Kit>(`
    SELECT k.*, COUNT(ki.owned_item_id) AS item_count
    FROM kits k LEFT JOIN kit_items ki ON ki.kit_id = k.id
    GROUP BY k.id
    ORDER BY k.updated_at DESC
  `);
}

export async function getKit(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Kit>("SELECT * FROM kits WHERE id = ?", id);
}

export async function getKitSelections(db: SQLiteDatabase, kitId: string) {
  // Return every owned item, including unselected ones, so KitEditor can show
  // the full inventory and which rows this kit already includes.
  return db.getAllAsync<KitItemRow>(
    `
    SELECT i.*, c.name AS category_name, c.icon AS category_icon,
           ? AS kit_id, i.id AS owned_item_id,
           COALESCE(ki.is_essential, 0) AS is_essential,
           CASE WHEN ki.owned_item_id IS NULL THEN 0 ELSE 1 END AS selected
    FROM owned_items i
    JOIN categories c ON c.id = i.category_id
    LEFT JOIN kit_items ki ON ki.owned_item_id = i.id AND ki.kit_id = ?
    ORDER BY c.name COLLATE NOCASE, i.name COLLATE NOCASE
  `,
    kitId,
    kitId,
  );
}

export async function saveKit(
  db: SQLiteDatabase,
  input: {
    id?: string;
    name: string;
    description?: string;
    imageUri?: string | null;
    selections: { ownedItemId: string; isEssential: boolean }[];
  },
) {
  const id = input.id ?? makeId("kit");
  const now = nowIso();
  // Replace the kit's selection set in the same transaction as its details.
  // Existing trips keep their separate trip_items snapshots.
  await db.withTransactionAsync(async () => {
    if (input.id) {
      await db.runAsync(
        "UPDATE kits SET name = ?, description = ?, image_uri = ?, updated_at = ? WHERE id = ?",
        input.name.trim(),
        input.description?.trim() || null,
        input.imageUri || null,
        now,
        id,
      );
    } else {
      await db.runAsync(
        "INSERT INTO kits (id, name, description, image_uri, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        id,
        input.name.trim(),
        input.description?.trim() || null,
        input.imageUri || null,
        now,
        now,
      );
    }
    await db.runAsync("DELETE FROM kit_items WHERE kit_id = ?", id);
    for (const selection of input.selections) {
      await db.runAsync(
        "INSERT INTO kit_items (kit_id, owned_item_id, is_essential) VALUES (?, ?, ?)",
        id,
        selection.ownedItemId,
        selection.isEssential ? 1 : 0,
      );
    }
  });
  return id;
}

export async function deleteKit(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM kits WHERE id = ?", id);
}

export async function duplicateKit(db: SQLiteDatabase, id: string) {
  const kit = await getKit(db, id);
  if (!kit) throw new Error("Kit not found.");
  const rows = await db.getAllAsync<{
    owned_item_id: string;
    is_essential: number;
  }>("SELECT owned_item_id, is_essential FROM kit_items WHERE kit_id = ?", id);
  return saveKit(db, {
    name: `${kit.name} Copy`,
    description: kit.description || "",
    imageUri: kit.image_uri,
    selections: rows.map((r) => ({
      ownedItemId: r.owned_item_id,
      isEssential: !!r.is_essential,
    })),
  });
}

export async function listTrips(db: SQLiteDatabase) {
  // Counts and the latest post photo are computed for each list card; the
  // cards do not need to fetch every checklist item or journal post.
  return db.getAllAsync<Trip>(`
    SELECT t.*,
      (SELECT COUNT(*) FROM trip_posts WHERE trip_id = t.id) AS post_count,
      (SELECT image_uri FROM trip_posts WHERE trip_id = t.id AND image_uri IS NOT NULL ORDER BY created_at DESC, rowid DESC LIMIT 1) AS cover_uri,
      SUM(CASE WHEN ti.is_packed = 1 THEN 1 ELSE 0 END) AS packed_count,
      COUNT(ti.id) AS total_count
    FROM trips t LEFT JOIN trip_items ti ON ti.trip_id = t.id
    GROUP BY t.id
    ORDER BY t.created_at DESC
  `);
}

export async function getTrip(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Trip>("SELECT * FROM trips WHERE id = ?", id);
}

export async function listTripItems(db: SQLiteDatabase, tripId: string) {
  return db.getAllAsync<TripItem>(
    "SELECT * FROM trip_items WHERE trip_id = ? ORDER BY category_name COLLATE NOCASE, sort_order, name COLLATE NOCASE",
    tripId,
  );
}

export async function listTripPhotos(db: SQLiteDatabase, tripId: string) {
  return db.getAllAsync<TripPhoto>(
    "SELECT * FROM trip_photos WHERE trip_id = ? ORDER BY rowid",
    tripId,
  );
}

export async function createTripFromKit(
  db: SQLiteDatabase,
  input: {
    name: string;
    kitId: string;
    startDate: string;
    existingTripId?: string;
  },
) {
  const kit = await getKit(db, input.kitId);
  if (!kit) throw new Error("Choose a kit first.");
  const selectedRoots = await db.getAllAsync<{
    owned_item_id: string;
    name: string;
    category_id: string;
    category_name: string;
    category_icon: string;
    is_essential: number;
  }>(
    `
    SELECT i.id AS owned_item_id, i.name, i.category_id, c.name AS category_name, c.icon AS category_icon, ki.is_essential
    FROM kit_items ki
    JOIN owned_items i ON i.id = ki.owned_item_id
    JOIN categories c ON c.id = i.category_id
    WHERE ki.kit_id = ?
    ORDER BY c.name COLLATE NOCASE, i.name COLLATE NOCASE
  `,
    input.kitId,
  );

  // Each owned item appears once, even when both it and its parent are selected.
  const owned = await listOwnedItems(db);
  const childrenByParent = indexChildren(owned);
  const included = new Map<string, number>();
  for (const root of selectedRoots) {
    for (const itemId of [
      root.owned_item_id,
      ...descendants(owned, root.owned_item_id, childrenByParent).map(
        (item) => item.id,
      ),
    ]) {
      included.set(
        itemId,
        Math.max(included.get(itemId) ?? 0, root.is_essential),
      );
    }
  }
  const selected = owned.filter((item) => included.has(item.id));
  // Checklist IDs are separate from inventory IDs so later inventory edits
  // cannot change the nested gear recorded for this trip.
  const snapshotIds = new Map(
    selected.map((item) => [item.id, makeId("tripitem")]),
  );

  const tripId = input.existingTripId ?? makeId("trip");
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    if (input.existingTripId) {
      const trip = await getTrip(db, tripId);
      if (!trip) throw new Error("Trip no longer exists.");
      if (trip.kit_id || (await listTripItems(db, tripId)).length)
        throw new Error("This trip already has a checklist.");
      await db.runAsync(
        "UPDATE trips SET kit_id = ?, kit_name = ?, ready_at=NULL WHERE id = ?",
        kit.id,
        kit.name,
        tripId,
      );
    } else
      await db.runAsync(
        "INSERT INTO trips (id, name, kit_id, kit_name, start_date, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        tripId,
        input.name.trim(),
        kit.id,
        kit.name,
        input.startDate,
        "active",
        now,
      );
    for (let index = 0; index < selected.length; index++) {
      const item = selected[index];
      await db.runAsync(
        `
        INSERT INTO trip_items
          (id, trip_id, owned_item_id, name, category_id, category_name, category_icon, is_essential, is_packed, sort_order, parent_item_id, quantity, fill_percent)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
      `,
        snapshotIds.get(item.id)!,
        tripId,
        item.id,
        item.name,
        item.category_id,
        item.category_name || "Other",
        item.category_icon || "cube-outline",
        included.get(item.id)!,
        index,
        item.parent_item_id
          ? (snapshotIds.get(item.parent_item_id) ?? null)
          : null,
        item.quantity,
        item.fill_percent,
      );
    }
  });
  return tripId;
}

export async function setTripItemPacked(
  db: SQLiteDatabase,
  id: string,
  packed: boolean,
) {
  // Checking or unchecking gear invalidates the earlier "Packing complete" decision.
  // Both writes share a transaction so a ready trip cannot keep stale readiness.
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE trip_items SET is_packed = ? WHERE id = ?",
      packed ? 1 : 0,
      id,
    );
    await db.runAsync(
      "UPDATE trips SET ready_at=NULL WHERE id=(SELECT trip_id FROM trip_items WHERE id=?)",
      id,
    );
  });
}

export async function resetTripChecklist(db: SQLiteDatabase, tripId: string) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE trip_items SET is_packed = 0 WHERE trip_id = ?",
      tripId,
    );
    await db.runAsync("UPDATE trips SET ready_at=NULL WHERE id=?", tripId);
  });
}

export async function saveJournal(
  db: SQLiteDatabase,
  tripId: string,
  text: string,
  rating: number | null,
) {
  await db.runAsync(
    "UPDATE trips SET journal_text = ?, rating = ? WHERE id = ?",
    text.trim() || null,
    rating,
    tripId,
  );
}

export async function completeTrip(db: SQLiteDatabase, tripId: string) {
  await db.runAsync(
    "UPDATE trips SET status = ?, end_date = ? WHERE id = ?",
    "completed",
    new Date().toISOString().slice(0, 10),
    tripId,
  );
}

export async function addTripPhoto(
  db: SQLiteDatabase,
  tripId: string,
  uri: string,
) {
  const id = makeId("photo");
  await db.runAsync(
    "INSERT INTO trip_photos (id, trip_id, uri) VALUES (?, ?, ?)",
    id,
    tripId,
    uri,
  );
  return id;
}

export async function deleteTripPhoto(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM trip_photos WHERE id = ?", id);
}

export async function deleteTrip(db: SQLiteDatabase, id: string) {
  await db.runAsync("DELETE FROM trips WHERE id = ?", id);
}
