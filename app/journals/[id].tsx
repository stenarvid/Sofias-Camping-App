// Old journal links still work after journals were merged into trips. Look up
// the migrated trip ID before redirecting.
import { useEffect, useState } from "react";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { Screen } from "@/src/components/ui";
import { Text } from "react-native";
export default function LegacyJournalRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [tripId, setTripId] = useState<string | null>(null);
  useEffect(() => {
    db.getFirstAsync<{ id: string }>(
      "SELECT id FROM trips WHERE legacy_journal_id = ? OR id = ? ORDER BY legacy_journal_id IS NOT NULL DESC LIMIT 1",
      id,
      id,
    ).then((row) => setTripId(row?.id ?? id));
  }, [db, id]);
  return tripId ? (
    <Redirect href={`/trips/${tripId}`} />
  ) : (
    <Screen>
      <Text>Loading trip...</Text>
    </Screen>
  );
}
