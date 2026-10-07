// Use the Preferences stack route so Settings opens from every visible tab.
import { Pressable } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "./ThemeProvider";
import { playFeedback } from "@/src/lib/feedback";

export function SettingsButton() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      onPress={() => {
        playFeedback();
        router.push("/preferences");
      }}
      style={{
        width: 46,
        height: 46,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 14,
        backgroundColor: colors.bg,
      }}
    >
      <Ionicons name="settings-outline" size={24} color={colors.muted} />
    </Pressable>
  );
}
