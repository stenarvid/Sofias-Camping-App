import type { Palette } from '@/src/lib/theme';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { Button, Card, Screen, useUI } from '@/src/components/ui';
import { ThemePicker } from '@/src/components/ThemePicker';
import { CampLandscape } from '@/src/components/CampLandscape';
import { getHomeSummary } from '@/src/db/repository';
import type { Trip } from '@/src/types/models';
import { useTheme } from '@/src/components/ThemeProvider';

export default function HomeScreen() {
  const { colors } = useTheme();
  const ui = useUI();
  const styles = createStyles(colors);

  const db = useSQLiteContext();
  const [active, setActive] = useState<Trip | null>(null);
  const [counts, setCounts] = useState({ trips: 0, kits: 0, items: 0 });
  useFocusEffect(useCallback(() => {
    let current = true;
    getHomeSummary(db).then(summary => {
      if (!current) return;
      setActive(summary.active); setCounts(summary.counts);
    }).catch(() => {
      if (current) Alert.alert('Could not load home', 'Please reopen this tab to try again.');
    });
    return () => { current = false; };
  }, [db]));
  const packingRoute: Href = active ? `/trips/${active.id}` : '/trips/new';
  const shortcuts: { title: string; description: string; icon: keyof typeof Ionicons.glyphMap; href: Href }[] = [
    { title: 'Owned Items', description: 'Add the camping gear you actually own and sort it into categories.', icon: 'cube-outline', href: '/(tabs)/items' },
    { title: 'Kits', description: 'Select gear for each kit and decide what is essential in that specific kit.', icon: 'bag-outline', href: '/(tabs)/kits' },
    { title: 'Quick Pack', description: 'Every trip starts unchecked. Categories collapse into tidy dropdowns.', icon: 'checkbox-outline', href: packingRoute },
    { title: 'Trips & memories', description: 'Pin your favourite places and collect photos, little moments and moods.', icon: 'images-outline', href: '/(tabs)/trips' },
  ];
  return <Screen>
    <View style={styles.brand}><Ionicons name="bonfire-outline" size={24} color={colors.primary}/><Text style={styles.brandName}>CampMate</Text><Text style={styles.brandNote}>PACK · EXPLORE · REMEMBER</Text></View>
    <View style={styles.hero}>
      <CampLandscape/>
      <View style={styles.heroCopy}><Text style={styles.hello}>Hello, camper.</Text><Text style={styles.heroSubtitle}>Ready for your next adventure?</Text></View>
      <Text style={styles.heroCaption}>Good gear. Great trips.</Text>
    </View>
    <Card style={{ gap: 8 }}>
      <Button title="Create kit" icon="add" onPress={() => router.push('/kits/new')}/>
      <Button title={active ? 'Continue packing' : 'Start a trip'} icon="trail-sign-outline" variant="secondary" onPress={() => router.push(packingRoute)}/>
      <Button title="View trips" icon="book-outline" variant="secondary" onPress={() => router.push('/(tabs)/trips')}/>
    </Card>
    {active ? <Pressable accessibilityRole="button" onPress={() => router.push(packingRoute)}><View style={styles.active}><Ionicons name="trail-sign-outline" size={20} color={colors.primary}/><View style={{ flex: 1 }}><Text style={ui.label}>{active.name}</Text><Text style={ui.muted}>{active.packed_count ?? 0}/{active.total_count ?? 0} packed · {active.kit_name}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.primary}/></View></Pressable> : null}
    <Card>
      <Text style={[ui.cardTitle, { marginBottom: 12 }]}>Quick stats</Text>
      <View style={styles.stats}>
        {[{ label: 'Trips', count: counts.trips, href: '/(tabs)/trips' }, { label: 'Kits', count: counts.kits, href: '/(tabs)/kits' }, { label: 'Items', count: counts.items, href: '/(tabs)/items' }].map(stat => <Pressable key={stat.label} accessibilityRole="button" accessibilityLabel={`${stat.count} ${stat.label}`} onPress={() => router.push(stat.href as Href)} style={styles.stat}><Text style={styles.statValue}>{stat.count}</Text><Text style={ui.muted}>{stat.label}</Text></Pressable>)}
      </View>
    </Card>
    <Text style={[ui.cardTitle, { marginTop: 6 }]}>Your camping companion</Text>
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      {shortcuts.map((shortcut, index) => <Pressable key={shortcut.title} accessibilityRole="button" onPress={() => router.push(shortcut.href)} style={({ pressed }) => [styles.shortcut, index > 0 && { borderTopWidth: 1, borderTopColor: colors.border }, pressed && { backgroundColor: colors.primarySoft }]}>
        <Ionicons name={shortcut.icon} size={23} color={colors.primary}/>
        <View style={{ flex: 1, gap: 3 }}><Text style={ui.cardTitle}>{shortcut.title}</Text><Text style={ui.muted}>{shortcut.description}</Text></View>
        <Ionicons name="chevron-forward" size={17} color={colors.muted}/>
      </Pressable>)}
    </Card>
    <Text style={styles.quote}>A little more wilderness, a little less hurry.</Text>
  </Screen>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginBottom: 2 },
  brandName: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  brandNote: { fontSize: 8, letterSpacing: 1, color: colors.muted, marginLeft: 'auto' },
  hero: { height: 205, borderRadius: 14, overflow: 'hidden' },
  heroCopy: { padding: 20 },
  hello: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.8 },
  heroSubtitle: { fontSize: 13, color: colors.text, marginTop: 4 },
  heroCaption: { position: 'absolute', bottom: 17, left: 20, color: colors.white, fontStyle: 'italic', fontSize: 14 },
  active: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, backgroundColor: colors.primarySoft },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 12, gap: 2 },
  statValue: { fontSize: 23, fontWeight: '700', color: colors.text },
  shortcut: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  quote: { textAlign: 'center', color: colors.muted, fontStyle: 'italic', fontSize: 12, marginVertical: 8 },
});
