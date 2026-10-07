import { useCallback, useMemo, useRef, useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Empty, Field, IconBadge, Screen, useUI } from "./ui";
import {
  deleteKit,
  duplicateKit,
  getKit,
  getKitSelections,
  listOwnedItems,
  saveKit,
} from "@/src/db/repository";
import type { KitItemRow, OwnedItem } from "@/src/types/models";
import { persistPhoto } from "@/src/lib/photos";
import { useTheme } from "@/src/components/ThemeProvider";
import { descendants, roots } from "@/src/lib/itemTree";
import { ItemTree } from "./ItemTree";

type Selection = Record<string, { selected: boolean; essential: boolean }>;

// A kit selects reusable inventory items; a trip later copies those items into
// its own checklist so old trips are unaffected when this kit changes.
export function KitEditor({ id }: { id?: string }) {
  const { colors } = useTheme();
  const ui = useUI();

  const db = useSQLiteContext();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [items, setItems] = useState<(OwnedItem | KitItemRow)[]>([]);
  const [selection, setSelection] = useState<Selection>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  // Focus refreshes inventory after an item is edited, but must not reset the
  // kit name or checked items that the user has not saved yet.
  const initialized = useRef<string | null>(null);
  const savingRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const key = id ?? "new";
      const initial = initialized.current !== key;
      setLoading(true);
      setLoadError("");
      (async () => {
        const rows =
          initial && id
            ? await getKitSelections(db, id)
            : await listOwnedItems(db);
        const kit = initial && id ? await getKit(db, id) : null;
        if (!active) return;
        if (initial && id && !kit)
          throw new Error("This kit no longer exists.");
        if (initial) {
          if (kit) {
            setName(kit.name);
            setDescription(kit.description || "");
            setImageUri(kit.image_uri);
          }
          const next: Selection = {};
          rows.forEach((row) => {
            const saved = row as KitItemRow;
            next[row.id] = {
              selected: !!saved.selected,
              essential: !!saved.is_essential,
            };
          });
          setSelection(next);
          initialized.current = key;
        } else {
          setSelection((previous) =>
            Object.fromEntries(
              rows.map((row) => [
                row.id,
                previous[row.id] ?? { selected: false, essential: false },
              ]),
            ),
          );
        }
        setItems(rows);
        setLoading(false);
      })().catch((error) => {
        if (active) {
          setLoading(false);
          setLoadError(
            error instanceof Error ? error.message : "Please try again.",
          );
        }
      });
      return () => {
        active = false;
      };
    }, [db, id, retry]),
  );
  const grouped = useMemo(
    () =>
      Object.entries(
        roots(items).reduce<Record<string, (OwnedItem | KitItemRow)[]>>(
          (a, i) => {
            (a[i.category_name || "Other"] ||= []).push(i);
            return a;
          },
          {},
        ),
      ),
    [items],
  );
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!r.canceled) setImageUri(persistPhoto(r.assets[0].uri, "kit"));
  };
  const save = async () => {
    if (loading || savingRef.current) return;
    if (!name.trim()) return Alert.alert("Name required");
    savingRef.current = true;
    setSaving(true);
    try {
      // Inventory can change while this editor is open; save only IDs still present.
      const available = new Set(items.map((item) => item.id));
      const selections = Object.entries(selection)
        .filter(([key, value]) => available.has(key) && value.selected)
        .map(([ownedItemId, value]) => ({
          ownedItemId,
          isEssential: value.essential,
        }));
      await saveKit(db, { id, name, description, imageUri, selections });
      router.back();
    } catch (error) {
      Alert.alert(
        "Could not save kit",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const remove = () =>
    Alert.alert("Delete kit?", "Existing trips will keep their old snapshot.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          if (id) {
            await deleteKit(db, id);
            router.back();
          }
        },
      },
    ]);
  const duplicate = async () => {
    if (id) {
      await duplicateKit(db, id);
      router.back();
    }
  };
  if (loadError)
    return (
      <Screen>
        <Text style={ui.muted}>{loadError}</Text>
        <Button
          title="Try again"
          onPress={() => setRetry((value) => value + 1)}
        />
      </Screen>
    );
  if (loading)
    return (
      <Screen>
        <Text style={ui.muted}>Loading kit…</Text>
      </Screen>
    );
  return (
    <Screen>
      <Pressable onPress={pick}>
        <Card style={{ alignItems: "center" }}>
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={{ width: "100%", height: 150, borderRadius: 10 }}
            />
          ) : (
            <>
              <Ionicons name="image-outline" size={38} color={colors.muted} />
              <Text style={[ui.cardTitle, { marginTop: 8 }]}>Add photo</Text>
            </>
          )}
        </Card>
      </Pressable>
      <Field
        label="Kit name"
        value={name}
        onChangeText={setName}
        placeholder="Winter camping"
      />
      <Field
        label="Description (optional)"
        value={description}
        onChangeText={setDescription}
        multiline
        placeholder="Cold weather setup..."
      />
      <View style={ui.row}>
        <Text style={[ui.cardTitle, { flex: 1 }]}>Choose owned gear</Text>
        <Pressable onPress={() => router.push("/items/new")}>
          <Text style={{ color: colors.text, fontWeight: "800" }}>
            + Add item
          </Text>
        </Pressable>
      </View>
      <Text style={ui.muted}>Selecting an item also includes its parts.</Text>
      {items.length === 0 ? (
        <Empty
          icon="cube-outline"
          title="No owned items"
          body="Add gear to build a kit."
          action="Add owned item"
          onAction={() => router.push("/items/new")}
        />
      ) : (
        grouped.map(([cat, rows]) => {
          const catId = rows[0].category_id;
          const isOpen = open[catId] ?? true;
          return (
            <Card key={catId} style={{ padding: 0, overflow: "hidden" }}>
              <Pressable
                onPress={() => setOpen((o) => ({ ...o, [catId]: !isOpen }))}
                style={{ padding: 14 }}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
              >
                <View style={ui.row}>
                  <IconBadge icon={rows[0].category_icon || "cube-outline"} />
                  <Text style={[ui.cardTitle, { flex: 1 }]}>{cat}</Text>
                  <Ionicons
                    name={isOpen ? "chevron-up" : "chevron-down"}
                    size={20}
                    color={colors.muted}
                  />
                </View>
              </Pressable>
              {isOpen ? (
                <ItemTree
                  items={items}
                  roots={rows}
                  renderItem={(item) => {
                    const own = selection[item.id] || {
                      selected: false,
                      essential: false,
                    };
                    const inherited = items.some(
                      (parent) =>
                        selection[parent.id]?.selected &&
                        descendants(items, parent.id).some(
                          (child) => child.id === item.id,
                        ),
                    );
                    const selected = own.selected || inherited;
                    const inheritedEssential = items.some(
                      (parent) =>
                        selection[parent.id]?.selected &&
                        selection[parent.id]?.essential &&
                        descendants(items, parent.id).some(
                          (child) => child.id === item.id,
                        ),
                    );
                    const essential = own.essential || inheritedEssential;
                    return (
                      <View style={{ gap: 8 }}>
                        <Pressable
                          accessibilityRole="checkbox"
                          accessibilityState={{
                            checked: selected,
                            disabled: inherited,
                          }}
                          disabled={inherited}
                          onPress={() =>
                            setSelection((prev) => ({
                              ...prev,
                              [item.id]: {
                                selected: !own.selected,
                                essential: !own.selected
                                  ? own.essential
                                  : false,
                              },
                            }))
                          }
                          style={{ minHeight: 44, justifyContent: "center" }}
                        >
                          <View style={ui.row}>
                            <Ionicons
                              name={selected ? "checkbox" : "square-outline"}
                              size={25}
                              color={selected ? colors.text : colors.muted}
                            />
                            <Text style={[ui.cardTitle, { flex: 1 }]}>
                              {item.name}
                            </Text>
                          </View>
                        </Pressable>
                        {inherited ? (
                          <Text style={ui.muted}>
                            Included with its parent item
                          </Text>
                        ) : null}
                        {selected ? (
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityLabel={"Essential: " + item.name}
                            accessibilityState={{
                              checked: essential,
                              disabled: inheritedEssential,
                            }}
                            disabled={inheritedEssential}
                            onPress={() =>
                              setSelection((prev) => ({
                                ...prev,
                                [item.id]: {
                                  selected: true,
                                  essential: !own.essential,
                                },
                              }))
                            }
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 8,
                              marginLeft: 37,
                              minHeight: 44,
                            }}
                          >
                            <Ionicons
                              name={essential ? "warning" : "warning-outline"}
                              size={20}
                              color={essential ? colors.warning : colors.muted}
                            />
                            <Text
                              style={{
                                color: essential
                                  ? colors.warning
                                  : colors.muted,
                                fontWeight: "700",
                                flex: 1,
                              }}
                            >
                              {inheritedEssential
                                ? "Essential with parent"
                                : own.essential
                                  ? "Essential in this kit"
                                  : "Mark essential in this kit"}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  }}
                />
              ) : null}
            </Card>
          );
        })
      )}
      <Button
        variant="primary"
        disabled={loading || saving}
        title={saving ? "Saving…" : id ? "Save kit" : "Create kit"}
        icon="save-outline"
        onPress={save}
      />
      {id ? (
        <>
          <Button
            title="Duplicate kit"
            variant="secondary"
            icon="copy-outline"
            onPress={duplicate}
          />
          <Button
            title="Delete kit"
            variant="danger"
            icon="trash-outline"
            onPress={remove}
          />
        </>
      ) : null}
    </Screen>
  );
}
