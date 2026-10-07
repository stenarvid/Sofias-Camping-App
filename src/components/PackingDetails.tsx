// Quantity and fill target are shown together wherever gear appears, including
// historical checklists.
import { Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "@/src/components/ThemeProvider";
import { packingDescription } from "@/src/lib/packing";

export function PackingDetails({
  quantity,
  fillPercent,
}: {
  quantity: number;
  fillPercent: number | null;
}) {
  const { colors } = useTheme();

  return (
    <View
      accessible
      accessibilityLabel={packingDescription(quantity, fillPercent)}
      style={{ gap: 7 }}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <View
          style={{
            backgroundColor: colors.bg,
            borderRadius: 6,
            paddingHorizontal: 10,
            paddingVertical: 3,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: "600", fontSize: 12 }}>
            Qty {quantity}
          </Text>
        </View>
        {fillPercent !== null ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              backgroundColor: colors.yellow,
              borderRadius: 6,
              paddingHorizontal: 10,
              paddingVertical: 3,
            }}
          >
            <Ionicons name="water-outline" size={16} color={colors.yellowInk} />
            <Text
              style={{
                color: colors.yellowInk,
                fontWeight: "600",
                fontSize: 12,
              }}
            >
              Fill to {fillPercent}%{quantity > 1 ? " each" : ""}
            </Text>
          </View>
        ) : null}
      </View>
      {fillPercent !== null ? (
        <View
          style={{
            height: 6,
            borderRadius: 3,
            overflow: "hidden",
            backgroundColor: colors.bg,
          }}
        >
          <View
            style={{
              height: "100%",
              width: `${fillPercent}%`,
              backgroundColor: colors.muted,
              borderRadius: 3,
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
