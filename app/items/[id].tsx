// Passing an ID tells ItemEditor to load and update an existing inventory
// item.
import { useLocalSearchParams } from "expo-router";
import { ItemEditor } from "@/src/components/ItemEditor";
export default function EditItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ItemEditor id={id} />;
}
