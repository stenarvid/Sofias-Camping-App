const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Exercise the real repository/migration SQL with an in-memory SQLite database.
const cache = new Map();
const files = new Map();
let importUri = '';
class File {
  constructor(...parts) { this.uri = parts.join('/'); }
  get exists() { return files.has(this.uri); }
  delete() { files.delete(this.uri); }
  create() { files.set(this.uri, ''); }
  write(value) { files.set(this.uri, value); }
  async text() { return files.get(this.uri); }
  async base64() { return Buffer.from(files.get(this.uri)).toString('base64'); }
}
function load(relative) {
  const filename = path.resolve(__dirname, '..', relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const requireLocal = name => {
    if (name === 'expo-file-system') return { File, Paths: { cache: 'cache' } };
    if (name === 'expo-sharing') return { isAvailableAsync: async () => false };
    if (name === 'expo-document-picker') return { getDocumentAsync: async () => ({ canceled: false, assets: [{ uri: importUri }] }) };
    if (name === './photos') return {
      extensionFromUri: () => 'jpg',
      restorePhoto: (data, extension) => { const uri = `restored/${files.size}.${extension}`; files.set(uri, Buffer.from(data, 'base64').toString()); return uri; },
    };
    return load(name.startsWith('@/') ? name.slice(2) + '.ts' : path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(filename), name + '.ts')));
  };
  new Function('require', 'module', 'exports', source)(requireLocal, module, module.exports);
  return module.exports;
}
const repo = load('src/db/repository.ts');
const { migrateDb } = load('src/db/migrate.ts');
const tree = load('src/lib/itemTree.ts');
const backup = load('src/lib/backup.ts');
const journalRepo = load('src/db/journals.ts');
const themePreference = load('src/db/themePreference.ts');
const { seasonForDate, seasonalPalettes } = load('src/lib/theme.ts');

