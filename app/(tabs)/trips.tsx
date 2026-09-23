import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Empty, Screen, Title, useUI } from '@/src/components/ui';
import { listTrips } from '@/src/db/repository';
import type { Trip } from '@/src/types/models';
import { useTheme } from '@/src/components/ThemeProvider';

export default function TripsScreen(){
  const { colors } = useTheme();
  const ui = useUI();
const db=useSQLiteContext();const[trips,setTrips]=useState<Trip[]>([]);useFocusEffect(useCallback(()=>{listTrips(db).then(setTrips)},[db]));return <Screen><Title subtitle="Your packing lists and camping memories.">Trips</Title><Button title="Start new trip" icon="add" onPress={()=>router.push('/trips/new')}/>{trips.length===0?<Empty icon="book-outline" title="No trips yet" body="Start a trip from one of your kits."/>:trips.map(t=><Pressable key={t.id} onPress={()=>router.push(`/trips/${t.id}`)}><Card><View style={ui.row}><Ionicons name={t.status==='completed'?'checkmark-circle-outline':'trail-sign-outline'} size={28} color={t.status==='completed'?colors.success:colors.primary}/><View style={{flex:1}}><Text style={ui.cardTitle}>{t.name}</Text><Text style={ui.muted}>{t.start_date} · {t.kit_name || 'No kit'}</Text><Text style={ui.muted}>{t.packed_count ?? 0}/{t.total_count ?? 0} packed · {t.status==='completed'?'Completed':'Active'}</Text></View><Ionicons name="chevron-forward" size={20} color={colors.muted}/></View></Card></Pressable>)}</Screen>}
