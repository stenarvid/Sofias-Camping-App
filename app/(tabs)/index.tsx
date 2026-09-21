import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Screen, Title, ui } from '@/src/components/ui';
import { listTrips } from '@/src/db/repository';
import type { Trip } from '@/src/types/models';
import { colors } from '@/src/lib/theme';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const [trips, setTrips] = useState<Trip[]>([]);
  useFocusEffect(useCallback(() => { listTrips(db).then(setTrips); }, [db]));
  const active = trips.find(t => t.status === 'active');

  return <Screen>
    <Title subtitle="Pack smarter, remember the trip.">CampMate 🏕️</Title>
    {active ? <Pressable onPress={() => router.push(`/trips/${active.id}`)}>
      <Card style={{ borderColor: colors.primary }}>
        <View style={ui.row}><Ionicons name="trail-sign-outline" size={27} color={colors.primary} /><View style={{ flex: 1 }}><Text style={ui.cardTitle}>Continue {active.name}</Text><Text style={ui.muted}>{active.packed_count ?? 0}/{active.total_count ?? 0} packed · {active.kit_name}</Text></View><Ionicons name="chevron-forward" size={22} color={colors.muted}/></View>
      </Card>
    </Pressable> : <Card><Text style={ui.cardTitle}>No active trip</Text><Text style={[ui.muted, { marginVertical: 8 }]}>Pick one of your kits and start a fresh packing checklist.</Text><Pressable onPress={() => router.push('/trips/new')} style={{ flexDirection:'row', gap:6, alignItems:'center' }}><Ionicons name="add-circle-outline" size={20} color={colors.primary}/><Text style={{ color:colors.primary, fontWeight:'800' }}>Start a trip</Text></Pressable></Card>}

    <Text style={ui.cardTitle}>How it works</Text>
    <Card><View style={{ gap: 14 }}>
      <View style={ui.row}><Ionicons name="cube-outline" size={24} color={colors.primary}/><View style={{flex:1}}><Text style={ui.cardTitle}>1. Owned Items</Text><Text style={ui.muted}>Add the camping gear you actually own and sort it into categories.</Text></View></View>
      <View style={ui.separator}/>
      <View style={ui.row}><Ionicons name="bag-outline" size={24} color={colors.primary}/><View style={{flex:1}}><Text style={ui.cardTitle}>2. Kits</Text><Text style={ui.muted}>Select gear for each kit and decide what is essential in that specific kit.</Text></View></View>
      <View style={ui.separator}/>
      <View style={ui.row}><Ionicons name="checkbox-outline" size={24} color={colors.primary}/><View style={{flex:1}}><Text style={ui.cardTitle}>3. Quick Pack</Text><Text style={ui.muted}>Every trip starts unchecked. Categories collapse into tidy dropdowns.</Text></View></View>
      <View style={ui.separator}/>
      <View style={ui.row}><Ionicons name="images-outline" size={24} color={colors.primary}/><View style={{flex:1}}><Text style={ui.cardTitle}>4. Journal</Text><Text style={ui.muted}>Add photos and notes so old trips turn into a little camping timeline.</Text></View></View>
    </View></Card>
  </Screen>;
}
