import { playFeedback } from "@/src/lib/feedback";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Field, IconBadge, Screen, useUI } from "./ui";
import {
  getOwnedItem,
  listCategories,
  listOwnedItems,
  saveOwnedItem,
  deleteOwnedItem,
} from "@/src/db/repository";
import type { Category, OwnedItem } from "@/src/types/models";
import { descendants } from "@/src/lib/itemTree";
import { persistPhoto } from "@/src/lib/photos";
import { useTheme } from "@/src/components/ThemeProvider";
import { validatePackingDetails } from "@/src/lib/packing";

export function ItemEditor({ id }: { id?: string }) {
  const { colors } = useTheme();
  const ui = useUI();

  const db = useSQLiteContext();
  const [items, setItems] = useState<OwnedItem[]>([]);
  const [parentId, setParentId] = useState<string | null>(null);
  const [childIds, setChildIds] = useState<string[]>([]);
  const [newChildren, setNewChildren] = useState<string[]>([]);
  // Existing child IDs and newly typed child names are saved together, so the
  // parent and its sub-items appear as one consistent change.
  const [childName, setChildName] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const [fillPercent, setFillPercent] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    (async () => {
      const cats = await listCategories(db);
      setCategories(cats);
      if (!categoryId && cats[0]) setCategoryId(cats[0].id);
      const all = await listOwnedItems(db);
      setItems(all);
      setChildIds(
        all.filter((item) => item.parent_item_id === id).map((item) => item.id),
      );
      setParentId(all.find((item) => item.id === id)?.parent_item_id ?? null);
      if (id) {
        const item = await getOwnedItem(db, id);
        if (item) {
          setName(item.name);
          setDescription(item.description || "");
          setCategoryId(item.category_id);
          setImageUri(item.image_uri);
          setQuantity(String(item.quantity));
          setFillPercent(
            item.fill_percent === null ? "" : String(item.fill_percent),
          );
        }
      }
      setLoaded(true);
    })().catch((error) =>
      Alert.alert(
        "Could not load item",
        error instanceof Error
          ? error.message
          : "Please reopen this item to try again.",
      ),
    );
  }, [db, id]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      listCategories(db)
        .then((cats) => {
          if (!active) return;
          setCategories(cats);
          setCategoryId((current) =>
            cats.some((category) => category.id === current)
              ? current
              : (cats[0]?.id ?? ""),
          );
        })
        .catch(() => {
          if (active)
            Alert.alert(
              "Could not load categories",
              "Please reopen the item to try again.",
            );
        });
      return () => {
        active = false;
      };
    }, [db]),
  );

  const pickImage = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!r.canceled) setImageUri(persistPhoto(r.assets[0].uri, "gear"));
  };
  const save = async () => {
    if (savingRef.current || !loaded) return;
    if (!name.trim())
      return Alert.alert("Name required", "Give the item a name.");
    if (!categoryId)
      return Alert.alert("Category required", "Create or select a category.");
    const amount = Number(quantity);
    const fill = fillPercent.trim() === "" ? null : Number(fillPercent);
    try {
      validatePackingDetails(amount, fill);
    } catch (error) {
      return Alert.alert(
        "Check packing details",
        error instanceof Error
          ? error.message
          : "Check the quantity and fill level.",
      );
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await saveOwnedItem(db, {
        id,
        name,
        description,
        categoryId,
        imageUri,
        parentId,
        childIds,
        quantity: amount,
        fillPercent: fill,
        newChildren: [
          ...newChildren,
          ...(childName.trim() ? [childName.trim()] : []),
        ],
      });
      playFeedback("success");
      router.back();
    } catch (error) {
      Alert.alert(
        "Could not save item",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const remove = () =>
    Alert.alert(
      "Remove item?",
      "It will disappear from kits. Its sub-items will stay in Owned Items, and saved trips will stay unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            if (id) {
              await deleteOwnedItem(db, id);
              router.back();
            }
          },
        },
      ],
    );
  const attach = (item: OwnedItem) => {
    const add = () =>
      setChildIds((previous) =>
        previous.includes(item.id) ? previous : [...previous, item.id],
      );
    if (item.parent_item_id && item.parent_item_id !== id) {
      Alert.alert(
        "Move sub-item?",
        `${item.name} currently belongs to ${items.find((parent) => parent.id === item.parent_item_id)?.name || "another item"}. Move it here when you save?`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Move", onPress: add },
        ],
      );
    } else add();
  };
  // Hide ancestors that would create a cycle if attached beneath this item.
  const candidates = items.filter(
    (item) =>
      item.id !== id &&
      !childIds.includes(item.id) &&
      !descendants(items, item.id).some((child) => child.id === id) &&
      item.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Screen>
      <Pressable onPress={pickImage}>
        <Card style={{ alignItems: "center" }}>
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={{ width: "100%", height: 140, borderRadius: 10 }}
            />
          ) : (
            <>
              <Ionicons name="camera-outline" size={38} color={colors.muted} />
              <Text style={[ui.cardTitle, { marginTop: 8 }]}>Add photo</Text>
            </>
          )}
        </Card>
      </Pressable>
      <Field
        label="Item name"
        value={name}
        onChangeText={setName}
        placeholder="Titanium cookpot"
      />
      <Field
        label="Description (optional)"
        value={description}
        onChangeText={setDescription}
        placeholder="750 ml pot..."
        multiline
      />
      <Card style={{ gap: 12 }}>
        <Text style={ui.cardTitle}>Packing details</Text>
        <Field
          label="Quantity"
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          placeholder="1"
          maxLength={4}
        />
        <Text style={ui.muted}>One checkmark packs the full quantity.</Text>
        <Field
          label="Fill to (%) — optional"
          value={fillPercent}
          onChangeText={setFillPercent}
          keyboardType="number-pad"
          placeholder="e.g. 100 for a full water bottle"
          maxLength={3}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {[null, 0, 25, 50, 75, 100].map((value) => {
            const selected =
              fillPercent === (value === null ? "" : String(value));
            return (
              <Pressable
                key={value ?? "none"}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={
                  value === null ? "No fill target" : `Fill to ${value}%`
                }
                onPress={() =>
                  setFillPercent(value === null ? "" : String(value))
                }
                style={{
                  minHeight: 44,
                  paddingHorizontal: 12,
                  justifyContent: "center",
                  borderRadius: 14,
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: selected ? colors.text : colors.border,
                }}
              >
                <Text
                  style={{
                    color: colors.text,
                    fontWeight: "700",
                  }}
                >
                  {value === null ? "None" : `${value}%`}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={ui.muted}>Optional target for containers.</Text>
      </Card>
      {parentId ? (
        <Card>
          <Text style={ui.muted}>
            Sub-item of {items.find((item) => item.id === parentId)?.name}
          </Text>
          <Button
            title="Detach from parent"
            variant="secondary"
            icon="unlink-outline"
            onPress={() => setParentId(null)}
          />
        </Card>
      ) : null}
      <Card style={{ gap: 12 }}>
        <Text style={ui.cardTitle}>Sub-items</Text>
        <Text style={ui.muted}>Parts have separate packing checkboxes.</Text>
        {childIds.map((childId) => (
          <View key={childId} style={ui.row}>
            <Text style={[ui.label, { flex: 1 }]}>
              {items.find((item) => item.id === childId)?.name}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Detach ${items.find((item) => item.id === childId)?.name}`}
              onPress={() =>
                setChildIds((previous) =>
                  previous.filter((value) => value !== childId),
                )
              }
              style={{ padding: 12 }}
            >
              <Ionicons
                name="close-circle-outline"
                size={24}
                color={colors.muted}
              />
            </Pressable>
          </View>
        ))}
        {newChildren.map((child, index) => (
          <View key={index} style={ui.row}>
            <Text style={[ui.label, { flex: 1 }]}>{child} (new)</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${child}`}
              onPress={() =>
                setNewChildren((previous) =>
                  previous.filter((_, i) => i !== index),
                )
              }
              style={{ padding: 12 }}
            >
              <Ionicons
                name="close-circle-outline"
                size={24}
                color={colors.muted}
              />
            </Pressable>
          </View>
        ))}
        <Button
          title={pickerOpen ? "Close sub-item picker" : "Add Sub-Item"}
          variant="secondary"
          icon="add"
          onPress={() => setPickerOpen(!pickerOpen)}
        />
        {pickerOpen ? (
          <View style={{ gap: 12 }}>
            <Field
              label="Create a new sub-item"
              value={childName}
              onChangeText={setChildName}
              placeholder="e.g. Trangia burner"
            />
            <Button
              title="Add new part"
              variant="secondary"
              disabled={!childName.trim()}
              onPress={() => {
                setNewChildren((previous) => [...previous, childName.trim()]);
                setChildName("");
              }}
            />
            <Field
              label="Or choose an owned item"
              value={search}
              onChangeText={setSearch}
              placeholder="Search your gear"
            />
            {candidates.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => attach(item)}
                style={[ui.row, { paddingVertical: 12 }]}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={24}
                  color={colors.text}
                />
                <View style={{ flex: 1 }}>
                  <Text style={ui.label}>{item.name}</Text>
                  <Text style={ui.muted}>
                    {item.parent_item_id
                      ? `Part of ${items.find((parent) => parent.id === item.parent_item_id)?.name}`
                      : item.category_name}
                  </Text>
                </View>
              </Pressable>
            ))}
            {!candidates.length ? (
              <Text style={ui.muted}>No matching items.</Text>
            ) : null}
          </View>
        ) : null}
        <Text style={ui.muted}>Detached parts stay in your gear.</Text>
      </Card>
      <View style={{ gap: 8 }}>
        <Text style={ui.label}>Category</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: categoryOpen }}
          onPress={() => setCategoryOpen(!categoryOpen)}
        >
          <Card>
            <View style={ui.row}>
              <IconBadge
                icon={
                  categories.find((c) => c.id === categoryId)?.icon ||
                  "cube-outline"
                }
              />
              <Text style={[ui.label, { flex: 1 }]}>
                {categories.find((c) => c.id === categoryId)?.name ||
                  "Choose category"}
              </Text>
              <Ionicons
                name={categoryOpen ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.muted}
              />
            </View>
          </Card>
        </Pressable>
        {categoryOpen
          ? categories.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => {
                  setCategoryId(c.id);
                  setCategoryOpen(false);
                }}
              >
                <Card
                  style={{
                    borderColor:
                      categoryId === c.id ? colors.text : colors.border,
                  }}
                >
                  <View style={ui.row}>
                    <IconBadge icon={c.icon} />
                    <Text style={[ui.cardTitle, { flex: 1 }]}>{c.name}</Text>
                    {categoryId === c.id ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={colors.text}
                      />
                    ) : null}
                  </View>
                </Card>
              </Pressable>
            ))
          : null}
        <Button
          title="Manage categories"
          variant="secondary"
          icon="pricetags-outline"
          onPress={() => router.push("/categories")}
        />
      </View>
      <Button
        title={saving ? "Saving…" : id ? "Save changes" : "Add owned item"}
        variant="primary"
        disabled={saving || !loaded}
        icon="save-outline"
        onPress={save}
      />
      {id ? (
        <Button
          title="Remove item"
          variant="danger"
          icon="trash-outline"
          onPress={remove}
        />
      ) : null}
    </Screen>
  );
}
