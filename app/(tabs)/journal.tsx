import { useCallback, useRef, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Empty, Field, Screen, Title, useUI } from '@/src/components/ui';
import JournalMap from '@/src/components/JournalMap';
import { createJournal, listJournals } from '@/src/db/journals';
import type { Journal } from '@/src/types/models';
import { useTheme } from '@/src/components/ThemeProvider';

export default function JournalScreen() {
  const { colors } = useTheme();
  const ui = useUI();

  const db = useSQLiteContext();
  const [journals, setJournals] = useState<Journal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ latitude: number; longitude: number } | null>(null);
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const load = useCallback(async () => {
    try { setJournals(await listJournals(db)); setLoaded(true); setError(''); }
    catch { setError('Your journals could not be loaded. Please try again.'); }
  }, [db]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const create = async () => {
    if (!draft || savingRef.current) return;
    savingRef.current = true; setSaving(true);
    try {
      const id = await createJournal(db, { title, ...draft });
      setDraft(null); setTitle('');
      router.push(`/journals/${id}`);
    } catch (error) { Alert.alert('Could not create journal', error instanceof Error ? error.message : 'Please try again.'); }
    finally { savingRef.current = false; setSaving(false); }
  };

  return <Screen>
    <Title subtitle="Little moments. Favourite places. Your story.">Journal 🌼</Title>
    {loaded ? <JournalMap journals={journals} draft={draft} onPlace={coordinate => { if (!savingRef.current) setDraft(coordinate); }} onOpen={id => router.push(`/journals/${id}`)} /> : <Card><Text style={ui.muted}>Loading your places…</Text></Card>}
    <Text style={ui.muted}>Tap the map to place a pin, then hold and drag it to your spot. Tap a saved pin to open its journal.</Text>
    {error ? <Card><Text style={ui.muted}>{error}</Text><Button title="Try again" onPress={load} /></Card> : null}
    {draft ? <Card style={{ backgroundColor: colors.yellow, borderColor: colors.yellowBorder, gap: 12 }}>
      <Text style={ui.cardTitle}>A new place, a new story</Text>
      <Text style={ui.muted}>{draft.latitude.toFixed(4)}, {draft.longitude.toFixed(4)} · Drag the pin to adjust</Text>
      <Field label="Journal title" placeholder="First Trip!" value={title} onChangeText={setTitle} maxLength={120} />
      <Button title={saving ? 'Creating…' : 'Create journal'} icon="book-outline" disabled={saving || !title.trim()} onPress={create} />
      <Button title="Cancel" variant="secondary" disabled={saving} onPress={() => { setDraft(null); setTitle(''); }} />
    </Card> : null}
    <View style={[ui.row, { marginTop: 8 }]}><Text style={[ui.cardTitle, { flex: 1 }]}>Your journals</Text><Text style={ui.muted}>{journals.length} {journals.length === 1 ? 'place' : 'places'}</Text></View>
    {loaded && !journals.length ? <Empty icon="map-outline" title="Where does your story begin?" body="Drop a pin above and give your first journal a name. Add photos and little updates as you go." /> : journals.map(journal => <Pressable key={journal.id} accessibilityRole="button" accessibilityLabel={`Open ${journal.title}`} onPress={() => router.push(`/journals/${journal.id}`)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card><View style={ui.row}>
        {journal.cover_uri ? <Image source={{ uri: journal.cover_uri }} style={{ width: 68, height: 68, borderRadius: 10 }} /> : <View style={{ width: 68, height: 68, borderRadius: 10, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 30 }}>🏕️</Text></View>}
        <View style={{ flex: 1, gap: 4 }}><Text style={ui.cardTitle}>{journal.title}</Text><Text style={ui.muted}>{journal.post_count ?? 0} {journal.post_count === 1 ? 'post' : 'posts'} · {new Date(journal.updated_at).toLocaleDateString()}</Text></View>
        <Ionicons name="chevron-forward" size={20} color={colors.primary} />
      </View></Card>
    </Pressable>)}
  </Screen>;
}
