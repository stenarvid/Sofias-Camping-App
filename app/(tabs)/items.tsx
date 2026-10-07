// Show only root inventory items by category; ItemTree renders their nested
// sub-items beneath them.
import { useCallback, useMemo, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Button,
  Card,
  Empty,
  IconBadge,
  Screen,
  Title,
  useUI,
} from "@/src/components/ui";
import { listOwnedItems } from "@/src/db/repository";
import type { OwnedItem } from "@/src/types/models";
import { useTheme } from "@/src/components/ThemeProvider";
import { roots } from "@/src/lib/itemTree";
import { ItemTree } from "@/src/components/ItemTree";

export default function ItemsScreen() {
  const { colors } = useTheme();
  const ui = useUI();

  const db = useSQLiteContext();
  const [items, setItems] = useState<OwnedItem[]>([]);
  useFocusEffect(
    useCallback(() => {
      listOwnedItems(db).then(setItems);
    }, [db]),
  );
  const grouped = useMemo(
    () =>
      Object.entries(
        roots(items).reduce<Record<string, OwnedItem[]>>((acc, item) => {
          (acc[item.category_name || "Other"] ||= []).push(item);
          return acc;
        }, {}),
      ),
    [items],
  );

  return (
    <Screen>
      <Title>Owned Items</Title>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button
            title="Add item"
            variant="primary"
            icon="add"
            onPress={() => router.push("/items/new")}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="Categories"
            icon="pricetags-outline"
            variant="secondary"
            onPress={() => router.push("/categories")}
          />
        </View>
      </View>
      {items.length === 0 ? (
        <Empty
          icon="cube-outline"
          title="No gear yet"
          body="Add gear to your inventory."
          action="Add first item"
          onAction={() => router.push("/items/new")}
        />
      ) : (
        grouped.map(([category, group]) => (
          <View key={category} style={{ gap: 8 }}>
            <View style={[ui.row, { marginTop: 6 }]}>
              <IconBadge icon={group[0].category_icon || "cube-outline"} />
              <Text style={ui.cardTitle}>{category}</Text>
              <Text style={ui.muted}>{group.length}</Text>
            </View>
            <Card style={{ padding: 0, overflow: "hidden" }}>
              <ItemTree
                items={items}
                roots={group}
                renderItem={(item) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.name}`}
                    onPress={() => router.push(`/items/${item.id}`)}
                  >
                    <View style={ui.row}>
                      {item.image_uri ? (
                        <Image
                          source={{ uri: item.image_uri }}
                          style={{ width: 52, height: 52, borderRadius: 12 }}
                        />
                      ) : (
                        <IconBadge
                          icon={item.category_icon || "cube-outline"}
                        />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={ui.cardTitle}>{item.name}</Text>
                        {item.description ? (
                          <Text numberOfLines={1} style={ui.muted}>
                            {item.description}
                          </Text>
                        ) : (
                          <Text style={ui.muted}>{item.category_name}</Text>
                        )}
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={colors.muted}
                      />
                    </View>
                  </Pressable>
                )}
              />
            </Card>
          </View>
        ))
      )}
    </Screen>
  );
}
