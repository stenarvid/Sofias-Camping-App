import { useRef, useState } from "react";
import { Alert, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import { setTripLocation } from "@/src/db/journals";
import type { Journal } from "@/src/types/models";
import JournalMap from "./JournalMap";
import { Button, Card } from "./ui";

// Edit a trip's saved pin using a draft marker. Moving the marker does not
// change the database until Save location is pressed.
export default function TripLocation({
  trip,
  onSaved,
}: {
  trip: Journal;
  onSaved: () => Promise<void>;
}) {
  const db = useSQLiteContext();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const save = async () => {
    if (!draft || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await setTripLocation(db, trip.id, draft.latitude, draft.longitude);
      await onSaved();
      setEditing(false);
    } catch {
      Alert.alert("Could not save location", "Please try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return (
    <View style={{ gap: 12 }}>
      <Button
        title={trip.latitude == null ? "Add map pin" : "Move map pin"}
        variant="secondary"
        onPress={() => {
          setEditing(true);
          setDraft(
            trip.latitude != null && trip.longitude != null
              ? { latitude: trip.latitude, longitude: trip.longitude }
              : null,
          );
        }}
      />
      {editing ? (
        <Card style={{ gap: 12 }}>
          <JournalMap
            journals={trip.latitude == null ? [] : [trip]}
            draft={draft}
            draftSticker={trip.pin_sticker}
            draftColor={trip.pin_color}
            onPlace={(point) => {
              if (!busy.current) setDraft(point);
            }}
            onOpen={() => {}}
          />
          <Button
            title="Save location"
            disabled={!draft || saving}
            onPress={save}
          />
          <Button
            title="Cancel"
            variant="secondary"
            disabled={saving}
            onPress={() => setEditing(false)}
          />
        </Card>
      ) : null}
    </View>
  );
}
