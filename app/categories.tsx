// The category editor shares one form for creating and renaming categories.
// Deletion is checked in the repository because categories with items cannot
// be removed.
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Button,
  Card,
  Field,
  IconBadge,
  Screen,
  useUI,
} from "@/src/components/ui";
import { CATEGORY_ICONS } from "@/src/lib/icons";
import { useTheme } from "@/src/components/ThemeProvider";
import {
  deleteCategory,
  listCategories,
  saveCategory,
} from "@/src/db/repository";
import type { Category } from "@/src/types/models";

export default function CategoriesScreen() {
  const { colors } = useTheme();
  const ui = useUI();

  const db = useSQLiteContext();
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<string>(CATEGORY_ICONS[0]);
  const [editingId, setEditingId] = useState<string | undefined>();
  const reload = () => listCategories(db).then(setCategories);
  useEffect(() => {
    reload();
  }, [db]);
  const reset = () => {
    setName("");
    setIcon(CATEGORY_ICONS[0]);
    setEditingId(undefined);
  };
  const submit = async () => {
    if (!name.trim()) return Alert.alert("Name required");
    await saveCategory(db, { id: editingId, name, icon });
    reset();
    reload();
  };
  const remove = (id: string) =>
    Alert.alert("Delete category?", "You can only delete an empty category.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteCategory(db, id);
            reload();
          } catch (e) {
            Alert.alert(
              "Category in use",
              e instanceof Error ? e.message : "Move its items first.",
            );
          }
        },
      },
    ]);
  return (
    <Screen>
      <Card>
        <View style={{ gap: 12 }}>
          <Field
            label={editingId ? "Rename category" : "New category"}
            value={name}
            onChangeText={setName}
            placeholder="Cooking"
          />
          <Text style={ui.label}>Choose icon</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
            {CATEGORY_ICONS.map((i) => (
              <Pressable
                key={i}
                onPress={() => setIcon(i)}
                style={{
                  padding: 8,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: icon === i ? colors.primary : "transparent",
                }}
              >
                <IconBadge icon={i} />
              </Pressable>
            ))}
          </View>
          <Button
            title={editingId ? "Save category" : "Add category"}
            variant="primary"
            icon="add"
            onPress={submit}
          />
          {editingId ? (
            <Button title="Cancel edit" variant="secondary" onPress={reset} />
          ) : null}
        </View>
      </Card>
      <Text style={ui.cardTitle}>Your categories</Text>
      {categories.map((c) => (
        <Card key={c.id}>
          <View style={ui.row}>
            <IconBadge icon={c.icon} />
            <Text style={[ui.cardTitle, { flex: 1 }]}>{c.name}</Text>
            <Pressable
              onPress={() => {
                setEditingId(c.id);
                setName(c.name);
                setIcon(c.icon);
              }}
            >
              <Ionicons name="pencil-outline" size={22} color={colors.muted} />
            </Pressable>
            <Pressable onPress={() => remove(c.id)}>
              <Ionicons name="trash-outline" size={22} color={colors.danger} />
            </Pressable>
          </View>
        </Card>
      ))}
    </Screen>
  );
}
