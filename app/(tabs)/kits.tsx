// Kits are reusable inventory selections. A trip receives its own checklist
// snapshot when a kit is chosen.
import { useCallback, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Empty, Screen, Title, useUI } from "@/src/components/ui";
import { listKits } from "@/src/db/repository";
import type { Kit } from "@/src/types/models";
import { useTheme } from "@/src/components/ThemeProvider";

export default function KitsScreen() {
  const { colors } = useTheme();
  const ui = useUI();

  const db = useSQLiteContext();
  const [kits, setKits] = useState<Kit[]>([]);
  useFocusEffect(
    useCallback(() => {
      listKits(db).then(setKits);
    }, [db]),
  );
  return (
    <Screen>
      <Title>Kits</Title>
      <Button
        title="Create kit"
        variant="primary"
        icon="add"
        onPress={() => router.push("/kits/new")}
      />
      {kits.length === 0 ? (
        <Empty
          icon="bag-outline"
          title="No kits yet"
          body="Group your gear into a reusable kit."
          action="Create first kit"
          onAction={() => router.push("/kits/new")}
        />
      ) : (
        kits.map((k) => (
          <Pressable key={k.id} onPress={() => router.push(`/kits/${k.id}`)}>
            <Card>
              <View style={ui.row}>
                {k.image_uri ? (
                  <Image
                    source={{ uri: k.image_uri }}
                    style={{ width: 70, height: 70, borderRadius: 14 }}
                  />
                ) : (
                  <View
                    style={{
                      width: 70,
                      height: 70,
                      borderRadius: 14,
                      backgroundColor: colors.bg,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons
                      name="bag-outline"
                      size={30}
                      color={colors.muted}
                    />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={ui.cardTitle}>{k.name}</Text>
                  {k.description ? (
                    <Text numberOfLines={2} style={ui.muted}>
                      {k.description}
                    </Text>
                  ) : null}
                  <Text style={[ui.muted, { marginTop: 4 }]}>
                    {k.item_count ?? 0} items
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={colors.muted}
                />
              </View>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
