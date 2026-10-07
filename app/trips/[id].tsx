import QuickPack from "@/src/components/QuickPack";
import TripSchedule from "@/src/components/TripSchedule";
import { reopenPacking } from "@/src/db/planning";
import {
  getTripSection,
  isPackingFinished,
  type TripSection,
} from "@/src/lib/tripStage";
import { playFeedback } from "@/src/lib/feedback";
import { cancelTripReminders } from "@/src/lib/reminders";
import { useCallback, useMemo, useRef, useState } from "react";
import { Alert, Image, Pressable, Share, Text, View } from "react-native";
import { useLocalSearchParams, router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Button,
  Card,
  Field,
  IconBadge,
  Screen,
  useUI,
} from "@/src/components/ui";
import {
  addTripPhoto,
  completeTrip,
  deleteTrip,
  deleteTripPhoto,
  getTrip,
  listTripItems,
  listTripPhotos,
  resetTripChecklist,
  saveJournal,
  setTripItemPacked,
} from "@/src/db/repository";
import type { Trip, TripItem, TripPhoto } from "@/src/types/models";
import { persistPhoto } from "@/src/lib/photos";
import { useTheme } from "@/src/components/ThemeProvider";
import { descendants, roots } from "@/src/lib/itemTree";
import TripMemories from "@/src/components/TripMemories";
import TripKitPicker from "@/src/components/TripKitPicker";
import { ItemTree } from "@/src/components/ItemTree";
import PackedKit from "@/src/components/PackedKit";
type Filter = "all" | "unpacked" | "essential";
export default function TripScreen() {
  const { colors } = useTheme();
  const ui = useUI();
  const { id, section: sectionParam } = useLocalSearchParams<{
    id: string;
    section?: string;
  }>();
  const db = useSQLiteContext();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [items, setItems] = useState<TripItem[]>([]);
  const [photos, setPhotos] = useState<TripPhoto[]>([]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<Filter>("all");
  const [journal, setJournal] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [section, setSection] = useState<TripSection | null>(
    sectionParam === "plan" || sectionParam === "editDate" ? "plan" : null,
  );
  const [notesOpen, setNotesOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [dateEditorOpen, setDateEditorOpen] = useState(
    sectionParam === "editDate",
  );
  // Refreshing photos or packing must not overwrite unsaved notes for this trip.
  const journalLoadedFor = useRef<string | null>(null);
  // A ref blocks a second tap immediately, before React renders the disabled state.
  const packingBusy = useRef(false);
  const [packingSaving, setPackingSaving] = useState(false);
  const load = useCallback(async () => {
    if (!id) return;
    const [loadedTrip, loadedItems, loadedPhotos] = await Promise.all([
      getTrip(db, id),
      listTripItems(db, id),
      listTripPhotos(db, id),
    ]);
    setTrip(loadedTrip);
    setItems(loadedItems);
    setPhotos(loadedPhotos);
    if (journalLoadedFor.current !== id) {
      setJournal(loadedTrip?.journal_text || "");
      setRating(loadedTrip?.rating ?? null);
      journalLoadedFor.current = id;
    }
  }, [db, id]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const matches = (i: TripItem) =>
    filter === "all" ||
    (filter === "unpacked" && !i.is_packed) ||
    (filter === "essential" && !!i.is_essential);
  const filtered = roots(items).filter(
    (item) => matches(item) || descendants(items, item.id).some(matches),
  );
  const grouped = useMemo(
    () =>
      Object.entries(
        filtered.reduce<Record<string, TripItem[]>>((a, i) => {
          (a[i.category_name] ||= []).push(i);
          return a;
        }, {}),
      ),
    [filtered],
  );
  const packed = items.filter((i) => i.is_packed).length;
  const essentialMissing = items.filter(
    (i) => i.is_essential && !i.is_packed,
  ).length;
  // Share one lock for individual checks and reset so their writes cannot overlap.
  const updatePacking = async (
    write: () => Promise<void>,
    errorTitle: string,
  ) => {
    if (packingBusy.current) return;
    packingBusy.current = true;
    setPackingSaving(true);
    try {
      await write();
      // Any checklist change invalidates the earlier packing confirmation.
      setTrip((previous) =>
        previous ? { ...previous, ready_at: null } : previous,
      );
    } catch {
      Alert.alert(errorTitle, "Please try again.");
    } finally {
      packingBusy.current = false;
      setPackingSaving(false);
    }
  };
  const toggle = (item: TripItem) =>
    updatePacking(async () => {
      const packed = !item.is_packed;
      await setTripItemPacked(db, item.id, packed);
      playFeedback(packed ? "success" : "tap");
      setItems((previous) =>
        previous.map((row) =>
          row.id === item.id ? { ...row, is_packed: packed ? 1 : 0 } : row,
        ),
      );
    }, "Could not update checklist");

  const reset = () =>
    Alert.alert(
      "Reset packing list?",
      "Everything on this trip becomes unchecked.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          onPress: () =>
            updatePacking(async () => {
              await resetTripChecklist(db, id);
              setItems((previous) =>
                previous.map((item) => ({ ...item, is_packed: 0 })),
              );
            }, "Could not reset checklist"),
        },
      ],
    );
  const addPhoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!r.canceled) {
      const uri = persistPhoto(r.assets[0].uri, "journal");
      await addTripPhoto(db, id, uri);
      load();
    }
  };
  const save = async () => {
    await saveJournal(db, id, journal, rating);
    Alert.alert("Saved", "Journal updated.");
  };
  const finish = () =>
    Alert.alert(
      "End this trip?",
      essentialMissing
        ? `You still have ${essentialMissing} essential item${essentialMissing === 1 ? "" : "s"} unchecked.`
        : "Your journal and checklist will stay in your trip history.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "End trip",
          onPress: async () => {
            await saveJournal(db, id, journal, rating);
            await cancelTripReminders(db, id);
            await completeTrip(db, id);
            load();
          },
        },
      ],
    );
  const shareJournal = async () => {
    if (!trip) return;
    const stars = rating
      ? `\nRating: ${"★".repeat(rating)}${"☆".repeat(5 - rating)}`
      : "";
    await Share.share({
      message: `🏕️ ${trip.name}\n${trip.start_date}${trip.end_date ? ` – ${trip.end_date}` : ""}\nKit: ${trip.kit_name || "—"}${stars}\n\n${journal || "No journal notes yet."}`,
    });
  };
  const remove = () =>
    Alert.alert(
      "Delete trip?",
      "This removes the trip journal and checklist.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await cancelTripReminders(db, id);
            await deleteTrip(db, id);
            router.back();
          },
        },
      ],
    );
  if (!trip)
    return (
      <Screen>
        <Text style={ui.muted}>Loading trip…</Text>
      </Screen>
    );
  const packingFinished = isPackingFinished(trip);
  const activeSection = getTripSection(trip, section);
  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 27, fontWeight: "800", color: colors.text }}>
          {trip.name}
        </Text>
        <Text style={ui.muted}>
          {trip.scheduled_at
            ? new Date(trip.scheduled_at).toLocaleString()
            : trip.start_date}
          {trip.kit_name ? ` · ${trip.kit_name}` : ""} ·{" "}
          {trip.status === "completed"
            ? "Ended"
            : trip.ready_at
              ? "Packing complete"
              : `${packed}/${items.length} packed`}
        </Text>
      </View>
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          backgroundColor: colors.bg,
          borderRadius: 16,
          padding: 4,
          gap: 4,
        }}
      >
        {(packingFinished
          ? (["memories", "kit"] as const)
          : (["plan", "pack"] as const)
        ).map((value) => (
          <Pressable
            key={value}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSection === value }}
            onPress={() => {
              playFeedback();
              setSection(value);
            }}
            style={{
              flex: 1,
              minHeight: 48,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 12,
              backgroundColor:
                activeSection === value ? colors.card : "transparent",
            }}
          >
            <Text
              style={{
                color: activeSection === value ? colors.text : colors.muted,
                fontWeight: "700",
              }}
            >
              {value === "plan"
                ? "Plan"
                : value === "pack"
                  ? "Pack"
                  : value === "kit"
                    ? "Packed Kit"
                    : "Journal"}
            </Text>
          </Pressable>
        ))}
      </View>
      {!packingFinished ? (
        <View
          style={{
            display: activeSection === "plan" ? "flex" : "none",
            gap: 12,
          }}
        >
          <TripSchedule trip={trip} onSaved={load} />
        </View>
      ) : null}
      {packingFinished &&
      trip.status === "active" &&
      activeSection === "memories" &&
      dateEditorOpen ? (
        <View style={{ gap: 8 }}>
          <TripSchedule trip={trip} onSaved={load} />
          <Button
            title="Done editing date"
            variant="secondary"
            onPress={() => setDateEditorOpen(false)}
          />
        </View>
      ) : null}
      {/* Keep the editor mounted so switching sections preserves its unfinished post. */}
      <View
        style={{
          display:
            activeSection === "plan" || activeSection === "memories"
              ? "flex"
              : "none",
        }}
      >
        <TripMemories
          section={activeSection === "plan" ? "plan" : "memories"}
        />
      </View>
      {packingFinished && activeSection === "kit" ? (
        <PackedKit
          items={items}
          kitName={trip.kit_name}
          onRedo={
            trip.status === "active"
              ? () =>
                  Alert.alert(
                    "Redo packing?",
                    "Your checked items will stay checked, and you can review the checklist again.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Redo",
                        onPress: async () => {
                          try {
                            await reopenPacking(db, id);
                            await load();
                            setSection("pack");
                          } catch {
                            Alert.alert(
                              "Could not reopen packing",
                              "Please try again.",
                            );
                          }
                        },
                      },
                    ],
                  )
              : undefined
          }
        />
      ) : null}
      <View
        style={{ display: activeSection === "pack" ? "flex" : "none", gap: 12 }}
      >
        <QuickPack
          tripId={id}
          items={items}
          toggle={toggle}
          onSaved={load}
          onFinished={() => setSection("memories")}
          saving={packingSaving}
        />
        {!trip.kit_id && !items.length ? (
          <TripKitPicker trip={trip} onSaved={load} />
        ) : null}
        {items.length || trip.kit_id ? (
          <View style={{ gap: 12 }}>
            <Card>
              <View style={ui.row}>
                <View style={{ flex: 1 }}>
                  <Text style={ui.cardTitle}>
                    {packed}/{items.length} packed
                  </Text>
                  <Text
                    style={[
                      ui.muted,
                      {
                        color: essentialMissing ? colors.warning : colors.muted,
                      },
                    ]}
                  >
                    {essentialMissing
                      ? `⚠️ ${essentialMissing} essential missing`
                      : "All essentials packed ✓"}
                  </Text>
                </View>
                <Pressable disabled={packingSaving} onPress={reset}>
                  <Ionicons
                    name="refresh-outline"
                    size={24}
                    color={colors.primary}
                  />
                </Pressable>
              </View>
            </Card>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["all", "unpacked", "essential"] as Filter[]).map((f) => (
                <Pressable
                  key={f}
                  onPress={() => setFilter(f)}
                  style={{
                    paddingHorizontal: 13,
                    paddingVertical: 9,
                    borderRadius: 20,
                    backgroundColor: filter === f ? colors.bg : colors.card,
                    borderWidth: 1,
                    borderColor: filter === f ? colors.text : colors.border,
                  }}
                >
                  <Text
                    style={{
                      fontWeight: "700",
                      color: colors.text,
                      textTransform: "capitalize",
                    }}
                  >
                    {f}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ gap: 8 }}>
              <View style={ui.row}>
                <Text style={[ui.cardTitle, { flex: 1 }]}>Checklist</Text>
                <Text style={ui.muted}>
                  {items.length ? Math.round((packed / items.length) * 100) : 0}
                  % ready
                </Text>
              </View>
              <View
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: items.length, now: packed }}
                style={{
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: colors.bg,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: "100%",
                    width: `${items.length ? (packed / items.length) * 100 : 0}%`,
                    backgroundColor: colors.muted,
                    borderRadius: 4,
                  }}
                />
              </View>
            </View>
            {grouped.map(([category, rows]) => {
              const key = rows[0].category_id || category;
              const isOpen = open[key] ?? true;
              const allRows = rows.flatMap((item) => [
                item,
                ...descendants(items, item.id),
              ]);
              const done = allRows.filter((i) => i.is_packed).length;
              const warn = allRows.some((i) => i.is_essential && !i.is_packed);
              return (
                <Card key={key} style={{ padding: 0, overflow: "hidden" }}>
                  <Pressable
                    onPress={() => setOpen((o) => ({ ...o, [key]: !isOpen }))}
                    style={{ padding: 14 }}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                  >
                    <View style={ui.row}>
                      <IconBadge icon={rows[0].category_icon} warning={warn} />
                      <View style={{ flex: 1 }}>
                        <Text style={ui.cardTitle}>{category}</Text>
                        <Text style={ui.muted}>
                          {done}/{allRows.length} packed
                        </Text>
                      </View>
                      {warn ? (
                        <Ionicons
                          name="warning"
                          size={22}
                          color={colors.warning}
                        />
                      ) : done === allRows.length ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={22}
                          color={colors.success}
                        />
                      ) : null}
                      <Ionicons
                        name={isOpen ? "chevron-up" : "chevron-down"}
                        size={20}
                        color={colors.muted}
                      />
                    </View>
                  </Pressable>
                  {isOpen ? (
                    <ItemTree
                      key={filter}
                      items={items}
                      roots={rows}
                      matches={filter === "all" ? undefined : matches}
                      summary={(children) =>
                        children.filter((item) => item.is_packed).length +
                        "/" +
                        children.length +
                        " sub-items packed"
                      }
                      renderItem={(item) => (
                        <Pressable
                          accessibilityRole="checkbox"
                          accessibilityLabel={item.name}
                          accessibilityState={{
                            checked: !!item.is_packed,
                            disabled: packingSaving,
                          }}
                          disabled={packingSaving}
                          onPress={() => toggle(item)}
                          style={{ minHeight: 44, justifyContent: "center" }}
                        >
                          <View style={ui.row}>
                            <Ionicons
                              name={
                                item.is_packed ? "checkbox" : "square-outline"
                              }
                              size={26}
                              color={
                                item.is_packed ? colors.text : colors.muted
                              }
                            />
                            <Text
                              style={[
                                ui.cardTitle,
                                {
                                  flex: 1,
                                  textDecorationLine: item.is_packed
                                    ? "line-through"
                                    : "none",
                                  opacity: item.is_packed ? 0.65 : 1,
                                },
                              ]}
                            >
                              {item.name}
                            </Text>
                            {item.is_essential && !item.is_packed ? (
                              <Ionicons
                                name="warning"
                                size={21}
                                color={colors.warning}
                              />
                            ) : null}
                          </View>
                        </Pressable>
                      )}
                    />
                  ) : null}
                </Card>
              );
            })}
          </View>
        ) : null}
      </View>
      <View
        style={{
          display: activeSection === "memories" ? "flex" : "none",
          gap: 12,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: notesOpen }}
          onPress={() => setNotesOpen(!notesOpen)}
          style={[ui.row, { paddingVertical: 14 }]}
        >
          <Text style={[ui.cardTitle, { flex: 1 }]}>Trip notes & rating</Text>
          <Ionicons
            name={notesOpen ? "chevron-up" : "chevron-down"}
            size={20}
            color={colors.muted}
          />
        </Pressable>
        <View style={{ display: notesOpen ? "flex" : "none", gap: 12 }}>
          <Field
            label="Notes"
            value={journal}
            onChangeText={setJournal}
            multiline
            placeholder="Best moment, what went wrong, what you forgot..."
          />
          <Text style={ui.label}>Rating</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setRating(n)}>
                <Ionicons
                  name={(rating ?? 0) >= n ? "star" : "star-outline"}
                  size={32}
                  color={colors.warning}
                />
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
            {photos.map((p) => (
              <View key={p.id} style={{ position: "relative" }}>
                <Image
                  source={{ uri: p.uri }}
                  style={{ width: 100, height: 100, borderRadius: 14 }}
                />
                <Pressable
                  onPress={() =>
                    Alert.alert("Remove photo?", "", [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Remove",
                        style: "destructive",
                        onPress: async () => {
                          await deleteTripPhoto(db, p.id);
                          load();
                        },
                      },
                    ])
                  }
                  style={{
                    position: "absolute",
                    right: 5,
                    top: 5,
                    backgroundColor: "rgba(0,0,0,.55)",
                    borderRadius: 20,
                    padding: 4,
                  }}
                >
                  <Ionicons name="close" size={18} color="white" />
                </Pressable>
              </View>
            ))}
          </View>
          <Button
            title="Add journal photo"
            variant="secondary"
            icon="images-outline"
            onPress={addPhoto}
          />
          <Button
            title="Save journal"
            variant="secondary"
            icon="save-outline"
            onPress={save}
          />
          <Button
            title="Share journal"
            variant="secondary"
            icon="share-social-outline"
            onPress={shareJournal}
          />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: optionsOpen }}
        onPress={() => setOptionsOpen(!optionsOpen)}
        style={[ui.row, { paddingVertical: 14 }]}
      >
        <Text style={[ui.muted, { flex: 1 }]}>Trip options</Text>
        <Ionicons
          name={optionsOpen ? "chevron-up" : "chevron-down"}
          size={20}
          color={colors.muted}
        />
      </Pressable>
      <View style={{ display: optionsOpen ? "flex" : "none", gap: 12 }}>
        {packingFinished && trip.status === "active" ? (
          <Button
            title="Edit trip date & reminders"
            variant="secondary"
            onPress={() => {
              setSection("memories");
              setDateEditorOpen(true);
              setOptionsOpen(false);
            }}
          />
        ) : null}
        {trip.status === "active" && trip.ready_at ? (
          <Button
            title="End trip"
            variant="secondary"
            icon="checkmark-circle-outline"
            onPress={finish}
          />
        ) : trip.status === "completed" ? (
          <Card>
            <Text style={ui.cardTitle}>Trip ended ✓</Text>
          </Card>
        ) : null}
        <Button
          title="Delete trip"
          variant="danger"
          icon="trash-outline"
          onPress={remove}
        />
      </View>
    </Screen>
  );
}
