import { Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { TripItem } from "@/src/types/models";
import { roots, descendants } from "@/src/lib/itemTree";
import { useTheme } from "./ThemeProvider";
import { Button, Card, Empty, useUI } from "./ui";
import { ItemTree } from "./ItemTree";

// Read the trip's saved checklist snapshot, including items left unpacked.
// Redo is supplied only while the trip can still return to packing.
export default function PackedKit({
  items,
  kitName,
  onRedo,
}: {
  items: TripItem[];
  kitName: string | null;
  onRedo?: () => void;
}) {
  const ui = useUI();
  const { colors } = useTheme();
  const packed = items.filter((item) => item.is_packed).length;
  const grouped = Object.entries(
    roots(items).reduce<Record<string, TripItem[]>>((groups, item) => {
      (groups[item.category_name] ??= []).push(item);
      return groups;
    }, {}),
  );

  return (
    <View style={{ gap: 12 }}>
      <View>
        <Text style={ui.title}>Packed Kit</Text>
        <Text style={ui.muted}>
          {kitName || "Trip checklist"} · {packed}/{items.length} packed
        </Text>
      </View>
      {!items.length ? (
        <Empty
          icon="bag-outline"
          title="No items in this trip"
          body="This trip has no saved packing checklist."
        />
      ) : (
        grouped.map(([category, categoryRoots]) => {
          const categoryItems = categoryRoots.flatMap((item) => [
            item,
            ...descendants(items, item.id),
          ]);
          return (
            <Card key={category} style={{ padding: 0, overflow: "hidden" }}>
              <View
                style={{
                  padding: 14,
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text style={ui.cardTitle}>{category}</Text>
                <Text style={ui.muted}>
                  {categoryItems.filter((item) => item.is_packed).length}/
                  {categoryItems.length}
                </Text>
              </View>
              <ItemTree
                items={items}
                roots={categoryRoots}
                renderItem={(item) => (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <Ionicons
                      name={
                        item.is_packed ? "checkmark-circle" : "ellipse-outline"
                      }
                      size={23}
                      color={item.is_packed ? colors.success : colors.muted}
                    />
                    <Text style={[ui.label, { flex: 1 }]}>
                      {item.name}
                      {item.is_packed ? "" : " · Left unpacked"}
                    </Text>
                  </View>
                )}
              />
            </Card>
          );
        })
      )}
      {onRedo ? (
        <Button title="Redo packing" variant="secondary" onPress={onRedo} />
      ) : null}
    </View>
  );
}
