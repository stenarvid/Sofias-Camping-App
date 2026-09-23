import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { migrateDb } from '@/src/db/migrate';
import { ThemeProvider, useTheme } from '@/src/components/ThemeProvider';

function ThemedNavigation() {
  const { colors } = useTheme();

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="items/new" options={{ title: 'Add item' }} />
        <Stack.Screen name="items/[id]" options={{ title: 'Edit item' }} />
        <Stack.Screen name="kits/new" options={{ title: 'Create kit' }} />
        <Stack.Screen name="kits/[id]" options={{ title: 'Edit kit' }} />
        <Stack.Screen name="trips/new" options={{ title: 'Start trip' }} />
        <Stack.Screen name="trips/[id]" options={{ title: 'Trip' }} />
        <Stack.Screen name="categories" options={{ title: 'Categories' }} />
        <Stack.Screen name="journals/[id]" options={{ title: 'Journal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return <SQLiteProvider databaseName="campmate.db" onInit={migrateDb}><ThemeProvider><ThemedNavigation/></ThemeProvider></SQLiteProvider>;
}