test('seasonal colors cover every local-calendar month and season boundary', () => {
  const expected = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
  expected.forEach((season, month) => {
    assert.equal(seasonForDate(new Date(2026, month, 1)), season);
    assert.equal(seasonForDate(new Date(2026, month + 1, 0, 23, 59)), season);
    for (const value of Object.values(seasonalPalettes[season])) assert.match(value, /^#[0-9a-f]{6}$/i);
  });
});

test('manual theme selection persists through migrations and rejects invalid themes', async t => {
  const { db } = await setup(t);
  assert.equal(await themePreference.readTheme(db), 'spring');
  for (const theme of ['winter', 'summer', 'autumn', 'lavender', 'ocean', 'sunset', 'spring']) {
    await themePreference.saveTheme(db, theme);
    await migrateDb(db);
    assert.equal(await themePreference.readTheme(db), theme);
  }
  await assert.rejects(themePreference.saveTheme(db, 'invalid'), /Unknown theme/);
  assert.equal(await themePreference.readTheme(db), 'spring');
  await db.runAsync('UPDATE app_preferences SET value = ? WHERE key = ?', 'unknown-old-theme', 'theme');
  assert.equal(await themePreference.readTheme(db), 'spring');
});
function database() {
  const raw = new DatabaseSync(':memory:');
  return {
    raw,
    execAsync: async sql => raw.exec(sql),
    runAsync: async (sql, ...args) => raw.prepare(sql).run(...args),
    getAllAsync: async (sql, ...args) => raw.prepare(sql).all(...args),
    getFirstAsync: async (sql, ...args) => raw.prepare(sql).get(...args) ?? null,
    withTransactionAsync: async callback => {
      raw.exec('BEGIN');
      try { await callback(); raw.exec('COMMIT'); } catch (error) { raw.exec('ROLLBACK'); throw error; }
    },
  };
}
async function setup(t) {
  const db = database();
  t.after(() => db.raw.close());
  await migrateDb(db);
  const categoryId = (await repo.listCategories(db))[0].id;
  const add = (name, extra = {}) => repo.saveOwnedItem(db, { name, categoryId, ...extra });
  return { db, categoryId, add };
}

test('migration upgrades populated legacy tables and is repeatable', async t => {
  const db = database(); t.after(() => db.raw.close());
  db.raw.exec(`CREATE TABLE owned_items (id TEXT PRIMARY KEY, name TEXT, description TEXT, category_id TEXT, image_uri TEXT, created_at TEXT);
    CREATE TABLE trip_items (id TEXT PRIMARY KEY, trip_id TEXT, owned_item_id TEXT, name TEXT, category_id TEXT, category_name TEXT, category_icon TEXT, is_essential INTEGER, is_packed INTEGER, sort_order INTEGER);
    INSERT INTO owned_items (id,name) VALUES ('old','Old cookpot');
    INSERT INTO trip_items (id,name,is_packed) VALUES ('history','Old cookpot',1);`);
  await migrateDb(db); await migrateDb(db);
  assert.equal((await repo.getOwnedItem(db, 'old')).parent_item_id, null);
  assert.equal((await repo.getOwnedItem(db, 'old')).quantity, 1);
  assert.equal((await repo.getOwnedItem(db, 'old')).fill_percent, null);
  assert.equal(db.raw.prepare('SELECT quantity FROM trip_items').get().quantity, 1);
  assert.equal(db.raw.prepare('SELECT is_packed FROM trip_items').get().is_packed, 1);
});

test('attach, nest, move, detach and reject cycles atomically', async t => {
  const { db, add } = await setup(t);
  const pot = await add('Trangia', { newChildren: ['Burner', 'Pan'] });
  const burner = (await repo.listOwnedItems(db)).find(item => item.name === 'Burner');
  const cap = await add('Cap', { parentId: burner.id });
  await assert.rejects(add('Invalid rename', { id: pot, parentId: cap }), /cannot be a sub-item/);
  assert.equal((await repo.getOwnedItem(db, pot)).name, 'Trangia');
  await assert.rejects(add('Self', { id: pot, childIds: [pot] }), /cannot be a sub-item/);
  const bag = await add('Bag', { childIds: [burner.id] });
  assert.equal((await repo.getOwnedItem(db, burner.id)).parent_item_id, bag);
  assert.equal(tree.descendants(await repo.listOwnedItems(db), bag).length, 2);
  await add('Bag', { id: bag, childIds: [] });
  assert.equal((await repo.getOwnedItem(db, burner.id)).parent_item_id, null);
  await repo.deleteOwnedItem(db, burner.id);
  assert.equal((await repo.getOwnedItem(db, cap)).parent_item_id, null);
});

test('trip snapshots include nested parts once and packing remains independent', async t => {
  const { db, add } = await setup(t);
  const pot = await add('Trangia', { newChildren: ['Burner'] });
  const burner = (await repo.listOwnedItems(db)).find(item => item.name === 'Burner');
  const cap = await add('Cap', { parentId: burner.id });
  const kitId = await repo.saveKit(db, { name: 'Camping', selections: [{ ownedItemId: pot, isEssential: true }, { ownedItemId: burner.id, isEssential: false }] });
  const tripId = await repo.createTripFromKit(db, { name: 'Weekend', kitId, startDate: '2026-09-21' });
  let rows = await repo.listTripItems(db, tripId);
  assert.equal(rows.length, 3);
  assert.ok(rows.every(item => item.is_essential === 1 && item.is_packed === 0));
  const parent = rows.find(item => item.owned_item_id === pot);
  const child = rows.find(item => item.owned_item_id === burner.id);
  assert.equal(child.parent_item_id, parent.id);
  assert.equal(rows.find(item => item.owned_item_id === cap).parent_item_id, child.id);
  await repo.setTripItemPacked(db, parent.id, true);
  rows = await repo.listTripItems(db, tripId);
  assert.equal(rows.filter(item => item.is_packed).length, 1);
  await add('Changed gear', { id: pot, childIds: [] });
  await repo.deleteOwnedItem(db, burner.id);
  rows = await repo.listTripItems(db, tripId);
  assert.equal(rows.find(item => item.id === parent.id).name, 'Trangia');
  assert.equal(rows.find(item => item.id === child.id).parent_item_id, parent.id);
  await repo.resetTripChecklist(db, tripId);
  assert.ok((await repo.listTripItems(db, tripId)).every(item => !item.is_packed));
});

test('backup round trip retains hierarchy; legacy backups and invalid cycles are handled', async t => {
  const { db, add } = await setup(t);
  const pot = await add('Trangia', { newChildren: ['Pan'] });
  const kitId = await repo.saveKit(db, { name: 'Kit', selections: [{ ownedItemId: pot, isEssential: false }] });
  const tripId = await repo.createTripFromKit(db, { name: 'Trip', kitId, startDate: '2026-09-21' });
  importUri = await backup.createBackup(db);
  const original = files.get(importUri);
  await repo.deleteOwnedItem(db, pot);
  await backup.importBackup(db);
  assert.equal((await repo.listOwnedItems(db)).find(item => item.name === 'Pan').parent_item_id, pot);
  assert.equal(tree.roots(await repo.listTripItems(db, tripId)).length, 1);
  const invalid = JSON.parse(original);
  invalid.data.owned_items.find(item => item.id === pot).parent_item_id = pot;
  files.set(importUri, JSON.stringify(invalid));
  await assert.rejects(backup.importBackup(db), /cannot be a sub-item/);
  assert.equal((await repo.listOwnedItems(db)).length, 2);
  const legacy = JSON.parse(original); legacy.version = 1;
  for (const table of ['owned_items', 'trip_items']) for (const item of legacy.data[table]) delete item.parent_item_id;
  files.set(importUri, JSON.stringify(legacy));
  await backup.importBackup(db);
  assert.ok((await repo.listOwnedItems(db)).every(item => item.parent_item_id === null));
});

test('quantity and fill targets persist, validate and snapshot independently for sub-items', async t => {
  const { db, add } = await setup(t);
  const bag = await add('Bag', { quantity: 2 });
  const bottle = await add('Water bottle', { parentId: bag, quantity: 3, fillPercent: 75 });
  const kitId = await repo.saveKit(db, { name: 'Water kit', selections: [{ ownedItemId: bag, isEssential: true }] });
  const tripId = await repo.createTripFromKit(db, { name: 'Walk', kitId, startDate: '2026-09-21' });
  const rows = await repo.listTripItems(db, tripId);
  assert.equal(rows.find(item => item.owned_item_id === bag).quantity, 2);
  const snapshot = rows.find(item => item.owned_item_id === bottle);
  assert.equal(snapshot.quantity, 3); // Counts are totals, not multiplied by parent quantity.
  assert.equal(snapshot.fill_percent, 75);
  await add('Water bottle', { id: bottle, quantity: 4, fillPercent: 0 });
  assert.equal((await repo.getOwnedItem(db, bottle)).fill_percent, 0);
  await add('Renamed bottle', { id: bottle });
  assert.equal((await repo.getOwnedItem(db, bottle)).quantity, 4);
  assert.equal((await repo.getOwnedItem(db, bottle)).fill_percent, 0);
  await add('Water bottle', { id: bottle, fillPercent: null });
  assert.equal((await repo.getOwnedItem(db, bottle)).fill_percent, null);
  const saved = (await repo.listTripItems(db, tripId)).find(item => item.id === snapshot.id);
  assert.equal(saved.quantity, 3);
  assert.equal(saved.fill_percent, 75);
  for (const quantity of [0, -1, 1.5, NaN, Infinity, 10000]) await assert.rejects(add('Invalid', { quantity }), /Quantity/);
  for (const fillPercent of [-1, 101, 12.5, NaN, Infinity]) await assert.rejects(add('Invalid', { fillPercent }), /Fill level/);
  await repo.setTripItemPacked(db, snapshot.id, true);
  await repo.resetTripChecklist(db, tripId);
  assert.equal((await repo.listTripItems(db, tripId)).find(item => item.id === snapshot.id).fill_percent, 75);
});

test('backups preserve quantities and empty/full targets and reject invalid values before replacing data', async t => {
  const { db, add } = await setup(t);
  const full = await add('Full bottle', { quantity: 2, fillPercent: 100 });
  await add('Empty bottle', { fillPercent: 0 });
  const kitId = await repo.saveKit(db, { name: 'Kit', selections: [{ ownedItemId: full, isEssential: false }] });
  const tripId = await repo.createTripFromKit(db, { name: 'Trip', kitId, startDate: '2026-09-21' });
  importUri = await backup.createBackup(db);
  const original = files.get(importUri);
  await backup.importBackup(db);
  assert.equal((await repo.getOwnedItem(db, full)).quantity, 2);
  assert.equal((await repo.getOwnedItem(db, full)).fill_percent, 100);
  assert.equal((await repo.listOwnedItems(db)).find(item => item.name === 'Empty bottle').fill_percent, 0);
  assert.equal((await repo.listTripItems(db, tripId))[0].fill_percent, 100);
  const invalid = JSON.parse(original); invalid.data.owned_items[0].quantity = -2;
  files.set(importUri, JSON.stringify(invalid));
  await assert.rejects(backup.importBackup(db), /Quantity/);
  assert.equal((await repo.getOwnedItem(db, full)).quantity, 2);
  const legacy = JSON.parse(original); legacy.version = 2;
  for (const table of ['owned_items', 'trip_items']) for (const item of legacy.data[table]) { delete item.quantity; delete item.fill_percent; }
  files.set(importUri, JSON.stringify(legacy));
  await backup.importBackup(db);
  assert.equal((await repo.getOwnedItem(db, full)).quantity, 1);
  assert.equal((await repo.getOwnedItem(db, full)).fill_percent, null);
  assert.equal((await repo.listTripItems(db, tripId))[0].quantity, 1);
});

test('map journals keep multiple posts, photos and moods across reloads and backups', async t => {
  const { db } = await setup(t);
  const journalId = await journalRepo.createJournal(db, { title: ' First Trip! ', latitude: 59.3, longitude: 18.1 });
  files.set('photos/sunset.jpg', 'sunset image bytes');
  await journalRepo.addJournalPost(db, { journalId, imageUri: 'photos/sunset.jpg', description: 'Sunset by the lake', emoji: '🌅', mood: 'Peaceful' });
  const second = await journalRepo.addJournalPost(db, { journalId, imageUri: null, description: 'Morning coffee', emoji: '😊', mood: 'Rested' });
  const [journal] = await journalRepo.listJournals(db);
  assert.equal(journal.title, 'First Trip!');
  assert.equal(journal.post_count, 2);
  assert.equal(journal.cover_uri, 'photos/sunset.jpg');
  assert.equal((await journalRepo.listJournalPosts(db, journalId))[0].id, second);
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
  const photo = posts.find(post => post.image_uri);
  assert.equal(files.get(photo.image_uri), 'sunset image bytes');
  assert.equal(photo.mood, 'Peaceful');
  assert.equal(photo.emoji, '🌅');
  await journalRepo.deleteJournalPost(db, second);
  assert.equal((await journalRepo.listJournals(db))[0].post_count, 1);
});

test('journals reject invalid pins, blank titles, empty posts and orphan posts', async t => {
  const { db } = await setup(t);
  for (const [latitude, longitude] of [[91, 0], [0, 181], [NaN, 0], [0, Infinity]]) {
    await assert.rejects(journalRepo.createJournal(db, { title: 'Trip', latitude, longitude }), /valid spot/);
  }
  await assert.rejects(journalRepo.createJournal(db, { title: ' ', latitude: 0, longitude: 0 }), /title/);
  const journalId = await journalRepo.createJournal(db, { title: 'At the equator', latitude: 0, longitude: 0 });
  await assert.rejects(journalRepo.addJournalPost(db, { journalId, imageUri: null, description: '', emoji: '😊', mood: '' }), /Add a photo/);
  await assert.rejects(journalRepo.addJournalPost(db, { journalId: 'missing', imageUri: null, description: 'Hello', emoji: '😊', mood: '' }), /FOREIGN KEY/);
  await assert.rejects(journalRepo.addJournalPost(db, { journalId, imageUri: null, description: 'Hello', emoji: '😊', mood: 'a'.repeat(161) }), /under 160/);
  assert.equal((await journalRepo.listJournalPosts(db, journalId)).length, 0);
});

test('incomplete or malformed backups cannot erase current data', async t => {
  const { db, add } = await setup(t);
  const itemId = await add('Keep this tent');
  const journalId = await journalRepo.createJournal(db, { title: 'Keep this journal', latitude: 0, longitude: 0 });
  importUri = await backup.createBackup(db);
  const original = JSON.parse(files.get(importUri));
  const missingTable = structuredClone(original); delete missingTable.data.kits;
  const missingJournals = structuredClone(original); delete missingJournals.data.journals;
  const nullRow = structuredClone(original); nullRow.data.owned_items = [null];
  const badAttachments = structuredClone(original); badAttachments.attachments = {};
  for (const value of [null, { app: 'CampMate', version: 4, data: {} }, missingTable, missingJournals, nullRow, badAttachments]) {
    files.set(importUri, JSON.stringify(value));
    await assert.rejects(backup.importBackup(db));
    assert.equal((await repo.getOwnedItem(db, itemId)).name, 'Keep this tent');
    assert.equal((await journalRepo.getJournal(db, journalId)).title, 'Keep this journal');
  }
  const old = structuredClone(original); old.version = 3; delete old.data.journals; delete old.data.journal_posts;
  files.set(importUri, JSON.stringify(old));
  await backup.importBackup(db);
  assert.equal((await repo.getOwnedItem(db, itemId)).name, 'Keep this tent');
});

test('map theme changes preserve viewport and reuse the draggable draft marker', () => {
  const vm = require('node:vm');
  const { themes } = load('src/lib/theme.ts');
  const { makeJournalMapHtml } = load('src/lib/journalMapHtml.ts');
  const html = makeJournalMapHtml(themes.spring);
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  const positions = [], markers = [], css = {}, messages = [];
  const map = { setView(point) { positions.push(point); return this; }, on() {}, getCenter() {} };
  const layer = { addTo() { return this; }, on() { return this; }, clearLayers() {} };
  const L = {
    map: () => map, tileLayer: () => layer, layerGroup: () => layer, divIcon: value => value,
    marker(point, options) { const marker = { point, options, addTo() { return this; }, on() {}, setLatLng(next) { this.point = next; } }; markers.push(marker); return marker; },
  };
  const window = { ReactNativeWebView: { postMessage: data => messages.push(JSON.parse(data)) } };
  window.L = L;
  vm.runInNewContext(script, { window, L, document: { documentElement: { style: { setProperty: (key, value) => { css[key] = value; } } } } });
  const journals = [{ id: 'j1', title: '<b>Literal title</b>', latitude: 59, longitude: 18 }];
  window.syncMap({ journals, draft: { latitude: 60, longitude: 19 }, palette: themes.spring });
  const draft = markers.find(marker => marker.options.draggable);
  const viewportChanges = positions.length;
  window.syncMap({ journals, draft: { latitude: 60, longitude: 19 }, palette: themes.ocean });
  assert.equal(positions.length, viewportChanges);
  assert.equal(markers.filter(marker => marker.options.draggable).length, 1);
  assert.equal(draft.point[0], 60);
  assert.equal(css['--pin'], themes.ocean.primary);
  assert.equal(messages[0].type, 'ready');
});
