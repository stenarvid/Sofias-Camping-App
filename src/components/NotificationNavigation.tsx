import { useEffect } from "react";
import { AppState } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as Notifications from "@/src/lib/localNotifications";
import { reconcileReminders } from "@/src/lib/reminders";

export default function NotificationNavigation() {
  const db = useSQLiteContext();
  useEffect(() => {
    // The same tap can arrive from the launch response and the live listener.
    // Remember its native identifier so it opens the trip only once.
    let live = true;
    const seen = new Set<string>();
    const open = async (
      response: Notifications.NotificationResponse | null,
    ) => {
      if (!response || seen.has(response.notification.request.identifier))
        return;
      seen.add(response.notification.request.identifier);
      const id = response.notification.request.content.data?.tripId;
      if (
        typeof id === "string" &&
        (await db.getFirstAsync("SELECT id FROM trips WHERE id=?", id)) &&
        live
      )
        router.push(`/trips/${id}`);
      await Notifications.clearLastNotificationResponseAsync();
    };
    void Notifications.getLastNotificationResponseAsync()
      .then(open)
      .catch(() => {});
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        void open(response).catch(() => {});
      },
    );
    // Reconcile on launch and foreground return in case OS schedules changed
    // while CampMate was closed.
    const reconcile = () => {
      void reconcileReminders(db).catch(() => {});
    };
    reconcile();
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") reconcile();
    });
    return () => {
      live = false;
      subscription.remove();
      appState.remove();
    };
  }, [db]);
  return null;
}
