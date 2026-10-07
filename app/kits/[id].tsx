// KitEditor loads an existing kit when the route supplies its ID.
import { useLocalSearchParams } from "expo-router";
import { KitEditor } from "@/src/components/KitEditor";
export default function EditKit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <KitEditor id={id} />;
}
