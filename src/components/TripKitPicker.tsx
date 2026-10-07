import { useEffect, useRef, useState } from "react";
import { Alert, Text } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { router } from "expo-router";
import { createTripFromKit, listKits } from "@/src/db/repository";
import type { Kit, Trip } from "@/src/types/models";
import { Button, Card, useUI } from "./ui";

// Trips created from a map pin can start without gear and receive a kit later.
// createTripFromKit attaches the checklist to this trip's existing ID.
export default function TripKitPicker({
  trip,
  onSaved,
}: {
  trip: Trip;
  onSaved: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const ui = useUI();
  const [kits, setKits] = useState<Kit[]>([]);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  useEffect(() => {
    listKits(db)
      .then(setKits)
      .catch(() => Alert.alert("Could not load kits"));
  }, [db]);
  const attach = async (kitId: string) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await createTripFromKit(db, {
        name: trip.name,
        startDate: trip.start_date,
        kitId,
        existingTripId: trip.id,
      });
      await onSaved();
    } catch (error) {
      Alert.alert(
        "Could not add checklist",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return (
    <Card style={{ gap: 8 }}>
      <Text style={ui.cardTitle}>Add a packing checklist</Text>
      <Text style={ui.muted}>Optional: choose a kit for this trip.</Text>
      {kits.map((kit) => (
        <Button
          key={kit.id}
          title={kit.name}
          variant="secondary"
          disabled={saving}
          onPress={() => attach(kit.id)}
        />
      ))}
      {!kits.length ? (
        <Button title="Create a kit" onPress={() => router.push("/kits/new")} />
      ) : null}
    </Card>
  );
}
