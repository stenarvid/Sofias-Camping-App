// This screen is reused by the Preferences stack route, which hides the
// duplicate in-page title.
import { useFeedbackSettings } from "@/src/components/FeedbackProvider";
import { reconcileReminders } from "@/src/lib/reminders";
import { Alert, Switch, Pressable, Text, View } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Card, Screen, Title, useUI } from "@/src/components/ui";
import { createBackup, importBackup } from "@/src/lib/backup";
import { ThemePicker } from "@/src/components/ThemePicker";
import { themeNames } from "@/src/lib/theme";
import { useTheme } from "@/src/components/ThemeProvider";

export default function Settings({
  showTitle = true,
}: {
  showTitle?: boolean;
}) {
  const { colors, theme } = useTheme();
  const ui = useUI();

  const sound = useFeedbackSettings();
  const db = useSQLiteContext();
  const exportAll = async () => {
    try {
      await createBackup(db);
    } catch (error) {
      Alert.alert(
        "Export failed",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
  };
  const importAll = () =>
    Alert.alert(
      "Restore backup?",
      "This replaces all current CampMate data on this device.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore",
          style: "destructive",
          onPress: async () => {
            // Restored reminder rows have no reusable native notification IDs. Clean
            // up any old schedules before the user re-enables future reminders.
            try {
              if (await importBackup(db)) {
                await reconcileReminders(db);
                Alert.alert(
                  "Restored",
                  "Data restored. Open each trip to re-enable future reminders on this device.",
                );
              }
            } catch (error) {
              Alert.alert(
                "Import failed",
                error instanceof Error ? error.message : "Unknown error",
              );
            }
          },
        },
      ],
    );
  return (
    <Screen>
      {showTitle ? <Title>Settings</Title> : null}
      <Text style={[ui.cardTitle, { marginTop: 16 }]}>Backup & restore</Text>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {[
          {
            title: "Export backup",
            body: "Save your gear, trips, journals and photos.",
            icon: "cloud-upload-outline" as const,
            action: exportAll,
          },
          {
            title: "Import backup",
            body: "Restore everything from a saved file.",
            icon: "cloud-download-outline" as const,
            action: importAll,
          },
        ].map((row, index) => (
          <Pressable
            key={row.title}
            accessibilityRole="button"
            onPress={row.action}
            style={({ pressed }) => ({
              padding: 16,
              backgroundColor: pressed ? colors.bg : colors.card,
              borderTopWidth: index ? 1 : 0,
              borderTopColor: colors.border,
            })}
          >
            <View style={ui.row}>
              <Ionicons name={row.icon} size={23} color={colors.muted} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={ui.label}>{row.title}</Text>
                <Text style={ui.muted}>{row.body}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.muted} />
            </View>
          </Pressable>
        ))}
      </Card>
      <Text style={ui.muted}>
        Importing a backup replaces the data currently saved on this device.
      </Text>
      <Card>
        <View style={ui.row}>
          <Text style={[ui.label, { flex: 1 }]}>Action sounds</Text>
          <Switch
            value={sound.enabled}
            onValueChange={(value) => {
              void sound
                .setEnabled(value)
                .catch(() => Alert.alert("Could not save sound preference"));
            }}
          />
        </View>
      </Card>
      <Text style={[ui.cardTitle, { marginTop: 12 }]}>Appearance</Text>
      <Card style={{ gap: 12 }}>
        <View style={ui.row}>
          <Text style={[ui.label, { flex: 1 }]}>
            Theme: {themeNames[theme]}
          </Text>
          <ThemePicker />
        </View>
      </Card>
      <Text style={[ui.cardTitle, { marginTop: 12 }]}>About CampMate</Text>
      <Card style={{ gap: 12 }}>
        <View style={ui.row}>
          <Text style={[ui.label, { flex: 1 }]}>CampMate</Text>
          <Ionicons name="bonfire-outline" size={21} color={colors.muted} />
        </View>
        <View style={ui.separator} />
        <Text style={ui.muted}>
          Your gear and memories stay on this device. No account needed.
        </Text>
      </Card>
    </Screen>
  );
}
