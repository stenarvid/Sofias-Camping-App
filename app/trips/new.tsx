import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Empty, Field, Screen, useUI } from '@/src/components/ui';
import { createPlainTrip } from '@/src/db/journals';
import { createTripFromKit, listKits } from '@/src/db/repository';
import type { Kit } from '@/src/types/models';
import { useTheme } from '@/src/components/ThemeProvider';

export default function NewTrip(){
  const { colors } = useTheme();
  const ui = useUI();
const db=useSQLiteContext();const[kits,setKits]=useState<Kit[]>([]);const[kitId,setKitId]=useState('');const[name,setName]=useState('');const[startDate,setStartDate]=useState(new Date().toISOString().slice(0,10));useEffect(()=>{listKits(db).then(k=>{setKits(k);})},[db]);const busy=useRef(false);const [saving,setSaving]=useState(false);const start=async()=>{if(busy.current)return;if(!name.trim())return Alert.alert('Trip name required');busy.current=true;setSaving(true);try{const id=kitId?await createTripFromKit(db,{name,kitId,startDate}):await createPlainTrip(db,name,startDate);router.replace(`/trips/${id}`)}catch(error){Alert.alert('Could not start trip',error instanceof Error?error.message:'Please try again.')}finally{busy.current=false;setSaving(false)}};return <Screen><Field label="Trip name" value={name} onChangeText={setName} placeholder="Autumn lake trip"/><Field label="Start date" value={startDate} onChangeText={setStartDate} placeholder="YYYY-MM-DD"/><Text style={ui.cardTitle}>Packing kit (optional)</Text><Button title={kitId ? "Skip checklist" : "No checklist selected"} variant="secondary" onPress={()=>setKitId('')}/>{kits.length===0?<Empty icon="bag-outline" title="No kits yet" body="You can add a packing kit later." action="Create kit" onAction={()=>router.push('/kits/new')}/>:kits.map(k=><Pressable key={k.id} onPress={()=>setKitId(k.id)}><Card style={{borderColor:kitId===k.id?colors.primary:colors.border}}><View style={ui.row}><Ionicons name="bag-outline" size={26} color={colors.primary}/><View style={{flex:1}}><Text style={ui.cardTitle}>{k.name}</Text><Text style={ui.muted}>{k.item_count ?? 0} items</Text></View>{kitId===k.id?<Ionicons name="checkmark-circle" size={24} color={colors.primary}/>:null}</View></Card></Pressable>)}<Button title="Start trip" disabled={saving} icon="trail-sign-outline" onPress={start}/></Screen>}
