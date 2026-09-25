import { useLocalSearchParams } from 'expo-router';
import RecipeEditor from '@/src/components/RecipeEditor';
export default function RecipeDetail() { const {id}=useLocalSearchParams<{id:string}>(); return <RecipeEditor id={id}/>; }
