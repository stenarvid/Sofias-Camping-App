import TripList from "./TripList";
import { useCallback, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Field, Screen, Title, useUI } from "@/src/components/ui";
import { PinColorPicker } from "@/src/components/PinColorPicker";
import { PinStickerPicker } from "@/src/components/PinStickerPicker";
import JournalMap from "@/src/components/JournalMap";
import { listTrips } from "@/src/db/repository";
import { createJournal } from "@/src/db/journals";
import type { Journal } from "@/src/types/models";
import { useTheme } from "@/src/components/ThemeProvider";
import { SettingsButton } from "@/src/components/SettingsButton";
// One screen powers both the searchable Trips tab and its separate map route.
// The map route adds pin creation and focuses saved pins from the list below it.
export default function JournalScreen({
  active = true,
  mapOnly = false,
}: {
  active?: boolean;
  mapOnly?: boolean;
}) {
  const { colors } = useTheme();
  const ui = useUI();
  const db = useSQLiteContext();
  const [journals, setJournals] = useState<Journal[]>([]);
  const [search, setSearch] = useState("");
  const [focusedTripId, setFocusedTripId] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [title, setTitle] = useState("");
  const [pinSticker, setPinSticker] = useState("");
  const [pinColor, setPinColor] = useState("");
  const [placeName, setPlaceName] = useState("");
  const [pinOpen, setPinOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const load = useCallback(async () => {
    try {
      // The map's older Journal shape calls the trip name "title".
      setJournals(
        (await listTrips(db)).map((trip) => ({
          ...trip,
          title: trip.name,
          updated_at: trip.updated_at ?? trip.created_at,
        })),
      );
      setLoaded(true);
      setError("");
    } catch {
      setError("Your trips could not be loaded. Please try again.");
    }
  }, [db]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const clearDraft = () => {
    setDraft(null);
    setTitle("");
    setPinSticker("");
    setPinColor("");
    setPlaceName("");
  };
  const selectMapTrip = (trip: Journal) => {
    // The list below the map locates a pin; tapping that pin opens the trip.
    // Trips without coordinates remain accessible directly from the list.
    if (trip.latitude != null && trip.longitude != null) {
      setFocusedTripId(trip.id);
      scroll.current?.scrollTo({ y: 0, animated: true });
    } else {
      router.push(`/trips/${trip.id}`);
    }
  };
  const create = async () => {
    if (!draft || savingRef.current) return;
    // State disables controls visually; the ref also catches taps in the same render.
    savingRef.current = true;
    setSaving(true);
    try {
      const id = await createJournal(db, {
        title,
        ...draft,
        pinSticker,
        pinColor,
        placeName,
      });
      clearDraft();
      router.push(`/trips/${id}`);
    } catch (error) {
      Alert.alert(
        "Could not create journal",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const query = search.trim().toLocaleLowerCase();
  const visibleTrips = query
    ? journals.filter((trip) =>
        `${trip.title} ${trip.place_name}`.toLocaleLowerCase().includes(query),
      )
    : journals;
  return (
    <Screen scrollRef={scroll}>
      {!mapOnly ? (
        <>
          <View style={ui.row}>
            <View style={{ flex: 1 }}>
              <Title>Trips</Title>
            </View>
            <SettingsButton />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button
                title="Start a trip"
                variant="primary"
                icon="add"
                onPress={() => router.push("/trips/new")}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="Show map"
                icon="map-outline"
                variant="secondary"
                onPress={() => router.push("/trips/map")}
              />
            </View>
          </View>
        </>
      ) : null}
      {error ? (
        <Card>
          <Text style={ui.muted}>{error}</Text>
          <Button title="Try again" onPress={load} />
        </Card>
      ) : null}
      {mapOnly ? (
        <>
          {loaded ? (
            <JournalMap
              active={active}
              journals={journals.filter(
                (trip) => trip.latitude != null && trip.longitude != null,
              )}
              focusTripId={focusedTripId}
              draft={draft}
              draftSticker={pinSticker}
              draftColor={pinColor}
              onPlace={(coordinate) => {
                if (!savingRef.current) {
                  if (!draft) setPinOpen(true);
                  setDraft(coordinate);
                }
              }}
              onOpen={(id) => router.push(`/trips/${id}`)}
            />
          ) : (
            <Card>
              <Text style={ui.muted}>Loading your places…</Text>
            </Card>
          )}
          <Text style={ui.muted}>
            Tap to add a pin; drag to move it. Tap a saved pin to open its trip.
          </Text>
          {draft ? (
            <Card
              style={{
                backgroundColor: colors.yellow,
                borderColor: colors.yellowBorder,
                gap: 12,
              }}
            >
              <Text style={ui.cardTitle}>New trip location</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: pinOpen }}
                onPress={() => setPinOpen((open) => !open)}
                style={[ui.row, { minHeight: 44 }]}
              >
                <Text style={[ui.cardTitle, { flex: 1 }]}>
                  Pin sticker &amp; color
                </Text>
                <Ionicons
                  name={pinOpen ? "chevron-up" : "chevron-down"}
                  size={22}
                  color={colors.muted}
                />
              </Pressable>
              {pinOpen ? (
                <View style={{ gap: 12 }}>
                  <PinStickerPicker
                    value={pinSticker}
                    onChange={setPinSticker}
                    disabled={saving}
                  />
                  <PinColorPicker
                    value={pinColor}
                    onChange={setPinColor}
                    disabled={saving}
                  />
                </View>
              ) : null}
              <Field
                label="Place name or description"
                placeholder="e.g. Lake campsite"
                value={placeName}
                onChangeText={setPlaceName}
                maxLength={160}
                editable={!saving}
              />
              <Field
                label="Trip name"
                placeholder="First Trip!"
                value={title}
                onChangeText={setTitle}
                maxLength={120}
              />
              <Button
                title={saving ? "Creating…" : "Create trip"}
                variant="primary"
                icon="book-outline"
                disabled={saving || !title.trim()}
                onPress={create}
              />
              <Button
                title="Cancel"
                variant="secondary"
                disabled={saving}
                onPress={clearDraft}
              />
            </Card>
          ) : null}
        </>
      ) : null}
      <Field
        label="Search trips"
        placeholder="Trip name or place"
        value={search}
        onChangeText={setSearch}
      />
      {loaded ? (
        query && !visibleTrips.length ? (
          <Text style={ui.muted}>No trips match your search.</Text>
        ) : (
          <>
            {mapOnly ? (
              <Text style={ui.cardTitle}>Trips below the map</Text>
            ) : null}
            <TripList
              trips={visibleTrips}
              onSelectTrip={mapOnly ? selectMapTrip : undefined}
            />
          </>
        )
      ) : !mapOnly ? (
        <Card>
          <Text style={ui.muted}>Loading trips…</Text>
        </Card>
      ) : null}
    </Screen>
  );
}
