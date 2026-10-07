// Home chooses one active trip to resume. The shared trip-stage helper decides
// which action to show.
import { useCallback, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSQLiteContext } from "expo-sqlite";
import { Button, Card, Screen, useUI } from "@/src/components/ui";
import { CampLandscape } from "@/src/components/CampLandscape";
import { SettingsButton } from "@/src/components/SettingsButton";
import { getHomeSummary } from "@/src/db/repository";
import { getTripSection, isUpcomingTrip } from "@/src/lib/tripStage";
import type { Trip } from "@/src/types/models";
import { useTheme } from "@/src/components/ThemeProvider";

export default function HomeScreen() {
  const { colors } = useTheme();
  const ui = useUI();
  const db = useSQLiteContext();
  const [active, setActive] = useState<Trip | null>(null);
  const [counts, setCounts] = useState({ trips: 0, kits: 0, items: 0 });

  useFocusEffect(
    useCallback(() => {
      let current = true;
      getHomeSummary(db)
        .then((summary) => {
          if (!current) return;
          setActive(summary.active);
          setCounts(summary.counts);
        })
        .catch(() => {
          if (current)
            Alert.alert(
              "Could not load home",
              "Please reopen this tab to try again.",
            );
        });
      return () => {
        current = false;
      };
    }, [db]),
  );

  const upcoming = !!active && isUpcomingTrip(active);
  const section = active ? getTripSection(active) : "pack";
  const stage = section === "memories" ? "journal" : section;
  const action =
    stage === "journal"
      ? "Open journal"
      : stage === "plan"
        ? "Continue planning"
        : "Continue packing";
  const tripDate = active?.scheduled_at
    ? new Date(active.scheduled_at).toLocaleString()
    : active?.start_date;

  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Ionicons name="bonfire-outline" size={26} color={colors.muted} />
        <Text
          style={{
            flex: 1,
            color: colors.text,
            fontSize: 23,
            fontWeight: "800",
          }}
        >
          CampMate
        </Text>
        <SettingsButton />
      </View>
      <View
        style={{
          height: 130,
          borderRadius: 18,
          overflow: "hidden",
          justifyContent: "flex-end",
          padding: 16,
        }}
      >
        <CampLandscape />
      </View>
      <Card style={{ gap: 12 }}>
        {active ? (
          <>
            <Text style={ui.muted}>
              {upcoming ? "NEXT TRIP" : "CURRENT TRIP"}
            </Text>
            <Text style={ui.title}>{active.name}</Text>
            <Text style={ui.muted}>
              {tripDate} ·{" "}
              {stage === "journal"
                ? "Packing complete"
                : stage === "plan"
                  ? "Planning"
                  : `${active.packed_count ?? 0}/${active.total_count ?? 0} packed`}
            </Text>
            <Button
              title={action}
              variant="primary"
              icon={
                stage === "journal"
                  ? "book-outline"
                  : stage === "plan"
                    ? "calendar-outline"
                    : "checkbox-outline"
              }
              onPress={() => router.push(`/trips/${active.id}`)}
            />
          </>
        ) : (
          <>
            <Text style={ui.cardTitle}>No upcoming trips</Text>
            <Button
              title="Start a trip"
              variant="primary"
              icon="add"
              onPress={() => router.push("/trips/new")}
            />
          </>
        )}
      </Card>
      <Text style={[ui.muted, { textAlign: "center", marginTop: 4 }]}>
        {counts.items} items · {counts.kits} kits · {counts.trips} trips
      </Text>
    </Screen>
  );
}
