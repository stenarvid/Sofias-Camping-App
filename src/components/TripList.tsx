import { Image, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Journal } from '@/src/types/models';
import { localDate } from '@/src/db/planning';
import { playFeedback } from '@/src/lib/feedback';
import { Card, useUI } from './ui';
import { useTheme } from './ThemeProvider';

export default function TripList({ trips, onSelectTrip }: { trips: Journal[]; onSelectTrip?: (trip: Journal) => void }) {
  const ui = useUI(); const { colors } = useTheme();
  const future = (trip: Journal) => trip.status !== 'completed' && (trip.scheduled_at ? new Date(trip.scheduled_at).getTime() > Date.now() : (trip.start_date ?? '') > localDate(new Date()));
  const upcoming = trips.filter(future).sort((a, b) => (a.scheduled_at || a.start_date || '').localeCompare(b.scheduled_at || b.start_date || ''));
  return <View style={{ gap: 14 }}>{([['Upcoming trips', upcoming], ['Your trips & memories', trips.filter(trip => !future(trip))]] as const).map(([title, entries]) => <View key={title} style={{ gap: 10 }}>
    <Text style={ui.cardTitle}>{title} ({entries.length})</Text>
    {!entries.length ? <Text style={ui.muted}>{title === 'Upcoming trips' ? 'Schedule a trip using Start a trip, or edit its departure date.' : 'Your active trips and past adventures appear here.'}</Text> : entries.map(trip => <Pressable key={trip.id} accessibilityRole="button" accessibilityLabel={onSelectTrip && trip.latitude != null && trip.longitude != null ? `Show ${trip.title} pin` : `Open ${trip.title}`} onPress={() => { playFeedback(); if (onSelectTrip) onSelectTrip(trip); else router.push(`/trips/${trip.id}`); }}><Card><View style={ui.row}>
      {trip.cover_uri ? <Image source={{ uri: trip.cover_uri }} style={{ width: 60, height: 60, borderRadius: 12 }}/> : <Text style={{ fontSize: 30 }}>{trip.pin_sticker || '🏕️'}</Text>}
      <View style={{ flex: 1, gap: 4 }}><Text style={ui.cardTitle}>{trip.title}</Text>{trip.place_name ? <Text style={ui.muted}>{trip.place_name}</Text> : null}<Text style={ui.muted}>{trip.scheduled_at ? `Scheduled: ${new Date(trip.scheduled_at).toLocaleString()}` : `Started: ${trip.start_date}`}</Text><Text style={{ color: colors.muted }}>{trip.packed_count ?? 0}/{trip.total_count ?? 0} packed · {trip.post_count ?? 0} posts</Text>{trip.status !== 'completed' ? <Pressable accessibilityRole="button" accessibilityLabel={`Change date for ${trip.title}`} onPress={event => { event.stopPropagation(); playFeedback(); router.push({ pathname: '/trips/[id]', params: { id: trip.id, section: 'editDate' } }); }} style={{ alignSelf: 'flex-start', paddingVertical: 8 }}><Text style={{ color: colors.primary, fontWeight: '700' }}>Change date</Text></Pressable> : null}</View>
    </View></Card></Pressable>)}
  </View>)}</View>;
}
