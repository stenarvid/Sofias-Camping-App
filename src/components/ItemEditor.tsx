import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Field, IconBadge, Screen, ui } from './ui';
import { getOwnedItem, listCategories, saveOwnedItem, deleteOwnedItem } from '@/src/db/repository';
import type { Category } from '@/src/types/models';
import { persistPhoto } from '@/src/lib/photos';
import { colors } from '@/src/lib/theme';

export function ItemEditor({ id }: { id?: string }) {
  const db = useSQLiteContext();
  const [name,setName]=useState(''); const [description,setDescription]=useState(''); const [categoryId,setCategoryId]=useState(''); const [imageUri,setImageUri]=useState<string|null>(null); const [categories,setCategories]=useState<Category[]>([]);

  useEffect(() => { (async()=>{
    const cats = await listCategories(db); setCategories(cats); if (!categoryId && cats[0]) setCategoryId(cats[0].id);
    if (id) { const item = await getOwnedItem(db,id); if(item){setName(item.name);setDescription(item.description||'');setCategoryId(item.category_id);setImageUri(item.image_uri);} }
  })(); }, [db,id]);

  const pickImage=async()=>{ const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:.8}); if(!r.canceled) setImageUri(persistPhoto(r.assets[0].uri,'gear')); };
  const save=async()=>{ if(!name.trim()) return Alert.alert('Name required','Give the item a name.'); if(!categoryId) return Alert.alert('Category required','Create or select a category.'); await saveOwnedItem(db,{id,name,description,categoryId,imageUri}); router.back(); };
  const remove=()=>Alert.alert('Delete item?','It will also disappear from kits that use it.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{if(id){await deleteOwnedItem(db,id);router.back();}}}]);

  return <Screen>
    <Pressable onPress={pickImage}><Card style={{alignItems:'center'}}>{imageUri ? <Image source={{uri:imageUri}} style={{width:'100%',height:180,borderRadius:14}}/> : <><Ionicons name="camera-outline" size={38} color={colors.primary}/><Text style={[ui.cardTitle,{marginTop:8}]}>Add optional photo</Text></>}</Card></Pressable>
    <Field label="Item name" value={name} onChangeText={setName} placeholder="Titanium cookpot" />
    <Field label="Description (optional)" value={description} onChangeText={setDescription} placeholder="750 ml pot..." multiline />
    <View style={{gap:8}}><Text style={ui.label}>Category</Text>{categories.map(c=><Pressable key={c.id} onPress={()=>setCategoryId(c.id)}><Card style={{borderColor:categoryId===c.id?colors.primary:colors.border}}><View style={ui.row}><IconBadge icon={c.icon}/><Text style={[ui.cardTitle,{flex:1}]}>{c.name}</Text>{categoryId===c.id?<Ionicons name="checkmark-circle" size={24} color={colors.primary}/>:null}</View></Card></Pressable>)}<Button title="Manage categories" variant="secondary" icon="pricetags-outline" onPress={()=>router.push('/categories')}/></View>
    <Button title={id?'Save changes':'Add owned item'} icon="save-outline" onPress={save}/>
    {id?<Button title="Delete item" variant="danger" icon="trash-outline" onPress={remove}/>:null}
  </Screen>;
}
