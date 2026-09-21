import { useLocalSearchParams } from 'expo-router';
import { ItemEditor } from '@/src/components/ItemEditor';
export default function EditItem(){ const {id}=useLocalSearchParams<{id:string}>(); return <ItemEditor id={id}/>; }
