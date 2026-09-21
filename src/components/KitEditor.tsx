import { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Empty, Field, IconBadge, Screen, ui } from './ui';
import { deleteKit, duplicateKit, getKit, getKitSelections, listOwnedItems, saveKit } from '@/src/db/repository';
import type { KitItemRow, OwnedItem } from '@/src/types/models';
import { persistPhoto } from '@/src/lib/photos';
import { colors } from '@/src/lib/theme';

type Selection = Record<string,{selected:boolean;essential:boolean}>;

export function KitEditor({id}:{id?:string}){
 const db=useSQLiteContext();const[name,setName]=useState('');const[description,setDescription]=useState('');const[imageUri,setImageUri]=useState<string|null>(null);const[items,setItems]=useState<(OwnedItem|KitItemRow)[]>([]);const[selection,setSelection]=useState<Selection>({});const[open,setOpen]=useState<Record<string,boolean>>({});
 useEffect(()=>{(async()=>{if(id){const kit=await getKit(db,id);if(kit){setName(kit.name);setDescription(kit.description||'');setImageUri(kit.image_uri)}const rows=await getKitSelections(db,id);setItems(rows);const s:Selection={};rows.forEach(r=>s[r.id]={selected:!!r.selected,essential:!!r.is_essential});setSelection(s);}else{const rows=await listOwnedItems(db);setItems(rows);const s:Selection={};rows.forEach(r=>s[r.id]={selected:false,essential:false});setSelection(s);}})()},[db,id]);
 const grouped=useMemo(()=>Object.entries(items.reduce<Record<string,(OwnedItem|KitItemRow)[]>>((a,i)=>{(a[i.category_name||'Other']||=[]).push(i);return a},{})),[items]);
 const pick=async()=>{const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:.8});if(!r.canceled)setImageUri(persistPhoto(r.assets[0].uri,'kit'))};
 const save=async()=>{if(!name.trim())return Alert.alert('Name required');const selections=(Object.entries(selection) as [string,{selected:boolean;essential:boolean}][]).filter(([,v])=>v.selected).map(([ownedItemId,v])=>({ownedItemId,isEssential:v.essential}));await saveKit(db,{id,name,description,imageUri,selections});router.back()};
 const remove=()=>Alert.alert('Delete kit?','Existing trips will keep their old snapshot.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{if(id){await deleteKit(db,id);router.back()}}}]);
 const duplicate=async()=>{if(id){await duplicateKit(db,id);router.back()}};
 return <Screen>
   <Pressable onPress={pick}><Card style={{alignItems:'center'}}>{imageUri?<Image source={{uri:imageUri}} style={{width:'100%',height:180,borderRadius:14}}/>:<><Ionicons name="image-outline" size={38} color={colors.primary}/><Text style={[ui.cardTitle,{marginTop:8}]}>Add optional kit image</Text></>}</Card></Pressable>
   <Field label="Kit name" value={name} onChangeText={setName} placeholder="Winter camping"/><Field label="Description (optional)" value={description} onChangeText={setDescription} multiline placeholder="Cold weather setup..."/>
   <View style={ui.row}><Text style={[ui.cardTitle,{flex:1}]}>Choose owned gear</Text><Pressable onPress={()=>router.push('/items/new')}><Text style={{color:colors.primary,fontWeight:'800'}}>+ Add item</Text></Pressable></View>
   {items.length===0?<Empty icon="cube-outline" title="No owned items" body="Add some camping gear first, then return here to build your kit." action="Add owned item" onAction={()=>router.push('/items/new')}/>:grouped.map(([cat,rows])=>{const catId=rows[0].category_id;const isOpen=open[catId]??true;const count=rows.filter(i=>selection[i.id]?.selected).length;return <Card key={catId} style={{padding:0,overflow:'hidden'}}><Pressable onPress={()=>setOpen(o=>({...o,[catId]:!isOpen}))} style={{padding:14}}><View style={ui.row}><IconBadge icon={rows[0].category_icon||'cube-outline'}/><Text style={[ui.cardTitle,{flex:1}]}>{cat}</Text><Text style={ui.muted}>{count}/{rows.length}</Text><Ionicons name={isOpen?'chevron-up':'chevron-down'} size={20} color={colors.muted}/></View></Pressable>{isOpen?rows.map((item,idx)=>{const s=selection[item.id]||{selected:false,essential:false};return <View key={item.id}>{idx>0?<View style={ui.separator}/>:null}<View style={{padding:14,gap:8}}><Pressable onPress={()=>setSelection(prev=>({...prev,[item.id]:{selected:!s.selected,essential:!s.selected?s.essential:false}}))}><View style={ui.row}><Ionicons name={s.selected?'checkbox':'square-outline'} size={25} color={s.selected?colors.primary:colors.muted}/><Text style={[ui.cardTitle,{flex:1}]}>{item.name}</Text></View></Pressable>{s.selected?<Pressable onPress={()=>setSelection(prev=>({...prev,[item.id]:{...s,essential:!s.essential}}))} style={{flexDirection:'row',alignItems:'center',gap:8,marginLeft:37}}><Ionicons name={s.essential?'warning':'warning-outline'} size={20} color={s.essential?colors.warning:colors.muted}/><Text style={{color:s.essential?colors.warning:colors.muted,fontWeight:'700'}}>{s.essential?'Essential in this kit':'Mark essential in this kit'}</Text></Pressable>:null}</View></View>}) : null}</Card>})}
   <Button title={id?'Save kit':'Create kit'} icon="save-outline" onPress={save}/>{id?<><Button title="Duplicate kit" variant="secondary" icon="copy-outline" onPress={duplicate}/><Button title="Delete kit" variant="danger" icon="trash-outline" onPress={remove}/></>:null}
 </Screen>
}
