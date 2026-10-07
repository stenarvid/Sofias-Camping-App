import * as Notifications from "@/src/lib/localNotifications";
import { Platform } from "react-native";
import type { SQLiteDatabase } from "expo-sqlite";
import { makeId } from "./id";
import type { Reminder } from "@/src/db/planning";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function addReminder(
  db: SQLiteDatabase,
  tripId: string,
  label: string,
  due: Date,
) {
  if (!label.trim())
    throw new Error("Enter what you want to be reminded about.");
  if (!Number.isFinite(due.getTime()) || due.getTime() <= Date.now())
    throw new Error("The reminder must be in the future. Choose another time.");
  // Android needs its channel before the OS permission/scheduling flow.
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("packing", {
      name: "Trips and packing",
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: "default",
    });
  const permission = await Notifications.requestPermissionsAsync();
  if (
    !permission.granted &&
    permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL
  )
    throw new Error(
      "Notifications are disabled. Enable them for CampMate in your phone settings, then try again.",
    );
  const id = makeId("reminder");
  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "CampMate packing reminder",
      body: label.trim(),
      sound: "default",
      data: { tripId, reminderId: id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: due,
      channelId: "packing",
    },
  });
  // Undo the OS schedule if persistence fails, or the user would receive an
  // alert that the app has no record of and cannot later cancel.
  try {
    await db.runAsync(
      "INSERT INTO reminders (id,trip_id,label,due_at,notification_id) VALUES (?,?,?,?,?)",
      id,
      tripId,
      label.trim(),
      due.toISOString(),
      notificationId,
    );
  } catch (error) {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    throw error;
  }
}
export async function removeReminder(db: SQLiteDatabase, reminder: Reminder) {
  if (reminder.notification_id)
    await Notifications.cancelScheduledNotificationAsync(
      reminder.notification_id,
    );
  await db.runAsync("DELETE FROM reminders WHERE id=?", reminder.id);
}
export async function cancelTripReminders(db: SQLiteDatabase, tripId: string) {
  for (const reminder of await db.getAllAsync<Reminder>(
    "SELECT * FROM reminders WHERE trip_id=?",
    tripId,
  ))
    await removeReminder(db, reminder);
}
// A deleted trip or restored backup must not leave orphan notifications behind.
export async function reconcileReminders(db: SQLiteDatabase) {
  const saved = await db.getAllAsync<Reminder>("SELECT * FROM reminders");
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const valid = new Set(saved.map((row) => row.notification_id));
  const scheduled = new Set(
    pending.map((notification) => notification.identifier),
  );
  // Only cancel notifications carrying our reminderId; other app schedules
  // should not be touched during startup reconciliation.
  for (const notification of pending) {
    if (
      notification.content.data?.reminderId &&
      !valid.has(notification.identifier)
    )
      await Notifications.cancelScheduledNotificationAsync(
        notification.identifier,
      );
  }
  for (const reminder of saved) {
    if (
      reminder.notification_id &&
      !scheduled.has(reminder.notification_id) &&
      Date.parse(reminder.due_at) > Date.now()
    )
      await db.runAsync(
        "UPDATE reminders SET notification_id=NULL WHERE id=?",
        reminder.id,
      );
  }
}
