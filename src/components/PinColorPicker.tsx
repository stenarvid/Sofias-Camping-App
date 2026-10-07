// An empty color means the pin follows the active theme instead of storing a
// fixed color.
import { Pressable, Text, View } from "react-native";
import { pinColors } from "@/src/lib/pinStickers";
import { useTheme } from "./ThemeProvider";
import { useUI } from "./ui";

export function PinColorPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const ui = useUI();
  return (
    <View style={{ gap: 8 }}>
      <Text style={ui.label}>Pin color</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {pinColors.map((option) => (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: value === option.value, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: option.value || colors.primary,
              borderWidth: 3,
              borderColor: value === option.value ? colors.text : colors.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: colors.text, fontSize: 22 }}>
              {value === option.value ? "✓" : ""}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
