// The map is a separate route, but it reuses the Trips screen in map mode so
// search and trip selection behave consistently.
import JournalScreen from "@/src/components/JournalScreen";

export default function TripMapScreen() {
  return <JournalScreen mapOnly />;
}
