const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Exercise the real repository/migration SQL with an in-memory SQLite database.
const cache = new Map();
const files = new Map();
let importUri = "";
class File {
  constructor(...parts) {
    this.uri = parts.join("/");
  }
  get exists() {
    return files.has(this.uri);
  }
  delete() {
    files.delete(this.uri);
  }
  create() {
    files.set(this.uri, "");
  }
  write(value) {
    files.set(this.uri, value);
  }
  async text() {
    return files.get(this.uri);
  }
  async base64() {
    return Buffer.from(files.get(this.uri)).toString("base64");
  }
}
function load(relative) {
  const filename = path.resolve(__dirname, "..", relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const requireLocal = (name) => {
    if (name === "expo-file-system") return { File, Paths: { cache: "cache" } };
    if (name === "expo-sharing") return { isAvailableAsync: async () => false };
    if (name === "expo-document-picker")
      return {
        getDocumentAsync: async () => ({
          canceled: false,
          assets: [{ uri: importUri }],
        }),
      };
    if (name === "./photos")
      return {
        extensionFromUri: () => "jpg",
        restorePhoto: (data, extension) => {
          const uri = `restored/${files.size}.${extension}`;
          files.set(uri, Buffer.from(data, "base64").toString());
          return uri;
        },
      };
    return load(
      name.startsWith("@/")
        ? name.slice(2) + ".ts"
        : path.relative(
            path.resolve(__dirname, ".."),
            path.resolve(path.dirname(filename), name + ".ts"),
          ),
    );
  };
  new Function("require", "module", "exports", source)(
    requireLocal,
    module,
    module.exports,
  );
  return module.exports;
}
const repo = load("src/db/repository.ts");
const { migrateDb } = load("src/db/migrate.ts");
const tree = load("src/lib/itemTree.ts");
const backup = load("src/lib/backup.ts");
const journalRepo = load("src/db/journals.ts");
const planning = load("src/db/planning.ts");
const tripStage = load("src/lib/tripStage.ts");

test("trip stages respect departure boundaries and packing completion", () => {
  const now = new Date(2026, 8, 30, 12);
  const trip = {
    status: "active",
    start_date: planning.localDate(now),
    ready_at: null,
  };
  assert.equal(tripStage.getTripSection(trip, null, now), "pack");
  assert.equal(
    tripStage.getTripSection({ ...trip, start_date: "2026-10-01" }, null, now),
    "plan",
  );
  const scheduled = {
    ...trip,
    scheduled_at: new Date(now.getTime() + 1).toISOString(),
  };
  assert.equal(tripStage.isUpcomingTrip(scheduled, now), true);
  assert.equal(
    tripStage.isUpcomingTrip(
      { ...scheduled, scheduled_at: now.toISOString() },
      now,
    ),
    false,
  );
  assert.equal(tripStage.getTripSection(scheduled, "pack", now), "pack");
  assert.equal(
    tripStage.getTripSection(
      { ...scheduled, ready_at: now.toISOString() },
      "plan",
      now,
    ),
    "memories",
  );
  assert.equal(
    tripStage.getTripSection({ ...scheduled, status: "completed" }, "kit", now),
    "kit",
  );
  assert.equal(
    tripStage.isUpcomingTrip({ ...scheduled, status: "completed" }, now),
    false,
  );
  assert.equal(tripStage.getTripSection(trip, "kit", now), "pack");
});
const recipes = load("src/db/recipes.ts");
const recipeImport = load("src/lib/recipeImport.ts");
const themePreference = load("src/db/themePreference.ts");
const { seasonForDate, seasonalPalettes } = load("src/lib/theme.ts");

test("seasonal colors cover every local-calendar month and season boundary", () => {
  const expected = [
    "winter",
    "winter",
    "spring",
    "spring",
    "spring",
    "summer",
    "summer",
    "summer",
    "autumn",
    "autumn",
    "autumn",
    "winter",
  ];
  expected.forEach((season, month) => {
    assert.equal(seasonForDate(new Date(2026, month, 1)), season);
    assert.equal(seasonForDate(new Date(2026, month + 1, 0, 23, 59)), season);
    for (const value of Object.values(seasonalPalettes[season]))
      assert.match(value, /^#[0-9a-f]{6}$/i);
  });
});

test("manual theme selection persists through migrations and rejects invalid themes", async (t) => {
  const { db } = await setup(t);
  assert.equal(await themePreference.readTheme(db), "spring");
  for (const theme of [
    "winter",
    "summer",
    "autumn",
    "lavender",
    "ocean",
    "sunset",
    "spring",
  ]) {
    await themePreference.saveTheme(db, theme);
    await migrateDb(db);
    assert.equal(await themePreference.readTheme(db), theme);
  }
  await assert.rejects(
    themePreference.saveTheme(db, "invalid"),
    /Unknown theme/,
  );
  assert.equal(await themePreference.readTheme(db), "spring");
  await db.runAsync(
    "UPDATE app_preferences SET value = ? WHERE key = ?",
    "unknown-old-theme",
    "theme",
  );
  assert.equal(await themePreference.readTheme(db), "spring");
});
function database() {
  const raw = new DatabaseSync(":memory:");
  return {
    raw,
    execAsync: async (sql) => raw.exec(sql),
    runAsync: async (sql, ...args) => raw.prepare(sql).run(...args),
    getAllAsync: async (sql, ...args) => raw.prepare(sql).all(...args),
    getFirstAsync: async (sql, ...args) =>
      raw.prepare(sql).get(...args) ?? null,
    withTransactionAsync: async (callback) => {
      raw.exec("BEGIN");
      try {
        await callback();
        raw.exec("COMMIT");
      } catch (error) {
        raw.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
async function setup(t) {
  const db = database();
  t.after(() => db.raw.close());
  await migrateDb(db);
  const categoryId = (await repo.listCategories(db))[0].id;
  const add = (name, extra = {}) =>
    repo.saveOwnedItem(db, { name, categoryId, ...extra });
  return { db, categoryId, add };
}

test("home summary matches trip history without returning inventory or completed trips", async (t) => {
  const { db, add } = await setup(t);
  const empty = await repo.getHomeSummary(db);
  assert.deepEqual({ ...empty.counts }, { trips: 0, kits: 0, items: 0 });
  assert.equal(empty.active, null);
  const item = await add("Bottle", { quantity: 2, fillPercent: 80 });
  const kit = await repo.saveKit(db, {
    name: "Day hike",
    selections: [{ ownedItemId: item, isEssential: true }],
  });
  const old = await repo.createTripFromKit(db, {
    name: "Old",
    kitId: kit,
    startDate: "2026-01-01",
  });
  await repo.completeTrip(db, old);
  const active = await repo.createTripFromKit(db, {
    name: "Current",
    kitId: kit,
    startDate: "2026-09-23",
  });
  const [packed] = await repo.listTripItems(db, active);
  await repo.setTripItemPacked(db, packed.id, true);
  const summary = await repo.getHomeSummary(db);
  assert.deepEqual({ ...summary.counts }, { trips: 2, kits: 1, items: 1 });
  const { post_count, cover_uri, ...expected } = (
    await repo.listTrips(db)
  ).find((trip) => trip.status === "active");
  assert.deepEqual({ ...summary.active }, expected);
  await repo.completeTrip(db, active);
  assert.equal((await repo.getHomeSummary(db)).active, null);
});

test("home chooses the soonest upcoming trip over a newer active trip", async (t) => {
  const { db } = await setup(t);
  await journalRepo.createPlainTrip(db, "Past active trip", "2026-01-01");
  await journalRepo.createPlainTrip(db, "Later trip", "2030-07-01");
  const next = await journalRepo.createPlainTrip(db, "Next trip", "2030-06-01");
  assert.equal((await repo.getHomeSummary(db)).active.id, next);
});

test("indexed descendants preserve order, tolerate cycles and handle deeply nested gear", () => {
  const items = [
    { id: "a", parent_item_id: "c" },
    { id: "b", parent_item_id: "a" },
    { id: "c", parent_item_id: "b" },
    { id: "d", parent_item_id: "a" },
  ];
  assert.deepEqual(
    tree.descendants(items, "a").map((item) => item.id),
    ["b", "c", "d"],
  );
  const deep = Array.from({ length: 20000 }, (_, i) => ({
    id: String(i),
    parent_item_id: i ? String(i - 1) : null,
  }));
  const index = tree.indexChildren(deep);
  assert.equal(tree.descendants(deep, "0", index).length, deep.length - 1);
  assert.equal(tree.descendants(deep, "missing", index).length, 0);
});

test("migration upgrades populated legacy tables and is repeatable", async (t) => {
  const db = database();
  t.after(() => db.raw.close());
  db.raw
    .exec(`CREATE TABLE owned_items (id TEXT PRIMARY KEY, name TEXT, description TEXT, category_id TEXT, image_uri TEXT, created_at TEXT);
    CREATE TABLE trip_items (id TEXT PRIMARY KEY, trip_id TEXT, owned_item_id TEXT, name TEXT, category_id TEXT, category_name TEXT, category_icon TEXT, is_essential INTEGER, is_packed INTEGER, sort_order INTEGER);
    INSERT INTO owned_items (id,name) VALUES ('old','Old cookpot');
    INSERT INTO trip_items (id,name,is_packed) VALUES ('history','Old cookpot',1);`);
  await migrateDb(db);
  await migrateDb(db);
  assert.equal((await repo.getOwnedItem(db, "old")).parent_item_id, null);
  assert.equal((await repo.getOwnedItem(db, "old")).quantity, 1);
  assert.equal((await repo.getOwnedItem(db, "old")).fill_percent, null);
  assert.equal(
    db.raw.prepare("SELECT quantity FROM trip_items").get().quantity,
    1,
  );
  assert.equal(
    db.raw.prepare("SELECT is_packed FROM trip_items").get().is_packed,
    1,
  );
});

test("attach, nest, move, detach and reject cycles atomically", async (t) => {
  const { db, add } = await setup(t);
  const pot = await add("Trangia", { newChildren: ["Burner", "Pan"] });
  const burner = (await repo.listOwnedItems(db)).find(
    (item) => item.name === "Burner",
  );
  const cap = await add("Cap", { parentId: burner.id });
  await assert.rejects(
    add("Invalid rename", { id: pot, parentId: cap }),
    /cannot be a sub-item/,
  );
  assert.equal((await repo.getOwnedItem(db, pot)).name, "Trangia");
  await assert.rejects(
    add("Self", { id: pot, childIds: [pot] }),
    /cannot be a sub-item/,
  );
  const bag = await add("Bag", { childIds: [burner.id] });
  assert.equal((await repo.getOwnedItem(db, burner.id)).parent_item_id, bag);
  assert.equal(tree.descendants(await repo.listOwnedItems(db), bag).length, 2);
  await add("Bag", { id: bag, childIds: [] });
  assert.equal((await repo.getOwnedItem(db, burner.id)).parent_item_id, null);
  await repo.deleteOwnedItem(db, burner.id);
  assert.equal((await repo.getOwnedItem(db, cap)).parent_item_id, null);
});

test("trip snapshots include nested parts once and packing remains independent", async (t) => {
  const { db, add } = await setup(t);
  const pot = await add("Trangia", { newChildren: ["Burner"] });
  const burner = (await repo.listOwnedItems(db)).find(
    (item) => item.name === "Burner",
  );
  const cap = await add("Cap", { parentId: burner.id });
  const kitId = await repo.saveKit(db, {
    name: "Camping",
    selections: [
      { ownedItemId: pot, isEssential: true },
      { ownedItemId: burner.id, isEssential: false },
    ],
  });
  const tripId = await repo.createTripFromKit(db, {
    name: "Weekend",
    kitId,
    startDate: "2026-09-21",
  });
  let rows = await repo.listTripItems(db, tripId);
  assert.equal(rows.length, 3);
  assert.ok(
    rows.every((item) => item.is_essential === 1 && item.is_packed === 0),
  );
  const parent = rows.find((item) => item.owned_item_id === pot);
  const child = rows.find((item) => item.owned_item_id === burner.id);
  assert.equal(child.parent_item_id, parent.id);
  assert.equal(
    rows.find((item) => item.owned_item_id === cap).parent_item_id,
    child.id,
  );
  await repo.setTripItemPacked(db, parent.id, true);
  rows = await repo.listTripItems(db, tripId);
  assert.equal(rows.filter((item) => item.is_packed).length, 1);
  await add("Changed gear", { id: pot, childIds: [] });
  await repo.deleteOwnedItem(db, burner.id);
  rows = await repo.listTripItems(db, tripId);
  assert.equal(rows.find((item) => item.id === parent.id).name, "Trangia");
  assert.equal(
    rows.find((item) => item.id === child.id).parent_item_id,
    parent.id,
  );
  await repo.resetTripChecklist(db, tripId);
  assert.ok(
    (await repo.listTripItems(db, tripId)).every((item) => !item.is_packed),
  );
});

test("backup round trip retains hierarchy; legacy backups and invalid cycles are handled", async (t) => {
  const { db, add } = await setup(t);
  const pot = await add("Trangia", { newChildren: ["Pan"] });
  const kitId = await repo.saveKit(db, {
    name: "Kit",
    selections: [{ ownedItemId: pot, isEssential: false }],
  });
  const tripId = await repo.createTripFromKit(db, {
    name: "Trip",
    kitId,
    startDate: "2026-09-21",
  });
  importUri = await backup.createBackup(db);
  const original = files.get(importUri);
  await repo.deleteOwnedItem(db, pot);
  await backup.importBackup(db);
  assert.equal(
    (await repo.listOwnedItems(db)).find((item) => item.name === "Pan")
      .parent_item_id,
    pot,
  );
  assert.equal(tree.roots(await repo.listTripItems(db, tripId)).length, 1);
  const invalid = JSON.parse(original);
  invalid.data.owned_items.find((item) => item.id === pot).parent_item_id = pot;
  files.set(importUri, JSON.stringify(invalid));
  await assert.rejects(backup.importBackup(db), /cannot be a sub-item/);
  assert.equal((await repo.listOwnedItems(db)).length, 2);
  const legacy = JSON.parse(original);
  legacy.version = 1;
  for (const table of ["owned_items", "trip_items"])
    for (const item of legacy.data[table]) delete item.parent_item_id;
  files.set(importUri, JSON.stringify(legacy));
  await backup.importBackup(db);
  assert.ok(
    (await repo.listOwnedItems(db)).every(
      (item) => item.parent_item_id === null,
    ),
  );
});

test("quantity and fill targets persist, validate and snapshot independently for sub-items", async (t) => {
  const { db, add } = await setup(t);
  const bag = await add("Bag", { quantity: 2 });
  const bottle = await add("Water bottle", {
    parentId: bag,
    quantity: 3,
    fillPercent: 75,
  });
  const kitId = await repo.saveKit(db, {
    name: "Water kit",
    selections: [{ ownedItemId: bag, isEssential: true }],
  });
  const tripId = await repo.createTripFromKit(db, {
    name: "Walk",
    kitId,
    startDate: "2026-09-21",
  });
  const rows = await repo.listTripItems(db, tripId);
  assert.equal(rows.find((item) => item.owned_item_id === bag).quantity, 2);
  const snapshot = rows.find((item) => item.owned_item_id === bottle);
  assert.equal(snapshot.quantity, 3); // Counts are totals, not multiplied by parent quantity.
  assert.equal(snapshot.fill_percent, 75);
  await add("Water bottle", { id: bottle, quantity: 4, fillPercent: 0 });
  assert.equal((await repo.getOwnedItem(db, bottle)).fill_percent, 0);
  await add("Renamed bottle", { id: bottle });
  assert.equal((await repo.getOwnedItem(db, bottle)).quantity, 4);
  assert.equal((await repo.getOwnedItem(db, bottle)).fill_percent, 0);
  await add("Water bottle", { id: bottle, fillPercent: null });
  assert.equal((await repo.getOwnedItem(db, bottle)).fill_percent, null);
  const saved = (await repo.listTripItems(db, tripId)).find(
    (item) => item.id === snapshot.id,
  );
  assert.equal(saved.quantity, 3);
  assert.equal(saved.fill_percent, 75);
  for (const quantity of [0, -1, 1.5, NaN, Infinity, 10000])
    await assert.rejects(add("Invalid", { quantity }), /Quantity/);
  for (const fillPercent of [-1, 101, 12.5, NaN, Infinity])
    await assert.rejects(add("Invalid", { fillPercent }), /Fill level/);
  await repo.setTripItemPacked(db, snapshot.id, true);
  await repo.resetTripChecklist(db, tripId);
  assert.equal(
    (await repo.listTripItems(db, tripId)).find(
      (item) => item.id === snapshot.id,
    ).fill_percent,
    75,
  );
});

test("backups preserve quantities and empty/full targets and reject invalid values before replacing data", async (t) => {
  const { db, add } = await setup(t);
  const full = await add("Full bottle", { quantity: 2, fillPercent: 100 });
  await add("Empty bottle", { fillPercent: 0 });
  const kitId = await repo.saveKit(db, {
    name: "Kit",
    selections: [{ ownedItemId: full, isEssential: false }],
  });
  const tripId = await repo.createTripFromKit(db, {
    name: "Trip",
    kitId,
    startDate: "2026-09-21",
  });
  importUri = await backup.createBackup(db);
  const original = files.get(importUri);
  await backup.importBackup(db);
  assert.equal((await repo.getOwnedItem(db, full)).quantity, 2);
  assert.equal((await repo.getOwnedItem(db, full)).fill_percent, 100);
  assert.equal(
    (await repo.listOwnedItems(db)).find((item) => item.name === "Empty bottle")
      .fill_percent,
    0,
  );
  assert.equal((await repo.listTripItems(db, tripId))[0].fill_percent, 100);
  const invalid = JSON.parse(original);
  invalid.data.owned_items[0].quantity = -2;
  files.set(importUri, JSON.stringify(invalid));
  await assert.rejects(backup.importBackup(db), /Quantity/);
  assert.equal((await repo.getOwnedItem(db, full)).quantity, 2);
  const legacy = JSON.parse(original);
  legacy.version = 2;
  for (const table of ["owned_items", "trip_items"])
    for (const item of legacy.data[table]) {
      delete item.quantity;
      delete item.fill_percent;
    }
  files.set(importUri, JSON.stringify(legacy));
  await backup.importBackup(db);
  assert.equal((await repo.getOwnedItem(db, full)).quantity, 1);
  assert.equal((await repo.getOwnedItem(db, full)).fill_percent, null);
  assert.equal((await repo.listTripItems(db, tripId))[0].quantity, 1);
});

test("map journals keep multiple posts, photos and moods across reloads and backups", async (t) => {
  const { db } = await setup(t);
  const journalId = await journalRepo.createJournal(db, {
    title: " First Trip! ",
    latitude: 59.3,
    longitude: 18.1,
  });
  files.set("photos/sunset.jpg", "sunset image bytes");
  await journalRepo.addJournalPost(db, {
    journalId,
    imageUri: "photos/sunset.jpg",
    description: "Sunset by the lake",
    emoji: "🌅",
    mood: "Peaceful",
  });
  const second = await journalRepo.addJournalPost(db, {
    journalId,
    imageUri: null,
    description: "Morning coffee",
    emoji: "😊",
    mood: "Rested",
  });
  const [journal] = await journalRepo.listJournals(db);
  assert.equal(journal.title, "First Trip!");
  assert.equal(journal.post_count, 2);
  assert.equal(journal.cover_uri, "photos/sunset.jpg");
  assert.equal(
    (await journalRepo.listJournalPosts(db, journalId))[0].id,
    second,
  );
  await migrateDb(db);
  assert.equal((await journalRepo.listJournalPosts(db, journalId)).length, 2);
  importUri = await backup.createBackup(db);
  await journalRepo.deleteJournal(db, journalId);
  assert.equal((await journalRepo.listJournalPosts(db, journalId)).length, 0);
  await backup.importBackup(db);
  const restored = await journalRepo.getJournal(db, journalId);
  assert.equal(restored.latitude, 59.3);
  assert.equal(restored.longitude, 18.1);
  const posts = await journalRepo.listJournalPosts(db, journalId);
  assert.equal(posts.length, 2);
  const photo = posts.find((post) => post.image_uri);
  assert.equal(files.get(photo.image_uri), "sunset image bytes");
  assert.equal(photo.mood, "Peaceful");
  assert.equal(photo.emoji, "🌅");
  await journalRepo.deleteJournalPost(db, second);
  assert.equal((await journalRepo.listJournals(db))[0].post_count, 1);
});

test("journals reject invalid pins, blank titles, empty posts and orphan posts", async (t) => {
  const { db } = await setup(t);
  for (const [latitude, longitude] of [
    [91, 0],
    [0, 181],
    [NaN, 0],
    [0, Infinity],
  ]) {
    await assert.rejects(
      journalRepo.createJournal(db, { title: "Trip", latitude, longitude }),
      /valid spot/,
    );
  }
  await assert.rejects(
    journalRepo.createJournal(db, { title: " ", latitude: 0, longitude: 0 }),
    /title/,
  );
  const journalId = await journalRepo.createJournal(db, {
    title: "At the equator",
    latitude: 0,
    longitude: 0,
  });
  await assert.rejects(
    journalRepo.addJournalPost(db, {
      journalId,
      imageUri: null,
      description: "",
      emoji: "😊",
      mood: "",
    }),
    /Add a photo/,
  );
  await assert.rejects(
    journalRepo.addJournalPost(db, {
      journalId: "missing",
      imageUri: null,
      description: "Hello",
      emoji: "😊",
      mood: "",
    }),
    /FOREIGN KEY/,
  );
  await assert.rejects(
    journalRepo.addJournalPost(db, {
      journalId,
      imageUri: null,
      description: "Hello",
      emoji: "😊",
      mood: "a".repeat(161),
    }),
    /under 160/,
  );
  assert.equal((await journalRepo.listJournalPosts(db, journalId)).length, 0);
});

test("incomplete or malformed backups cannot erase current data", async (t) => {
  const { db, add } = await setup(t);
  const itemId = await add("Keep this tent");
  const journalId = await journalRepo.createJournal(db, {
    title: "Keep this journal",
    latitude: 0,
    longitude: 0,
  });
  importUri = await backup.createBackup(db);
  const original = JSON.parse(files.get(importUri));
  const missingTable = structuredClone(original);
  delete missingTable.data.kits;
  const missingJournals = structuredClone(original);
  delete missingJournals.data.journals;
  const nullRow = structuredClone(original);
  nullRow.data.owned_items = [null];
  const badAttachments = structuredClone(original);
  badAttachments.attachments = {};
  for (const value of [
    null,
    { app: "CampMate", version: 4, data: {} },
    missingTable,
    missingJournals,
    nullRow,
    badAttachments,
  ]) {
    files.set(importUri, JSON.stringify(value));
    await assert.rejects(backup.importBackup(db));
    assert.equal((await repo.getOwnedItem(db, itemId)).name, "Keep this tent");
    assert.equal(
      (await journalRepo.getJournal(db, journalId)).title,
      "Keep this journal",
    );
  }
  const old = structuredClone(original);
  old.version = 3;
  delete old.data.journals;
  delete old.data.journal_posts;
  files.set(importUri, JSON.stringify(old));
  await backup.importBackup(db);
  assert.equal((await repo.getOwnedItem(db, itemId)).name, "Keep this tent");
});

test("pin stickers persist, update, restore from backups and default for older journals", async (t) => {
  const { db } = await setup(t);
  const id = await journalRepo.createJournal(db, {
    title: "Blossom camp",
    latitude: 59,
    longitude: 18,
    pinSticker: "🌸",
  });
  assert.equal((await journalRepo.getJournal(db, id)).pin_sticker, "🌸");
  await journalRepo.setJournalPinSticker(db, id, "🌲");
  await migrateDb(db);
  assert.equal((await journalRepo.listJournals(db))[0].pin_sticker, "🌲");
  await assert.rejects(
    journalRepo.setJournalPinSticker(db, id, "<img src=x>"),
    /pin sticker/,
  );
  await assert.rejects(
    journalRepo.setJournalPinSticker(db, "missing", "🌸"),
    /no longer exists/,
  );
  importUri = await backup.createBackup(db);
  const original = JSON.parse(files.get(importUri));
  await journalRepo.setJournalPinSticker(db, id, "");
  await backup.importBackup(db);
  assert.equal((await journalRepo.getJournal(db, id)).pin_sticker, "🌲");
  const bad = structuredClone(original);
  bad.data.trips[0].pin_sticker = "<script>";
  files.set(importUri, JSON.stringify(bad));
  await assert.rejects(backup.importBackup(db), /pin sticker/);
  assert.equal((await journalRepo.getJournal(db, id)).pin_sticker, "🌲");
  original.version = 4;
  delete original.data.trips[0].pin_sticker;
  files.set(importUri, JSON.stringify(original));
  await backup.importBackup(db);
  assert.equal((await journalRepo.getJournal(db, id)).pin_sticker, "");
});

test("pin colors and custom place names survive edits, migrations and backup restoration", async (t) => {
  const { db } = await setup(t);
  const id = await journalRepo.createJournal(db, {
    title: "First trip",
    latitude: 59,
    longitude: 18,
    pinColor: "#E9A6BF",
    placeName: "By the lake",
  });
  assert.equal((await journalRepo.getJournal(db, id)).pin_color, "#E9A6BF");
  await journalRepo.updateJournalPlace(db, id, {
    sticker: "🌸",
    color: "#8FBED9",
    placeName: "  Our secret spot  ",
  });
  await migrateDb(db);
  importUri = await backup.createBackup(db);
  const original = JSON.parse(files.get(importUri));
  await journalRepo.deleteJournal(db, id);
  await backup.importBackup(db);
  const restored = await journalRepo.getJournal(db, id);
  assert.equal(restored.place_name, "Our secret spot");
  assert.equal(restored.pin_color, "#8FBED9");
  assert.equal(restored.latitude, 59);
  await assert.rejects(
    journalRepo.updateJournalPlace(db, id, {
      sticker: "",
      color: "bad",
      placeName: "No",
    }),
    /pin color/,
  );
  assert.equal(
    (await journalRepo.getJournal(db, id)).place_name,
    "Our secret spot",
  );
  original.version = 5;
  delete original.data.trips[0].pin_color;
  delete original.data.trips[0].place_name;
  files.set(importUri, JSON.stringify(original));
  await backup.importBackup(db);
  assert.equal((await journalRepo.getJournal(db, id)).place_name, "");
  assert.equal((await journalRepo.getJournal(db, id)).pin_color, "");
});

test("legacy journals become complete trips once, preserving posts, pins and existing packing history", async (t) => {
  const { db, add } = await setup(t);
  const item = await add("Tent");
  const kit = await repo.saveKit(db, {
    name: "Camping",
    selections: [{ ownedItemId: item, isEssential: true }],
  });
  const packing = await repo.createTripFromKit(db, {
    name: "Lake",
    kitId: kit,
    startDate: "2026-09-01",
  });
  await repo.saveJournal(db, packing, "Original notes", 4);
  await db.runAsync(
    "INSERT INTO journals (id,title,latitude,longitude,created_at,updated_at,pin_sticker,pin_color,place_name) VALUES ('legacy','Lake',59,18,'2026-09-01','2026-09-02','🌸','#E9A6BF','Lakeside')",
  );
  await db.runAsync(
    "INSERT INTO journal_posts (id,journal_id,description,emoji,mood,created_at) VALUES ('legacy-post','legacy','Sunset','🌸','Peaceful','2026-09-02')",
  );
  await migrateDb(db);
  await migrateDb(db);
  assert.equal((await repo.listTrips(db)).length, 2);
  assert.equal(
    (await repo.getTrip(db, packing)).journal_text,
    "Original notes",
  );
  assert.equal((await repo.getTrip(db, "legacy")).place_name, "Lakeside");
  assert.equal(
    (await journalRepo.listJournalPosts(db, "legacy"))[0].mood,
    "Peaceful",
  );
  assert.equal((await db.getAllAsync("SELECT * FROM journals")).length, 0);
  await repo.createTripFromKit(db, {
    name: "Ignored",
    kitId: kit,
    startDate: "2026-09-01",
    existingTripId: "legacy",
  });
  assert.equal((await repo.listTrips(db)).length, 2);
  assert.equal((await repo.listTripItems(db, "legacy")).length, 1);
  assert.equal((await journalRepo.listJournalPosts(db, "legacy")).length, 1);
  await assert.rejects(
    repo.createTripFromKit(db, {
      name: "Ignored",
      kitId: kit,
      startDate: "2026-09-01",
      existingTripId: "legacy",
    }),
    /already has/,
  );
  importUri = await backup.createBackup(db);
  await repo.deleteTrip(db, "legacy");
  assert.equal((await journalRepo.listJournalPosts(db, "legacy")).length, 0);
  await backup.importBackup(db);
  assert.equal((await repo.listTripItems(db, "legacy")).length, 1);
  assert.equal((await journalRepo.listJournalPosts(db, "legacy")).length, 1);
});

test("version 6 backups promote journals and restore attachments into the unified trip", async (t) => {
  const { db } = await setup(t);
  importUri = await backup.createBackup(db);
  const legacy = JSON.parse(files.get(importUri));
  legacy.version = 6;
  delete legacy.data.trip_posts;
  legacy.data.journals = [
    {
      id: "old-journal",
      title: "First trip",
      latitude: 59,
      longitude: 18,
      created_at: "2026-09-01",
      updated_at: "2026-09-02",
      pin_sticker: "🌸",
      pin_color: "",
      place_name: "By the lake",
    },
  ];
  legacy.data.journal_posts = [
    {
      id: "old-post",
      journal_id: "old-journal",
      image_uri: "old.jpg",
      description: "Sunset",
      emoji: "🌸",
      mood: "Happy",
      created_at: "2026-09-02",
    },
  ];
  legacy.attachments = [
    {
      uri: "old.jpg",
      extension: "jpg",
      base64: Buffer.from("image bytes").toString("base64"),
    },
  ];
  files.set(importUri, JSON.stringify(legacy));
  await backup.importBackup(db);
  assert.equal((await repo.listTrips(db)).length, 1);
  const [post] = await journalRepo.listJournalPosts(db, "old-journal");
  assert.equal(files.get(post.image_uri), "image bytes");
  assert.equal((await repo.getTrip(db, "old-journal")).latitude, 59);
  await migrateDb(db);
  assert.equal((await repo.listTrips(db)).length, 1);
});

test("a trip without a kit or pin supports posts and later location and checklist additions", async (t) => {
  const { db } = await setup(t);
  const id = await journalRepo.createPlainTrip(db, "Weekend", "2026-09-23");
  await journalRepo.addJournalPost(db, {
    journalId: id,
    imageUri: null,
    description: "Arrived!",
    emoji: "🌸",
    mood: "Happy",
  });
  assert.equal((await repo.getTrip(db, id)).latitude, null);
  await journalRepo.setTripLocation(db, id, 59, 18);
  assert.equal((await repo.getTrip(db, id)).latitude, 59);
  assert.equal((await repo.listTrips(db))[0].post_count, 1);
});

test("readiness rejects missing required gear, permits optional omissions and resets on packing changes", async (t) => {
  const { db } = await setup(t);
  const id = await journalRepo.createPlainTrip(db, "Camp", "2030-06-01");
  await planning.addRequiredItem(db, id, "Medication");
  const [item] = await repo.listTripItems(db, id);
  await assert.rejects(planning.markTripReady(db, id), /Medication/);
  assert.equal((await repo.getTrip(db, id)).ready_at, null);
  await repo.setTripItemPacked(db, item.id, true);
  await planning.markTripReady(db, id);
  assert.ok((await repo.getTrip(db, id)).ready_at);
  await planning.reopenPacking(db, id);
  assert.equal((await repo.getTrip(db, id)).ready_at, null);
  assert.equal((await repo.listTripItems(db, id))[0].is_packed, 1);
  await planning.markTripReady(db, id);
  await repo.setTripItemPacked(db, item.id, false);
  assert.equal((await repo.getTrip(db, id)).ready_at, null);
  await planning.setImportant(db, id, item.id, false);
  await planning.markTripReady(db, id);
  assert.ok((await repo.getTrip(db, id)).ready_at);
  await repo.resetTripChecklist(db, id);
  assert.equal((await repo.getTrip(db, id)).ready_at, null);
});

test("reminder presets use local calendar days and clamp one-month offsets", async (t) => {
  assert.equal(
    planning.localDate(
      planning.reminderDate(new Date(2030, 2, 31, 9), "month"),
    ),
    "2030-02-28",
  );
  assert.equal(
    planning.localDate(
      planning.reminderDate(new Date(2032, 2, 31, 9), "month"),
    ),
    "2032-02-29",
  );
  const day = planning.reminderDate(new Date(2030, 6, 5, 9), "day");
  assert.equal(day.getHours(), 9);
  assert.equal(day.getDate(), 4);
  assert.equal(
    planning.localDate(planning.reminderDate(new Date(2030, 0, 3, 9), "week")),
    "2029-12-27",
  );
  const { db } = await setup(t);
  const id = await journalRepo.createPlainTrip(db, "Future", "2030-06-01");
  await repo.completeTrip(db, id);
  const departure = new Date(Date.now() + 86400000);
  await planning.scheduleTrip(db, id, departure);
  assert.equal(
    (await repo.getTrip(db, id)).scheduled_at,
    departure.toISOString(),
  );
  assert.equal((await repo.getTrip(db, id)).status, "active");
  await planning.markTripReady(db, id);
  await planning.scheduleTrip(db, id, new Date(departure.getTime() + 3600000));
  assert.ok(
    (await repo.getTrip(db, id)).ready_at,
    "changing the date does not erase finished packing",
  );
  await assert.rejects(planning.scheduleTrip(db, id, new Date(0)), /future/);
});

test("recipes, photos and reminders survive backup without reusing native notification IDs", async (t) => {
  const { db } = await setup(t);
  const trip = await journalRepo.createPlainTrip(
    db,
    "Cooking trip",
    "2030-01-01",
  );
  const recipe = await recipes.saveRecipe(db, {
    title: "Camp pasta",
    ingredients: "Pasta\nWater",
    instructions: "Boil water. Cook pasta.",
    notes: "Tried by the lake",
    image_uri: "recipe.jpg",
    source_url: "https://example.org/recipe",
    tried: 1,
  });
  files.set("recipe.jpg", "photo bytes");
  const due = new Date(Date.now() + 86400000).toISOString();
  await db.runAsync(
    "INSERT INTO reminders VALUES (?,?,?,?,?)",
    "r1",
    trip,
    "Pack the cookpot",
    due,
    "old-device-id",
  );
  importUri = await backup.createBackup(db);
  assert.equal(
    JSON.parse(files.get(importUri)).data.reminders[0].notification_id,
    null,
  );
  await recipes.deleteRecipe(db, recipe);
  await backup.importBackup(db);
  const restored = await recipes.getRecipe(db, recipe);
  assert.equal(restored.tried, 1);
  assert.equal(files.get(restored.image_uri), "photo bytes");
  assert.equal(
    (await planning.listReminders(db, trip))[0].notification_id,
    null,
  );
  assert.equal(
    (await planning.listReminders(db, trip))[0].label,
    "Pack the cookpot",
  );
  await assert.rejects(
    recipes.saveRecipe(db, { ...restored, title: " " }),
    /title/,
  );
});

test("recipe imports handle graphs and nested instructions without executing markup", () => {
  const html =
    '<script type="application/ld+json">' +
    JSON.stringify({
      "@graph": [
        {
          "@type": ["Recipe"],
          name: "Soup &amp; bread",
          recipeIngredient: ["Water", "Salt"],
          recipeInstructions: [
            {
              "@type": "HowToSection",
              itemListElement: [
                { text: "<b>Boil</b> water" },
                { text: "Add salt" },
              ],
            },
          ],
        },
      ],
    }) +
    "</script>";
  const draft = recipeImport.parseRecipeHtml(html, "https://example.org/soup");
  assert.equal(draft.title, "Soup & bread");
  assert.equal(draft.ingredients, "Water\nSalt");
  assert.equal(draft.instructions, "Boil water\n\nAdd salt");
  assert.throws(
    () =>
      recipeImport.parseRecipeHtml(
        "<html>No recipe</html>",
        "https://example.org",
      ),
    /No structured/,
  );
  assert.throws(
    () =>
      recipeImport.parseRecipeHtml(
        "x".repeat(2_000_001),
        "https://example.org",
      ),
    /too large/,
  );
});

test("map theme and sticker changes preserve viewport and reuse the draggable draft marker", () => {
  const vm = require("node:vm");
  const { themes } = load("src/lib/theme.ts");
  const { makeJournalMapHtml } = load("src/lib/journalMapHtml.ts");
  const html = makeJournalMapHtml(themes.spring);
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  const positions = [],
    markers = [],
    css = {},
    messages = [];
  const map = {
    setView(point) {
      positions.push(point);
      return this;
    },
    flyTo(point) {
      positions.push(point);
      return this;
    },
    invalidateSize() {},
    getZoom() {
      return 6;
    },
    on() {},
    getCenter() {},
  };
  const layer = {
    addTo() {
      return this;
    },
    on() {
      return this;
    },
    clearLayers() {},
  };
  const L = {
    map: () => map,
    tileLayer: () => layer,
    layerGroup: () => layer,
    divIcon: (value) => value,
    marker(point, options) {
      const marker = {
        point,
        options,
        addTo() {
          return this;
        },
        on() {},
        setLatLng(next) {
          this.point = next;
        },
        setIcon(icon) {
          this.options.icon = icon;
        },
      };
      markers.push(marker);
      return marker;
    },
  };
  const window = {
    ReactNativeWebView: {
      postMessage: (data) => messages.push(JSON.parse(data)),
    },
  };
  window.L = L;
  vm.runInNewContext(script, {
    window,
    L,
    document: {
      documentElement: {
        style: {
          setProperty: (key, value) => {
            css[key] = value;
          },
        },
      },
    },
  });
  const journals = [
    { id: "j1", title: "<b>Literal title</b>", latitude: 59, longitude: 18 },
  ];
  window.syncMap({
    journals,
    draft: { latitude: 60, longitude: 19 },
    palette: themes.spring,
  });
  const draft = markers.find((marker) => marker.options.draggable);
  const viewportChanges = positions.length;
  journals[0].pin_sticker = "🌸";
  journals[0].pin_color = "#E9A6BF";
  window.syncMap({
    journals,
    draft: { latitude: 60, longitude: 19 },
    draftSticker: "🌲",
    draftColor: "#8FBED9",
    palette: themes.ocean,
  });
  assert.ok(draft.options.icon.html.includes("background:#8FBED9"));
  assert.ok(markers.at(-1).options.icon.html.includes("background:#E9A6BF"));
  assert.ok(draft.options.icon.html.includes("🌲"));
  assert.ok(markers.at(-1).options.icon.html.includes("🌸"));
  journals[0].pin_sticker = "<img src=x onerror=alert(1)>";
  window.syncMap({
    journals,
    draft: { latitude: 60, longitude: 19 },
    palette: themes.ocean,
  });
  assert.ok(!markers.at(-1).options.icon.html.includes("<img"));
  assert.equal(positions.length, viewportChanges);
  assert.equal(markers.filter((marker) => marker.options.draggable).length, 1);
  assert.equal(draft.point[0], 60);
  assert.equal(css["--pin"], themes.ocean.primary);
  assert.equal(messages[0].type, "ready");
  window.focusPin("j1");
  assert.equal(positions.at(-1)[0], 59);
  assert.equal(positions.at(-1)[1], 18);
  assert.match(markers.at(-1).options.icon.html, /focused/);
});
