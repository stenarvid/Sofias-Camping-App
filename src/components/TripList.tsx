// The same grouped list appears on Trips and below the map; an optional
// callback changes a row tap into pin focus.
import { Image, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type { Journal } from "@/src/types/models";
import { isUpcomingTrip } from "@/src/lib/tripStage";
import { playFeedback } from "@/src/lib/feedback";
import { Card, useUI } from "./ui";
import { useTheme } from "./ThemeProvider";
export default function TripList({
  trips,
  onSelectTrip,
}: {
  trips: Journal[];
  onSelectTrip?: (trip: Journal) => void;
}) {
  const ui = useUI();
  const { colors } = useTheme();
  const now = new Date();
  const future = (trip: Journal) => isUpcomingTrip(trip, now);
  const upcoming = trips
    .filter(future)
    .sort((a, b) =>
      (a.scheduled_at || a.start_date || "").localeCompare(
        b.scheduled_at || b.start_date || "",
      ),
    );
  return (
    <View style={{ gap: 14 }}>
      {(
        [
          ["Upcoming trips", upcoming],
          ["Your trips & memories", trips.filter((trip) => !future(trip))],
        ] as const
      ).map(([title, entries]) => (
        <View key={title} style={{ gap: 10 }}>
          <Text style={ui.cardTitle}>
            {title} ({entries.length})
          </Text>
          {!entries.length ? (
            <Text style={ui.muted}>
              {title === "Upcoming trips"
                ? "Schedule a trip using Start a trip, or edit its departure date."
                : "No trips yet."}
            </Text>
          ) : (
            entries.map((trip) => (
              <Pressable
                key={trip.id}
                accessibilityRole="button"
                accessibilityLabel={
                  onSelectTrip &&
                  trip.latitude != null &&
                  trip.longitude != null
                    ? `Show ${trip.title} pin`
                    : `Open ${trip.title}`
                }
                onPress={() => {
                  playFeedback();
                  if (onSelectTrip) onSelectTrip(trip);
                  else router.push(`/trips/${trip.id}`);
                }}
              >
                <Card>
                  <View style={ui.row}>
                    {trip.cover_uri ? (
                      <Image
                        source={{ uri: trip.cover_uri }}
                        style={{ width: 60, height: 60, borderRadius: 12 }}
                      />
                    ) : (
                      <Text style={{ fontSize: 30 }}>
                        {trip.pin_sticker || "🏕️"}
                      </Text>
                    )}
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={ui.cardTitle}>{trip.title}</Text>
                      {trip.place_name ? (
                        <Text style={ui.muted}>{trip.place_name}</Text>
                      ) : null}
                      <Text style={ui.muted}>
                        {trip.scheduled_at
                          ? `Scheduled: ${new Date(trip.scheduled_at).toLocaleString()}`
                          : `Started: ${trip.start_date}`}
                      </Text>
                      <Text style={{ color: colors.muted }}>
                        {trip.packed_count ?? 0}/{trip.total_count ?? 0} packed
                        · {trip.post_count ?? 0} posts
                      </Text>
                      {trip.status !== "completed" ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Change date for ${trip.title}`}
                          onPress={(event) => {
                            event.stopPropagation();
                            playFeedback();
                            router.push({
                              pathname: "/trips/[id]",
                              params: { id: trip.id, section: "editDate" },
                            });
                          }}
                          style={{
                            alignSelf: "flex-start",
                            paddingVertical: 8,
                          }}
                        >
                          <Text
                            style={{ color: colors.text, fontWeight: "700" }}
                          >
                            Change date
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                </Card>
              </Pressable>
            ))
          )}
        </View>
      ))}
    </View>
  );
}
