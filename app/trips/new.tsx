import { useEffect, useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Button, Card, Field, Screen, useUI } from "@/src/components/ui";
import { DateTimeField } from "@/src/components/DateTimeField";
import { createPlainTrip } from "@/src/db/journals";
import { createTripFromKit, listKits } from "@/src/db/repository";
import { localDate, reminderDate, scheduleTrip } from "@/src/db/planning";
import { addReminder } from "@/src/lib/reminders";
import type { Kit } from "@/src/types/models";

export default function NewTrip() {
  const db = useSQLiteContext();
  const ui = useUI();
  const [kits, setKits] = useState<Kit[]>([]);
  const [kitId, setKitId] = useState("");
  const [name, setName] = useState("");
  const [departure, setDeparture] = useState(new Date(Date.now() + 3600000));
  const [reminder, setReminder] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    void listKits(db)
      .then(setKits)
      .catch(() => Alert.alert("Could not load kits"));
  }, [db]);
  // Creating the trip and registering its notification are separate operations.
  // If scheduling fails, keep the new trip accessible so it can be fixed there.
  const start = async () => {
    if (busy.current) return;
    if (!name.trim()) return Alert.alert("Trip name required");
    if (reminder && reminder.getTime() <= Date.now())
      return Alert.alert(
        "Reminder is in the past",
        "Choose a future reminder time or select No reminder.",
      );
    busy.current = true;
    setSaving(true);
    let id: string | null = null;
    try {
      id = kitId
        ? await createTripFromKit(db, {
            name,
            kitId,
            startDate: localDate(departure),
          })
        : await createPlainTrip(db, name, localDate(departure));
      if (departure.getTime() > Date.now())
        await scheduleTrip(db, id, departure);
      if (reminder)
        await addReminder(db, id, `Pack for ${name.trim()}`, reminder);
      router.replace(`/trips/${id}`);
    } catch (error) {
      if (id) router.replace(`/trips/${id}`);
      Alert.alert(
        id ? "Trip saved; scheduling needs attention" : "Could not create trip",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return (
    <Screen>
      <Field
        label="Trip name"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      <DateTimeField
        label="Departure date & time"
        value={departure}
        onChange={setDeparture}
      />
      <Card style={{ gap: 8 }}>
        <Text style={ui.cardTitle}>Packing notification (optional)</Text>
        <Button
          title="No reminder"
          variant="secondary"
          onPress={() => setReminder(null)}
        />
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
            onPress={() => setReminder(reminderDate(departure, preset))}
          />
        ))}
        <Button
          title="Custom reminder"
          variant="secondary"
          onPress={() => setReminder(new Date(Date.now() + 3600000))}
        />
        {reminder ? (
          <DateTimeField
            label="Selected notification time"
            value={reminder}
            onChange={setReminder}
          />
        ) : (
          <Text style={ui.muted}>No notification selected.</Text>
        )}
      </Card>
      <Text style={ui.cardTitle}>Packing kit (optional)</Text>
      <Button
        title={kitId ? "Skip checklist" : "No checklist selected"}
        variant="secondary"
        onPress={() => setKitId("")}
      />
      {kits.map((kit) => (
        <Button
          key={kit.id}
          title={`${kitId === kit.id ? "✓ " : ""}${kit.name}`}
          variant="secondary"
          onPress={() => setKitId(kit.id)}
        />
      ))}
      {!kits.length ? (
        <View>
          <Text style={ui.muted}>You can add a kit later.</Text>
        </View>
      ) : null}
      <Button
        title={saving ? "Saving…" : "Save trip"}
        variant="primary"
        disabled={saving}
        onPress={start}
      />
    </Screen>
  );
}
