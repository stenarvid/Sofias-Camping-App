import { FeedbackProvider } from "@/src/components/FeedbackProvider";
import NotificationNavigation from "@/src/components/NotificationNavigation";
import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { migrateDb } from "@/src/db/migrate";
import { ThemeProvider, useTheme } from "@/src/components/ThemeProvider";

function ThemedNavigation() {
  const { colors } = useTheme();

  return (
    <>
      <NotificationNavigation />
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="items/new" options={{ title: "Add item" }} />
        <Stack.Screen name="items/[id]" options={{ title: "Edit item" }} />
        <Stack.Screen name="kits/new" options={{ title: "Create kit" }} />
        <Stack.Screen name="kits/[id]" options={{ title: "Edit kit" }} />
        <Stack.Screen name="trips/new" options={{ title: "Start trip" }} />
        <Stack.Screen name="trips/map" options={{ title: "Trip map" }} />
        <Stack.Screen name="trips/[id]" options={{ title: "Trip" }} />
        <Stack.Screen name="recipes/new" options={{ title: "Add recipe" }} />
        <Stack.Screen name="recipes/[id]" options={{ title: "Recipe" }} />
        <Stack.Screen name="categories" options={{ title: "Categories" }} />
        <Stack.Screen name="preferences" options={{ title: "Settings" }} />
        <Stack.Screen name="journals/[id]" options={{ title: "Journal" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  // Database migration finishes before theme or navigation reads persisted data.
  return (
    <SQLiteProvider databaseName="campmate.db" onInit={migrateDb}>
      <ThemeProvider>
        <FeedbackProvider>
          <ThemedNavigation />
        </FeedbackProvider>
      </ThemeProvider>
    </SQLiteProvider>
  );
}
