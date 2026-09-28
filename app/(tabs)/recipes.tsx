import { useCallback, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { listRecipes, type Recipe } from '@/src/db/recipes';
import { Button, Card, Field, Screen, Title, useUI } from '@/src/components/ui';
import { SettingsButton } from '@/src/components/SettingsButton';

export default function Recipes() {
  const db = useSQLiteContext(); const ui = useUI(); const [recipes,setRecipes] = useState<Recipe[]>([]); const [search,setSearch] = useState(''); const [error,setError] = useState('');
  const load = useCallback(async () => { try { setRecipes(await listRecipes(db)); setError(''); } catch { setError('Could not load recipes.'); } }, [db]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  return <Screen><View style={ui.row}><View style={{ flex: 1 }}><Title subtitle="Camp meals, favorite dishes and your own photos.">Recipes</Title></View><SettingsButton/></View>
    <Button title="Add / import recipe" icon="add" onPress={() => router.push('/recipes/new')}/>
    <Field label="Search recipes" value={search} onChangeText={setSearch}/>
    {error ? <Button title="Retry recipes" onPress={load}/> : null}
    {!recipes.length ? <Text style={ui.muted}>Save a recipe manually or import a website link. Mark meals you have tried and add your photos.</Text> : null}
    {recipes.filter(recipe => recipe.title.toLowerCase().includes(search.toLowerCase())).map(recipe => <Pressable key={recipe.id} accessibilityRole="button" onPress={() => router.push(`/recipes/${recipe.id}`)}><Card><View style={ui.row}>{recipe.image_uri ? <Image source={{uri:recipe.image_uri}} style={{width:68,height:68,borderRadius:12}}/> : null}<View style={{flex:1}}><Text style={ui.cardTitle}>{recipe.title}</Text><Text style={ui.muted}>{recipe.tried ? 'Tried ✓' : 'To try'}</Text></View></View></Card></Pressable>)}
  </Screen>;
}
