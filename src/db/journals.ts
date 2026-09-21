import type { SQLiteDatabase } from 'expo-sqlite';
import type { Journal, JournalPost } from '@/src/types/models';
import { makeId } from '@/src/lib/id';

export function validateJournal(title: string, latitude: number, longitude: number) {
  if (!title.trim() || title.trim().length > 120) throw new Error('Give your journal a title of 1–120 characters.');
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error('Choose a valid spot on the map.');
}

export function listJournals(db: SQLiteDatabase) {
  return db.getAllAsync<Journal>(`SELECT j.*, (SELECT COUNT(*) FROM journal_posts p WHERE p.journal_id = j.id) AS post_count,
    (SELECT image_uri FROM journal_posts p WHERE p.journal_id = j.id AND image_uri IS NOT NULL ORDER BY created_at DESC, rowid DESC LIMIT 1) AS cover_uri
    FROM journals j ORDER BY updated_at DESC, rowid DESC`);
}

export function getJournal(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Journal>('SELECT * FROM journals WHERE id = ?', id);
}

export async function createJournal(db: SQLiteDatabase, input: { title: string; latitude: number; longitude: number }) {
  validateJournal(input.title, input.latitude, input.longitude);
  const id = makeId('journal');
  const now = new Date().toISOString();
  await db.runAsync('INSERT INTO journals (id,title,latitude,longitude,created_at,updated_at) VALUES (?,?,?,?,?,?)', id, input.title.trim(), input.latitude, input.longitude, now, now);
  return id;
}

export function listJournalPosts(db: SQLiteDatabase, journalId: string) {
  return db.getAllAsync<JournalPost>('SELECT * FROM journal_posts WHERE journal_id = ? ORDER BY created_at DESC, rowid DESC', journalId);
}

export async function addJournalPost(db: SQLiteDatabase, input: { journalId: string; imageUri: string | null; description: string; emoji: string; mood: string }) {
  if (!input.description.trim() && !input.imageUri && !input.mood.trim()) throw new Error('Add a photo, description or mood to your post.');
  if (input.description.length > 1000 || input.mood.length > 160 || input.emoji.length > 32) throw new Error('Keep your description under 1000 characters, mood under 160, and emoji under 32.');
  const id = makeId('post');
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT INTO journal_posts (id,journal_id,image_uri,description,emoji,mood,created_at) VALUES (?,?,?,?,?,?,?)', id, input.journalId, input.imageUri, input.description.trim(), input.emoji.trim() || '🏕️', input.mood.trim(), now);
    await db.runAsync('UPDATE journals SET updated_at = ? WHERE id = ?', now, input.journalId);
  });
  return id;
}

export async function deleteJournal(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM journals WHERE id = ?', id);
}

export async function deleteJournalPost(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM journal_posts WHERE id = ?', id);
}
