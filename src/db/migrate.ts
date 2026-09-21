import type { SQLiteDatabase } from 'expo-sqlite';
import { makeId } from '@/src/lib/id';

const defaults = [
  ['Cooking', 'restaurant-outline'],
  ['Sleep', 'bed-outline'],
  ['Clothing', 'shirt-outline'],
  ['Shelter', 'home-outline'],
  ['Fire', 'flame-outline'],
  ['Water', 'water-outline'],
  ['First Aid', 'medkit-outline'],
  ['Electronics', 'flashlight-outline'],
  ['Navigation', 'navigate-outline'],
  ['Backpack', 'bag-outline'],
  ['Tools', 'hammer-outline']
];

export async function migrateDb(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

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

  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM categories');
  if ((row?.count ?? 0) === 0) {
    const now = new Date().toISOString();
    for (const [name, icon] of defaults) {
      await db.runAsync('INSERT INTO categories (id, name, icon, created_at) VALUES (?, ?, ?, ?)', makeId('cat'), name, icon, now);
    }
  }
}
