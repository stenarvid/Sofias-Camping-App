import { useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./ThemeProvider";
import { CampLandscape } from "./CampLandscape";
import { Button, useUI } from "./ui";
import { themes, themeNames, type ThemeId } from "@/src/lib/theme";

// Preview each theme with its own palette and landscape before saving the
// choice to the shared ThemeProvider.
export function ThemePicker() {
  const { colors, theme, setTheme } = useTheme();
  const ui = useUI();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const select = async (id: ThemeId) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await setTheme(id);
    } catch {
      Alert.alert("Could not save theme", "Please try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change theme"
        onPress={() => setOpen(true)}
        style={{
          minHeight: 44,
          paddingHorizontal: 12,
          borderRadius: 12,
          backgroundColor: colors.bg,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
        }}
      >
        <Ionicons name="color-palette-outline" size={21} color={colors.muted} />
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12 }}>
          Theme
        </Text>
      </Pressable>
      <Modal
        visible={open}
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            paddingTop: insets.top + 16,
            paddingBottom: insets.bottom + 12,
            backgroundColor: colors.bg,
          }}
        >
          <View style={[ui.row, { paddingHorizontal: 18, paddingBottom: 16 }]}>
            <View style={{ flex: 1 }}>
              <Text style={ui.title}>Choose your scenery</Text>
              <Text style={ui.muted}>
                Tap a theme to try it. Your choice is saved.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close themes"
              onPress={() => setOpen(false)}
              style={{ padding: 12 }}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
            {(Object.keys(themes) as ThemeId[]).map((id) => (
              <Pressable
                key={id}
                disabled={saving}
                accessibilityRole="radio"
                accessibilityState={{ checked: theme === id, disabled: saving }}
                accessibilityLabel={themeNames[id]}
                onPress={() => select(id)}
                style={{
                  borderWidth: 2,
                  borderColor: theme === id ? colors.primary : colors.border,
                  borderRadius: 16,
                  overflow: "hidden",
                  backgroundColor: themes[id].card,
                }}
              >
                <View style={{ height: 125 }}>
                  <CampLandscape themeId={id} />
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    padding: 12,
                  }}
                >
                  <Text
                    style={{
                      color: themes[id].text,
                      flex: 1,
                      fontWeight: "700",
                    }}
                  >
                    {themeNames[id]}
                  </Text>
                  {[
                    themes[id].primarySoft,
                    themes[id].primary,
                    themes[id].trees,
                  ].map((color) => (
                    <View
                      key={color}
                      style={{
                        width: 17,
                        height: 17,
                        borderRadius: 9,
                        backgroundColor: color,
                      }}
                    />
                  ))}
                  {theme === id ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={23}
                      color={colors.muted}
                    />
                  ) : null}
                </View>
              </Pressable>
            ))}
          </ScrollView>
          <View style={{ paddingHorizontal: 18 }}>
            <Button title="Done" onPress={() => setOpen(false)} />
          </View>
        </View>
      </Modal>
    </>
  );
}
