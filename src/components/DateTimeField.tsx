import { useState } from "react";
import { Platform, View, Text } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Button, useUI } from "./ui";

// Android dismisses its native picker after a choice; iOS keeps it open until
// Done. The parent owns the selected Date so both pickers edit one value.
export function DateTimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
}) {
  const ui = useUI();
  const [mode, setMode] = useState<"date" | "time" | null>(null);
  return (
    <View style={{ gap: 8 }}>
      <Text style={ui.label}>{label}</Text>
      <Text style={ui.muted}>{value.toLocaleString()}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button
          title="Choose date"
          variant="secondary"
          onPress={() => setMode("date")}
        />
        <Button
          title="Choose time"
          variant="secondary"
          onPress={() => setMode("time")}
        />
      </View>
      {mode ? (
        <>
          <DateTimePicker
            value={value}
            mode={mode}
            onChange={(event, next) => {
              if (Platform.OS === "android") setMode(null);
              if (event.type !== "dismissed" && next) onChange(next);
            }}
          />
          {Platform.OS !== "android" ? (
            <Button title="Done" onPress={() => setMode(null)} />
          ) : null}
        </>
      ) : null}
    </View>
  );
}
