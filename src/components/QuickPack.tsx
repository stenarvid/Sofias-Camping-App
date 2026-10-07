import { useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import type { TripItem } from "@/src/types/models";
import {
  addRequiredItem,
  markTripReady,
  setImportant,
} from "@/src/db/planning";
import { playFeedback } from "@/src/lib/feedback";
import { useTheme } from "./ThemeProvider";
import { Button, Card, Field, useUI } from "./ui";
import { PackingDetails } from "./PackingDetails";

export default function QuickPack({
  tripId,
  items,
  toggle,
  onSaved,
  onFinished,
  saving,
}: {
  tripId: string;
  items: TripItem[];
  toggle: (item: TripItem) => Promise<void>;
  onSaved: () => Promise<void>;
  onFinished: () => void;
  saving: boolean;
}) {
  const db = useSQLiteContext();
  const ui = useUI();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<"pack" | "review" | null>(null);
  const [index, setIndex] = useState(0);
  const [requiredName, setRequiredName] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [addingRequired, setAddingRequired] = useState(false);
  const [reviewIds, setReviewIds] = useState<string[]>([]);
  const blocked = busy || saving;
  const missing = items.filter((item) => !item.is_packed);
  const required = missing.filter((item) => item.is_essential);
  const current = items[index];
  // The ref closes the gap before the disabled button rerenders after a tap.
  // It covers both checklist writes and the final readiness confirmation.
  const run = async (action: () => Promise<void>) => {
    if (lock.current || saving) return;
    lock.current = true;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      Alert.alert(
        "Packing",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  // Keep items visible in the review after they are checked, so the user can
  // correct an accidental tap without reopening the full checklist.
  const review = () => {
    setReviewIds(missing.map((item) => item.id));
    setMode("review");
  };
  return (
    <>
      <Card style={{ gap: 8 }}>
        <Text style={ui.cardTitle}>Quick Pack</Text>
        <Button
          title="Open Quick Pack"
          disabled={!items.length || blocked}
          onPress={() => {
            setIndex(0);
            setMode("pack");
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: addingRequired }}
          onPress={() => setAddingRequired(!addingRequired)}
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ color: colors.text, fontWeight: "600" }}>
            {addingRequired ? "Cancel adding item" : "+ Add a required item"}
          </Text>
        </Pressable>
        {addingRequired ? (
          <>
            <Field
              label="Required item"
              placeholder="Add required item, e.g. medication"
              value={requiredName}
              onChangeText={setRequiredName}
              maxLength={120}
            />
            <Button
              title="Add required item"
              variant="secondary"
              disabled={!requiredName.trim() || blocked}
              onPress={() =>
                run(async () => {
                  await addRequiredItem(db, tripId, requiredName);
                  setRequiredName("");
                  setAddingRequired(false);
                  await onSaved();
                })
              }
            />
          </>
        ) : null}
        <Button
          title="Packing complete"
          variant="primary"
          disabled={blocked}
          onPress={review}
        />
      </Card>
      <Modal
        visible={mode !== null}
        animationType="slide"
        onRequestClose={() => {
          if (!blocked) setMode(null);
        }}
      >
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.bg }}
          contentContainerStyle={{
            padding: 20,
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 20,
            gap: 14,
          }}
        >
          <Text style={ui.title}>
            {mode === "pack" ? "Quick Pack" : "Packing complete?"}
          </Text>
          {mode === "pack" && current ? (
            <Card style={{ gap: 12 }}>
              <Text style={ui.muted}>
                {index + 1} / {items.length} · {current.category_name}
              </Text>
              <Text style={ui.title}>{current.name}</Text>
              <PackingDetails
                quantity={current.quantity}
                fillPercent={current.fill_percent}
              />
              <Text style={ui.label}>
                {current.is_packed ? "Packed ✓" : "Not packed yet"}
              </Text>
              <Button
                title={current.is_packed ? "Mark unpacked" : "Packed!"}
                variant="primary"
                disabled={blocked}
                onPress={() => run(() => toggle(current))}
              />
              <Button
                title={
                  current.is_essential
                    ? "Required item — make optional"
                    : "Mark as important / required"
                }
                variant="secondary"
                disabled={blocked}
                onPress={() =>
                  run(async () => {
                    await setImportant(
                      db,
                      tripId,
                      current.id,
                      !current.is_essential,
                    );
                    await onSaved();
                  })
                }
              />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  title="Previous"
                  disabled={index === 0 || blocked}
                  onPress={() => setIndex(index - 1)}
                />
                <Button
                  title={
                    index + 1 < items.length
                      ? "Next / not yet"
                      : "Review packing"
                  }
                  disabled={blocked}
                  onPress={() =>
                    index + 1 < items.length ? setIndex(index + 1) : review()
                  }
                />
              </View>
            </Card>
          ) : null}
          {mode === "review" ? (
            <>
              <Text style={ui.muted}>
                {missing.length
                  ? `${missing.length} item(s) still unpacked. Check them off here. Optional items can be left behind.`
                  : "Everything is packed. Confirm to open your journal."}
              </Text>
              {items
                .filter(
                  (item) => reviewIds.includes(item.id) || !item.is_packed,
                )
                .map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{
                      checked: !!item.is_packed,
                      disabled: blocked,
                    }}
                    disabled={blocked}
                    onPress={() => run(() => toggle(item))}
                  >
                    <Card>
                      <Text style={ui.label}>
                        {item.is_packed ? "✓" : "□"} {item.name}
                        {item.is_essential ? " — Required" : ""}
                      </Text>
                      <PackingDetails
                        quantity={item.quantity}
                        fillPercent={item.fill_percent}
                      />
                    </Card>
                  </Pressable>
                ))}
              {required.length ? (
                <Text style={ui.label}>
                  Ready is locked until these required items are packed:{" "}
                  {required.map((item) => item.name).join(", ")}.
                </Text>
              ) : null}
              <Button
                title={
                  required.length ? "Pack required items first" : "Finished"
                }
                variant="primary"
                disabled={blocked || required.length > 0}
                onPress={() =>
                  run(async () => {
                    await markTripReady(db, tripId);
                    playFeedback("success");
                    await onSaved();
                    setMode(null);
                    onFinished();
                  })
                }
              />
              <Button
                title="Redo"
                variant="secondary"
                disabled={blocked}
                onPress={() => {
                  setIndex(0);
                  setMode(items.length ? "pack" : null);
                }}
              />
            </>
          ) : null}
          <Button
            title="Back to checklist"
            variant="secondary"
            disabled={blocked}
            onPress={() => setMode(null)}
          />
        </ScrollView>
      </Modal>
    </>
  );
}
