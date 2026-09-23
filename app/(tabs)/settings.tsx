import { Alert, Pressable, Text, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Screen, Title, useUI } from '@/src/components/ui';
import { createBackup, importBackup } from '@/src/lib/backup';
import { useTheme } from '@/src/components/ThemeProvider';

export default function Settings() {
  const { colors } = useTheme();
  const ui = useUI();

  const db = useSQLiteContext();
  const exportAll = async () => {
    try { await createBackup(db); }
    catch (error) { Alert.alert('Export failed', error instanceof Error ? error.message : 'Unknown error'); }
  };
  const importAll = () => Alert.alert('Restore backup?', 'This replaces all current CampMate data on this device.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Restore', style: 'destructive', onPress: async () => {
      try { if (await importBackup(db)) Alert.alert('Restored', 'Your gear, kits, trips, journals and photos were imported.'); }
      catch (error) { Alert.alert('Import failed', error instanceof Error ? error.message : 'Unknown error'); }
    } },
  ]);
  return <Screen>
    <Title subtitle="A little housekeeping for your adventures.">Settings</Title>
    <Text style={[ui.cardTitle, { marginTop: 16 }]}>Backup & restore</Text>
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      {[
        { title: 'Export backup', body: 'Save your gear, trips, journals and photos.', icon: 'cloud-upload-outline' as const, action: exportAll },
        { title: 'Import backup', body: 'Restore everything from a saved file.', icon: 'cloud-download-outline' as const, action: importAll },
      ].map((row, index) => <Pressable key={row.title} accessibilityRole="button" onPress={row.action} style={({ pressed }) => ({ padding: 16, backgroundColor: pressed ? colors.primarySoft : colors.card, borderTopWidth: index ? 1 : 0, borderTopColor: colors.border })}>
        <View style={ui.row}><Ionicons name={row.icon} size={23} color={colors.primary}/><View style={{ flex: 1, gap: 4 }}><Text style={ui.label}>{row.title}</Text><Text style={ui.muted}>{row.body}</Text></View><Ionicons name="chevron-forward" size={17} color={colors.muted}/></View>
      </Pressable>)}
    </Card>
    <Text style={ui.muted}>Importing a backup replaces the data currently saved on this device.</Text>
    <Text style={[ui.cardTitle, { marginTop: 12 }]}>Appearance</Text>
    <Card style={{gap:6}}><View style={ui.row}><Ionicons name="color-palette-outline" size={22} color={colors.primary}/><Text style={[ui.label,{flex:1}]}>Seasonal colors</Text><Text style={[ui.muted,{textTransform:'capitalize'}]}>{season}</Text></View><Text style={ui.muted}>White winters, pink springs, green summers and amber autumns. Selected when the app starts, using your device?s month and Northern Hemisphere seasons.</Text></Card>
    <Text style={[ui.cardTitle, { marginTop: 12 }]}>About CampMate</Text>
    <Card style={{ gap: 12 }}><View style={ui.row}><Text style={[ui.label, { flex: 1 }]}>Your camping companion</Text><Ionicons name="bonfire-outline" size={21} color={colors.primary}/></View><View style={ui.separator}/><Text style={ui.muted}>Your gear and memories stay on this device. No account needed.</Text></Card>
  </Screen>;
}
