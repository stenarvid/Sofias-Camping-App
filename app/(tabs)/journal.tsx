// Keep the old Journal tab route as a redirect so links open the unified Trips
// area.
import { Redirect } from "expo-router";
export default function JournalRoute() {
  return <Redirect href="/(tabs)/trips" />;
}
