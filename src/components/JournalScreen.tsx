import { useCallback, useRef, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Empty, Field, Screen, Title, useUI } from '@/src/components/ui';
import { PinColorPicker } from '@/src/components/PinColorPicker';
import { PinStickerPicker } from '@/src/components/PinStickerPicker';
import JournalMap from '@/src/components/JournalMap';
import { listTrips } from '@/src/db/repository';
import { createJournal } from '@/src/db/journals';
import type { Journal } from '@/src/types/models';
import { useTheme } from '@/src/components/ThemeProvider';

export default function JournalScreen({ active = true }: { active?: boolean }) {
  const { colors } = useTheme();
  const ui = useUI();

  const db = useSQLiteContext();
  const [journals, setJournals] = useState<Journal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ latitude: number; longitude: number } | null>(null);
  const [title, setTitle] = useState('');
  const [pinSticker, setPinSticker] = useState('');
  const [pinColor, setPinColor] = useState('');
  const [placeName, setPlaceName] = useState('');
  const [pinOpen, setPinOpen] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const load = useCallback(async () => {
    try { setJournals((await listTrips(db)).map(trip => ({ ...trip, title: trip.name, updated_at: trip.updated_at ?? trip.created_at }))); setLoaded(true); setError(''); }
    catch { setError('Your trips could not be loaded. Please try again.'); }
  }, [db]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const create = async () => {
    if (!draft || savingRef.current) return;
    savingRef.current = true; setSaving(true);
    try {
      const id = await createJournal(db, { title, ...draft, pinSticker, pinColor, placeName });
      setDraft(null); setTitle(''); setPinSticker(''); setPinColor(''); setPlaceName('');
      router.push(`/trips/${id}`);
    } catch (error) { Alert.alert('Could not create journal', error instanceof Error ? error.message : 'Please try again.'); }
    finally { savingRef.current = false; setSaving(false); }
  };

  return <Screen>
    <Title subtitle="Your places, packing lists and memories together.">Trips</Title>
    <Button title="Start a trip" icon="add" onPress={() => router.push('/trips/new')}/>
    {loaded ? <JournalMap active={active} journals={journals.filter(trip => trip.latitude != null && trip.longitude != null)} draft={draft} draftSticker={pinSticker} draftColor={pinColor} onPlace={coordinate => { if (!savingRef.current) { if (!draft) setPinOpen(true); setDraft(coordinate); } }} onOpen={id => router.push(`/trips/${id}`)} /> : <Card><Text style={ui.muted}>Loading your places…</Text></Card>}
    <Text style={ui.muted}>Tap the map to place a pin, then hold and drag it to your spot. Tap a saved pin to open its trip.</Text>
    {error ? <Card><Text style={ui.muted}>{error}</Text><Button title="Try again" onPress={load} /></Card> : null}
    {draft ? <Card style={{ backgroundColor: colors.yellow, borderColor: colors.yellowBorder, gap: 12 }}>
      <Text style={ui.cardTitle}>A new place, a new story</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: pinOpen }} onPress={() => setPinOpen(open => !open)} style={[ui.row, { minHeight: 44 }]}><Text style={[ui.cardTitle, { flex: 1 }]}>Pin sticker &amp; color</Text><Ionicons name={pinOpen ? 'chevron-up' : 'chevron-down'} size={22} color={colors.primary}/></Pressable>
      {pinOpen ? <View style={{ gap: 12 }}><PinStickerPicker value={pinSticker} onChange={setPinSticker} disabled={saving} /><PinColorPicker value={pinColor} onChange={setPinColor} disabled={saving}/></View> : null}
      <Field label="Place name or description" placeholder="Our secret lakeside spot" value={placeName} onChangeText={setPlaceName} maxLength={160} editable={!saving}/>
      <Field label="Trip name" placeholder="First Trip!" value={title} onChangeText={setTitle} maxLength={120} />
      <Button title={saving ? 'Creating…' : 'Create trip'} icon="book-outline" disabled={saving || !title.trim()} onPress={create} />
      <Button title="Cancel" variant="secondary" disabled={saving} onPress={() => { setDraft(null); setTitle(''); setPinSticker(''); setPinColor(''); setPlaceName(''); }} />
    </Card> : null}
    <View style={[ui.row, { marginTop: 8 }]}><Text style={[ui.cardTitle, { flex: 1 }]}>Your trips</Text><Text style={ui.muted}>{journals.length} {journals.length === 1 ? 'place' : 'places'}</Text></View>
    {loaded && !journals.length ? <Empty icon="map-outline" title="Where does your story begin?" body="Drop a pin above and give your first trip a name. Add photos and little updates as you go." /> : journals.map(journal => <Pressable key={journal.id} accessibilityRole="button" accessibilityLabel={`Open ${journal.title}`} onPress={() => router.push(`/trips/${journal.id}`)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card><View style={ui.row}>
        {journal.cover_uri ? <Image source={{ uri: journal.cover_uri }} style={{ width: 68, height: 68, borderRadius: 10 }} /> : <View style={{ width: 68, height: 68, borderRadius: 10, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 30 }}>🏕️</Text></View>}
        <View style={{ flex: 1, gap: 4 }}><Text style={ui.cardTitle}>{journal.pin_sticker ? `${journal.pin_sticker} ` : ''}{journal.title}</Text>{journal.place_name ? <Text style={ui.muted}>{journal.place_name}</Text> : null}<Text style={ui.muted}>{journal.total_count ? `${journal.packed_count ?? 0}/${journal.total_count} packed` : 'No checklist'} ? {journal.status}</Text><Text style={ui.muted}>{journal.post_count ?? 0} {journal.post_count === 1 ? 'post' : 'posts'} · {new Date(journal.updated_at).toLocaleDateString()}</Text></View>
        <Ionicons name="chevron-forward" size={20} color={colors.primary} />
      </View></Card>
    </Pressable>)}
  </Screen>;
}
