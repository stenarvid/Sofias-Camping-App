import type { SQLiteDatabase } from "expo-sqlite";
import { makeId } from "@/src/lib/id";

export type Reminder = {
  id: string;
  trip_id: string;
  label: string;
  due_at: string;
  notification_id: string | null;
};
export function reminderDate(
  start: Date,
  preset: "day" | "week" | "month",
): Date {
  const result = new Date(start);
  if (preset === "month") {
    // Clamp dates such as March 31 to the last day of the previous month.
    const day = result.getDate();
    result.setDate(1);
    result.setMonth(result.getMonth() - 1);
    const lastDay = new Date(
      result.getFullYear(),
      result.getMonth() + 1,
      0,
    ).getDate();
    result.setDate(Math.min(day, lastDay));
  } else result.setDate(result.getDate() - (preset === "week" ? 7 : 1));
  return result;
}
export function localDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export async function scheduleTrip(db: SQLiteDatabase, id: string, date: Date) {
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now())
    throw new Error("Choose a future departure date and time.");
  // Rescheduling an active trip keeps its packing confirmation. Reopening an
  // ended trip clears that confirmation and its old end date.
  const result = await db.runAsync(
    "UPDATE trips SET scheduled_at=?,start_date=?,ready_at=CASE WHEN status='completed' THEN NULL ELSE ready_at END,status='active',end_date=NULL WHERE id=?",
    date.toISOString(),
    localDate(date),
    id,
  );
  if (!result.changes) throw new Error("Trip no longer exists.");
}
export function listReminders(db: SQLiteDatabase, tripId: string) {
  return db.getAllAsync<Reminder>(
    "SELECT * FROM reminders WHERE trip_id=? ORDER BY due_at",
    tripId,
  );
}
export async function markTripReady(db: SQLiteDatabase, id: string) {
  // Enforce the required-item rule in SQLite as well as in the review UI.
  // A stale screen therefore cannot confirm a checklist that changed elsewhere.
  await db.withTransactionAsync(async () => {
    const missing = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM trip_items WHERE trip_id=? AND is_essential=1 AND is_packed=0",
      id,
    );
    if (missing.length)
      throw new Error(
        `Pack required items first: ${missing.map((item) => item.name).join(", ")}`,
      );
    const result = await db.runAsync(
      "UPDATE trips SET ready_at=? WHERE id=?",
      new Date().toISOString(),
      id,
    );
    if (!result.changes) throw new Error("Trip no longer exists.");
  });
}
export async function reopenPacking(db: SQLiteDatabase, id: string) {
  const result = await db.runAsync(
    "UPDATE trips SET ready_at=NULL WHERE id=? AND status='active'",
    id,
  );
  if (!result.changes)
    throw new Error("Only an active trip can return to packing.");
}
export async function setImportant(
  db: SQLiteDatabase,
  tripId: string,
  itemId: string,
  important: boolean,
) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      "UPDATE trip_items SET is_essential=? WHERE id=? AND trip_id=?",
      important ? 1 : 0,
      itemId,
      tripId,
    );
    await db.runAsync("UPDATE trips SET ready_at=NULL WHERE id=?", tripId);
  });
}
export async function addRequiredItem(
  db: SQLiteDatabase,
  tripId: string,
  name: string,
) {
  if (!name.trim() || name.length > 120)
    throw new Error("Enter an item name of 1–120 characters.");
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO trip_items (id,trip_id,name,category_name,category_icon,is_essential,is_packed) VALUES (?,?,?,'Required extras','warning-outline',1,0)`,
      makeId("tripitem"),
      tripId,
      name.trim(),
    );
    await db.runAsync("UPDATE trips SET ready_at=NULL WHERE id=?", tripId);
  });
}
