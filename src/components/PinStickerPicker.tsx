// This picker uses the same sticker allowlist as database validation and map
// icon rendering.
import { Pressable, Text, View } from "react-native";
import { pinStickers } from "@/src/lib/pinStickers";
import { useTheme } from "./ThemeProvider";
import { useUI } from "./ui";

export function PinStickerPicker({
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
      <Text style={ui.label}>Pin sticker</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {pinStickers.map((sticker) => (
          <Pressable
            key={sticker.value}
            accessibilityRole="radio"
            accessibilityLabel={sticker.label}
            accessibilityState={{ checked: value === sticker.value, disabled }}
            disabled={disabled}
            onPress={() => onChange(sticker.value)}
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              borderWidth: 2,
              borderColor:
                value === sticker.value ? colors.text : colors.border,
              backgroundColor:
                value === sticker.value ? colors.bg : colors.card,
              alignItems: "center",
              justifyContent: "center",
              opacity: disabled ? 0.6 : 1,
            }}
          >
            <Text style={{ fontSize: 25 }}>{sticker.value || "📍"}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
