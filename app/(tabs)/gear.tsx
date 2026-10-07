// Gear groups the existing Items and Kits screens behind a small local tab
// switch.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import ItemsScreen from "./items";
import KitsScreen from "./kits";
import { SettingsButton } from "@/src/components/SettingsButton";
import { useTheme } from "@/src/components/ThemeProvider";
import { playFeedback } from "@/src/lib/feedback";

export default function GearScreen() {
  const { colors } = useTheme();
  const [section, setSection] = useState<"items" | "kits">("items");
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: 18, paddingTop: 14, gap: 12 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ color: colors.text, fontSize: 25, fontWeight: "800" }}>
            Gear
          </Text>
          <SettingsButton />
        </View>
        <View
          accessibilityRole="tablist"
          style={{
            flexDirection: "row",
            padding: 4,
            borderRadius: 15,
            backgroundColor: colors.bg,
          }}
        >
          {(["items", "kits"] as const).map((value) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: section === value }}
              onPress={() => {
                playFeedback();
                setSection(value);
              }}
              style={{
                flex: 1,
                minHeight: 46,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 12,
                backgroundColor:
                  section === value ? colors.card : "transparent",
              }}
            >
              <Text
                style={{
                  color: section === value ? colors.text : colors.muted,
                  fontWeight: "700",
                }}
              >
                {value === "items" ? "Items" : "Kits"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {section === "items" ? <ItemsScreen /> : <KitsScreen />}
    </View>
  );
}
