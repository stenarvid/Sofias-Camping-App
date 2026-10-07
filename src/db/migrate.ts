import type { SQLiteDatabase } from "expo-sqlite";
import { makeId } from "@/src/lib/id";
import { mergeLegacyJournals } from "./mergeJournals";

const defaults = [
  ["Cooking", "restaurant-outline"],
  ["Sleep", "bed-outline"],
  ["Clothing", "shirt-outline"],
  ["Shelter", "home-outline"],
  ["Fire", "flame-outline"],
  ["Water", "water-outline"],
  ["First Aid", "medkit-outline"],
  ["Electronics", "flashlight-outline"],
  ["Navigation", "navigate-outline"],
  ["Backpack", "bag-outline"],
  ["Tools", "hammer-outline"],
];

export async function migrateDb(db: SQLiteDatabase) {
  // onInit runs for both fresh installs and existing databases. CREATE IF NOT EXISTS
  // establishes the base schema; column checks below upgrade older installs in place.
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS app_preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);

    CREATE TABLE IF NOT EXISTS journals (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90),
      longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS journal_posts (
      id TEXT PRIMARY KEY NOT NULL,
      journal_id TEXT NOT NULL REFERENCES journals(id) ON DELETE CASCADE,
      image_uri TEXT,
      description TEXT NOT NULL,
      emoji TEXT NOT NULL,
      mood TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS journal_posts_journal ON journal_posts(journal_id);

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS owned_items (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      category_id TEXT NOT NULL,
      image_uri TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS kits (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      image_uri TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kit_items (
      kit_id TEXT NOT NULL,
      owned_item_id TEXT NOT NULL,
      is_essential INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(kit_id, owned_item_id),
      FOREIGN KEY(kit_id) REFERENCES kits(id) ON DELETE CASCADE,
      FOREIGN KEY(owned_item_id) REFERENCES owned_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trips (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      kit_id TEXT,
      kit_name TEXT,
      start_date TEXT NOT NULL,
      end_date TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      journal_text TEXT,
      rating INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trip_items (
      id TEXT PRIMARY KEY NOT NULL,
      trip_id TEXT NOT NULL,
      owned_item_id TEXT,
      name TEXT NOT NULL,
      category_id TEXT,
      category_name TEXT NOT NULL,
      category_icon TEXT NOT NULL,
      is_essential INTEGER NOT NULL DEFAULT 0,
      is_packed INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(trip_id) REFERENCES trips(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trip_photos (
      id TEXT PRIMARY KEY NOT NULL,
      trip_id TEXT NOT NULL,
      uri TEXT NOT NULL,
      FOREIGN KEY(trip_id) REFERENCES trips(id) ON DELETE CASCADE
    );
  `);

  // Additive migrations preserve existing gear and historical checklists.
  const journalColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(journals)",
  );
  for (const column of ["pin_color", "place_name"]) {
    if (!journalColumns.some((existing) => existing.name === column)) {
      await db.execAsync(
        `ALTER TABLE journals ADD COLUMN ${column} TEXT NOT NULL DEFAULT '';`,
      );
    }
  }
  if (!journalColumns.some((column) => column.name === "pin_sticker")) {
    await db.execAsync(
      "ALTER TABLE journals ADD COLUMN pin_sticker TEXT NOT NULL DEFAULT '';",
    );
  }
  const ownedColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(owned_items)",
  );
  if (!ownedColumns.some((column) => column.name === "parent_item_id")) {
    await db.execAsync(
      "ALTER TABLE owned_items ADD COLUMN parent_item_id TEXT REFERENCES owned_items(id) ON DELETE SET NULL;",
    );
  }
  const tripColumns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(trip_items)",
  );
  if (!tripColumns.some((column) => column.name === "parent_item_id")) {
    await db.execAsync(
      "ALTER TABLE trip_items ADD COLUMN parent_item_id TEXT;",
    );
  }
  await db.execAsync(
    "CREATE INDEX IF NOT EXISTS owned_items_parent ON owned_items(parent_item_id);",
  );
  for (const table of ["owned_items", "trip_items"]) {
    const columns = await db.getAllAsync<{ name: string }>(
      `PRAGMA table_info(${table})`,
    );
    if (!columns.some((column) => column.name === "quantity")) {
      await db.execAsync(
        `ALTER TABLE ${table} ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 9999 AND typeof(quantity) = 'integer');`,
      );
    }
    if (!columns.some((column) => column.name === "fill_percent")) {
      await db.execAsync(
        `ALTER TABLE ${table} ADD COLUMN fill_percent INTEGER CHECK (fill_percent IS NULL OR (fill_percent BETWEEN 0 AND 100 AND typeof(fill_percent) = 'integer'));`,
      );
    }
  }

  const columns = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(trips)",
  );
  for (const [name, definition] of Object.entries({
    scheduled_at: "TEXT",
    ready_at: "TEXT",
    latitude: "REAL",
    longitude: "REAL",
    pin_sticker: "TEXT NOT NULL DEFAULT ''",
    pin_color: "TEXT NOT NULL DEFAULT ''",
    place_name: "TEXT NOT NULL DEFAULT ''",
    updated_at: "TEXT",
    legacy_journal_id: "TEXT",
  })) {
    if (!columns.some((column) => column.name === name))
      await db.execAsync(`ALTER TABLE trips ADD COLUMN ${name} ${definition};`);
  }
  await db.execAsync(`CREATE TABLE IF NOT EXISTS trip_posts (
    id TEXT PRIMARY KEY NOT NULL, trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    image_uri TEXT, description TEXT NOT NULL, emoji TEXT NOT NULL, mood TEXT NOT NULL, created_at TEXT NOT NULL
  ); CREATE INDEX IF NOT EXISTS trip_posts_trip ON trip_posts(trip_id);`);
  // The former standalone journals are now trips with posts and a map pin.
  // mergeLegacyJournals consumes the old rows, making repeated startup safe.
  await db.withTransactionAsync(() => mergeLegacyJournals(db));
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY NOT NULL, trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
      label TEXT NOT NULL, due_at TEXT NOT NULL, notification_id TEXT
    );
    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, ingredients TEXT NOT NULL,
      instructions TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', image_uri TEXT,
      source_url TEXT, tried INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
  `);

  const row = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM categories",
  );
  // Seed suggestions only when the user has no categories of their own.
  if ((row?.count ?? 0) === 0) {
    const now = new Date().toISOString();
    for (const [name, icon] of defaults) {
      await db.runAsync(
        "INSERT INTO categories (id, name, icon, created_at) VALUES (?, ?, ?, ?)",
        makeId("cat"),
        name,
        icon,
        now,
      );
    }
  }
}
