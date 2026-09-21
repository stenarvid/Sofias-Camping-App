import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Screen, Title, ui } from '@/src/components/ui';
import { listTrips } from '@/src/db/repository';
import type { Trip } from '@/src/types/models';
import { colors } from '@/src/lib/theme';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [trips, setTrips] = useState<Trip[]>([]);
  useFocusEffect(useCallback(() => { listTrips(db).then(setTrips); }, [db]));
  const active = trips.find(t => t.status === 'active');
  const packingRoute: Href = active ? `/trips/${active.id}` : '/trips/new';
  const shortcuts: { title: string; description: string; icon: keyof typeof Ionicons.glyphMap; href: Href; yellow: boolean }[] = [
    { title: 'Owned Items', description: 'Add the camping gear you actually own and sort it into categories.', icon: 'cube-outline', href: '/(tabs)/items', yellow: false },
    { title: 'Kits', description: 'Select gear for each kit and decide what is essential in that specific kit.', icon: 'bag-outline', href: '/(tabs)/kits', yellow: true },
    { title: 'Quick Pack', description: 'Every trip starts unchecked. Categories collapse into tidy dropdowns.', icon: 'checkbox-outline', href: packingRoute, yellow: true },
    { title: 'Journal', description: 'Pin your favourite places and collect photos, little moments and moods.', icon: 'images-outline', href: '/(tabs)/journal', yellow: false },
  ];

  return <Screen>
    <Title subtitle="Pack smarter, remember the trip.">CampMate 🏕️</Title>
    {active ? <Pressable accessibilityRole="button" accessibilityLabel={`Continue packing for ${active.name}`} onPress={() => router.push(packingRoute)} style={({ pressed }) => pressed && styles.pressed}>
      <Card style={styles.tripCard}>
        <View style={ui.row}>
          <View style={styles.tripIcon}><Ionicons name="trail-sign-outline" size={27} color={colors.yellowInk} /></View>
          <View style={styles.copy}><Text style={styles.eyebrow}>YOUR NEXT ADVENTURE</Text><Text style={ui.cardTitle}>Continue {active.name}</Text><Text style={ui.muted}>{active.packed_count ?? 0}/{active.total_count ?? 0} packed · {active.kit_name}</Text></View>
          <Ionicons name="chevron-forward" size={22} color={colors.yellowInk} />
        </View>
      </Card>
    </Pressable> : <Card style={styles.tripCard}>
      <View style={ui.row}>
        <View style={styles.tripIcon}><Ionicons name="sunny-outline" size={26} color={colors.yellowInk} /></View>
        <View style={styles.copy}><Text style={styles.eyebrow}>A LITTLE ADVENTURE AWAITS</Text><Text style={ui.cardTitle}>No active trip</Text></View>
      </View>
      <Text style={[ui.muted, styles.tripDescription]}>Pick one of your kits and start a fresh packing checklist.</Text>
      <Button title="Start a trip" icon="add-circle-outline" onPress={() => router.push('/trips/new')} />
    </Card>}

    <View style={styles.sectionHeading}><Text style={ui.cardTitle}>Your camping corner</Text><Text style={ui.muted}>Tap to explore</Text></View>
    <View style={styles.shortcuts}>
      {shortcuts.map(shortcut => <Pressable
        key={shortcut.title}
        accessibilityRole="button"
        accessibilityLabel={shortcut.title}
        accessibilityHint={shortcut.title === 'Quick Pack' ? (active ? 'Opens your active packing checklist' : 'Opens the new trip form') : `Opens ${shortcut.title}`}
        onPress={() => router.push(shortcut.href)}
        style={({ pressed }) => [styles.shortcut, shortcut.yellow && styles.yellowCard, pressed && styles.pressed]}
      >
        <View style={[styles.icon, shortcut.yellow && styles.yellowIcon]}><Ionicons name={shortcut.icon} size={24} color={shortcut.yellow ? colors.yellowInk : colors.primary} /></View>
        <View style={styles.copy}><Text style={ui.cardTitle}>{shortcut.title}</Text><Text style={[ui.muted, styles.description]}>{shortcut.description}</Text></View>
        <Ionicons name="chevron-forward" size={18} color={shortcut.yellow ? colors.yellowInk : colors.primary} />
      </Pressable>)}
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  tripCard: { backgroundColor: colors.yellow, borderColor: colors.yellowBorder, borderRadius: 24, padding: 18 },
  tripIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: '#FFF8DF', alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: colors.yellowInk, fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 5 },
  tripDescription: { marginVertical: 12 },
  sectionHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginTop: 8 },
  shortcuts: { gap: 12 },
  shortcut: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  yellowCard: { backgroundColor: '#FFF5D6', borderColor: colors.yellowBorder },
  icon: { width: 44, height: 48, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  yellowIcon: { backgroundColor: '#F9E5A6' },
  copy: { flex: 1 },
  description: { marginTop: 4 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
});
