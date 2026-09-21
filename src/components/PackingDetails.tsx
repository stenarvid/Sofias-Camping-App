import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '@/src/lib/theme';
import { packingDescription } from '@/src/lib/packing';

export function PackingDetails({ quantity, fillPercent }: { quantity: number; fillPercent: number | null }) {
  return <View accessible accessibilityLabel={packingDescription(quantity, fillPercent)} style={{ gap: 7 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <View style={{ backgroundColor: colors.primarySoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 }}><Text style={{ color: colors.primary, fontWeight: '700' }}>Qty {quantity}</Text></View>
      {fillPercent !== null ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.yellow, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 }}><Ionicons name="water-outline" size={16} color={colors.yellowInk}/><Text style={{ color: colors.yellowInk, fontWeight: '700' }}>Fill to {fillPercent}%{quantity > 1 ? ' each' : ''}</Text></View> : null}
    </View>
    {fillPercent !== null ? <View style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.primarySoft }}><View style={{ height: '100%', width: `${fillPercent}%`, backgroundColor: colors.primary, borderRadius: 3 }}/></View> : null}
  </View>;
}
