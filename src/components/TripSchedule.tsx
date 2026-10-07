import { useCallback, useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import type { Trip } from "@/src/types/models";
import {
  listReminders,
  reminderDate,
  scheduleTrip,
  type Reminder,
} from "@/src/db/planning";
import { addReminder, removeReminder } from "@/src/lib/reminders";
import { Button, Card, Field, useUI } from "./ui";
import { DateTimeField } from "./DateTimeField";

export default function TripSchedule({
  trip,
  onSaved,
}: {
  trip: Trip;
  onSaved: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const ui = useUI();
  const [open, setOpen] = useState(false);
  const [departure, setDeparture] = useState(
    new Date(trip.scheduled_at || `${trip.start_date}T09:00:00`),
  );
  // Reminder due dates are saved independently from departure; changing a trip
  // date should never silently move an existing notification.
  const [due, setDue] = useState(new Date(Date.now() + 86400000));
  const [label, setLabel] = useState(`Pack for ${trip.name}`);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const load = useCallback(
    async () => setReminders(await listReminders(db, trip.id)),
    [db, trip.id],
  );
  useFocusEffect(
    useCallback(() => {
      void load().catch(() => Alert.alert("Could not load reminders"));
    }, [load]),
  );
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await action();
      await load();
    } catch (error) {
      Alert.alert(
        "Could not save",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Card style={{ gap: 12 }}>
      <Text style={ui.cardTitle}>Scheduled trip date</Text>
      <DateTimeField
        label="Departure"
        value={departure}
        onChange={setDeparture}
      />
      <Button
        title="Save trip date"
        variant={open ? "secondary" : "primary"}
        disabled={busy}
        onPress={() =>
          run(async () => {
            await scheduleTrip(db, trip.id, departure);
            await onSaved();
          })
        }
      />
      <Button
        title={
          open
            ? "Hide reminders"
            : `Packing reminders${reminders.length ? ` (${reminders.length})` : ""}`
        }
        variant="secondary"
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <>
          <Text style={ui.muted}>
            Changing departure does not move existing reminders.
          </Text>
          <Field
            label="Remind me to…"
            value={label}
            onChangeText={setLabel}
            placeholder="Pack water, medication, charge the headlamp…"
            maxLength={200}
          />
          <View style={{ gap: 6 }}>
            {(
              [
                ["day", "1 day before"],
                ["week", "1 week before"],
                ["month", "1 month before"],
              ] as const
            ).map(([preset, title]) => (
              <Button
                key={preset}
                title={title}
                variant="secondary"
                onPress={() => setDue(reminderDate(departure, preset))}
              />
            ))}
          </View>
          <DateTimeField label="Reminder time" value={due} onChange={setDue} />
          <Button
            title="Schedule notification"
            variant="primary"
            disabled={busy || !label.trim()}
            onPress={() => run(() => addReminder(db, trip.id, label, due))}
          />
        </>
      ) : null}
      {open
        ? reminders.map((reminder) => (
            <View key={reminder.id} style={{ gap: 6 }}>
              <Text style={ui.label}>{reminder.label}</Text>
              <Text style={ui.muted}>
                {new Date(reminder.due_at).toLocaleString()}
                {!reminder.notification_id
                  ? " — not enabled on this device"
                  : ""}
              </Text>
              {!reminder.notification_id &&
              new Date(reminder.due_at).getTime() > Date.now() ? (
                <Button
                  title="Enable on this device"
                  disabled={busy}
                  onPress={() =>
                    run(async () => {
                      await addReminder(
                        db,
                        trip.id,
                        reminder.label,
                        new Date(reminder.due_at),
                      );
                      await removeReminder(db, reminder);
                    })
                  }
                />
              ) : null}
              <Button
                title="Remove reminder"
                disabled={busy}
                variant="secondary"
                onPress={() => run(() => removeReminder(db, reminder))}
              />
            </View>
          ))
        : null}
    </Card>
  );
}
