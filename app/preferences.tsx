// Settings lives outside the bottom tabs; the stack header already supplies
// this screen title.
import Settings from "./(tabs)/settings";

export default function PreferencesScreen() {
  return <Settings showTitle={false} />;
}
