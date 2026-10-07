import { useCallback, useRef, useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as ImagePicker from "expo-image-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, Card, Empty, Field, useUI } from "@/src/components/ui";
import TripLocation from "./TripLocation";
import TripWeather from "./TripWeather";
import { PinColorPicker } from "@/src/components/PinColorPicker";
import { PinStickerPicker } from "@/src/components/PinStickerPicker";
import {
  updateJournalPlace,
  addJournalPost,
  deleteJournalPost,
  getJournal,
  listJournalPosts,
} from "@/src/db/journals";
import type { Journal, JournalPost } from "@/src/types/models";
import { persistPhoto } from "@/src/lib/photos";
import { useTheme } from "@/src/components/ThemeProvider";

const emojis = ["🏕️", "😊", "🥰", "🤩", "😌", "🥶", "😴", "🌧️", "🔥", "🌅"];

export default function TripMemories({
  section = "memories",
}: {
  section?: "plan" | "memories";
}) {
  const { colors } = useTheme();
  const ui = useUI();

  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [journal, setJournal] = useState<Journal | null>(null);
  const [posts, setPosts] = useState<JournalPost[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [composing, setComposing] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [emoji, setEmoji] = useState("🏕️");
  const [mood, setMood] = useState("");
  const [saving, setSaving] = useState(false);
  // Posts and map details reload on focus, but the unfinished post fields do
  // not. TripScreen keeps this component mounted across Plan/Journal changes.
  const savingRef = useRef(false);
  const load = useCallback(async () => {
    try {
      const [entry, feed] = await Promise.all([
        getJournal(db, id),
        listJournalPosts(db, id),
      ]);
      setJournal(entry);
      setPosts(feed);
      setLoaded(true);
      setError("");
    } catch {
      setError("Your journal could not be loaded. Please try again.");
    }
  }, [db, id]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const [editingPin, setEditingPin] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [pinSticker, setPinSticker] = useState("");
  const [pinColor, setPinColor] = useState("");
  const [placeName, setPlaceName] = useState("");
  const savePin = async () => {
    // Pin edits update the current trip's place; they do not create another journal.
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await updateJournalPlace(db, id, {
        sticker: pinSticker,
        color: pinColor,
        placeName,
      });
      setJournal((current) =>
        current
          ? {
              ...current,
              pin_sticker: pinSticker,
              pin_color: pinColor,
              place_name: placeName.trim(),
            }
          : current,
      );
      setEditingPin(false);
    } catch (error) {
      Alert.alert(
        "Could not save pin",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const clearDraft = () => {
    setImageUri(null);
    setDescription("");
    setEmoji("🏕️");
    setMood("");
    setComposing(false);
  };
  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.8,
      });
      if (!result.canceled)
        setImageUri(persistPhoto(result.assets[0].uri, "journal-post"));
    } catch {
      Alert.alert(
        "Photo unavailable",
        "Please choose another photo or check your photo access in device settings.",
      );
    }
  };
  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await addJournalPost(db, {
        journalId: id,
        imageUri,
        description,
        emoji,
        mood,
      });
      clearDraft();
      await load();
    } catch (error) {
      Alert.alert(
        "Could not save post",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const removePost = (post: JournalPost) =>
    Alert.alert(
      "Remove this post?",
      "The other posts in this journal will stay.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteJournalPost(db, post.id);
              await load();
            } catch {
              Alert.alert("Could not remove post", "Please try again.");
            }
          },
        },
      ],
    );

  if (error)
    return (
      <View style={{ gap: 12 }}>
        <Text style={ui.muted}>{error}</Text>
        <Button title="Try again" onPress={load} />
      </View>
    );
  if (!journal)
    return (
      <View style={{ gap: 12 }}>
        <Text style={ui.muted}>
          {loaded ? "This journal no longer exists." : "Loading your memories…"}
        </Text>
      </View>
    );
  return (
    <View style={{ gap: 12 }}>
      {section === "memories" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: placeOpen }}
          onPress={() => setPlaceOpen(!placeOpen)}
          style={[ui.row, { paddingVertical: 12 }]}
        >
          <Ionicons name="location-outline" size={21} color={colors.muted} />
          <Text style={[ui.cardTitle, { flex: 1 }]}>
            {journal.place_name || "Place & map"}
          </Text>
          <Ionicons
            name={placeOpen ? "chevron-up" : "chevron-down"}
            size={20}
            color={colors.muted}
          />
        </Pressable>
      ) : null}
      <View
        style={{
          display: section === "plan" || placeOpen ? "flex" : "none",
          gap: 12,
        }}
      >
        <Card
          style={{
            backgroundColor: colors.yellow,
            borderColor: colors.yellowBorder,
          }}
        >
          <View style={ui.row}>
            <Ionicons
              name="location-outline"
              size={24}
              color={colors.yellowInk}
            />
            <View style={{ flex: 1 }}>
              <Text style={ui.cardTitle}>
                {journal.place_name || "Trip location"}
              </Text>
              <Text style={ui.muted}>
                {journal.latitude != null && journal.longitude != null
                  ? `${journal.latitude.toFixed(4)}, ${journal.longitude.toFixed(4)}`
                  : "No map pin yet"}
              </Text>
            </View>
          </View>
        </Card>
        <TripLocation trip={journal} onSaved={load} />
        <TripWeather
          latitude={journal.latitude}
          longitude={journal.longitude}
        />
        <Button
          title="Edit place & pin"
          icon="location-outline"
          variant="secondary"
          disabled={saving}
          onPress={() => {
            setPinSticker(journal.pin_sticker);
            setPinColor(journal.pin_color);
            setPlaceName(journal.place_name);
            setEditingPin(true);
          }}
        />
        {editingPin ? (
          <Card style={{ gap: 12 }}>
            <Field
              label="Place name or description"
              placeholder="Trip location"
              value={placeName}
              onChangeText={setPlaceName}
              maxLength={160}
              editable={!saving}
            />
            <PinColorPicker
              value={pinColor}
              onChange={setPinColor}
              disabled={saving}
            />
            <PinStickerPicker
              value={pinSticker}
              onChange={setPinSticker}
              disabled={saving}
            />
            <Button
              title={saving ? "Saving..." : "Save pin"}
              variant="secondary"
              disabled={saving}
              onPress={savePin}
            />
            <Button
              title="Cancel"
              variant="secondary"
              disabled={saving}
              onPress={() => setEditingPin(false)}
            />
          </Card>
        ) : null}
      </View>
      <View
        style={{ display: section === "memories" ? "flex" : "none", gap: 12 }}
      >
        {!composing ? (
          <Button
            title="Add a post"
            variant="primary"
            icon="add-circle-outline"
            onPress={() => setComposing(true)}
          />
        ) : (
          <Card style={{ gap: 14 }}>
            <Text style={ui.cardTitle}>New post</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                imageUri ? "Change post photo" : "Add post photo"
              }
              disabled={saving}
              onPress={pickPhoto}
              style={{
                minHeight: 150,
                borderRadius: 10,
                backgroundColor: colors.yellow,
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={{ width: "100%", height: 220 }}
                  resizeMode="cover"
                />
              ) : (
                <View style={{ alignItems: "center", gap: 8, padding: 20 }}>
                  <Ionicons
                    name="camera-outline"
                    size={36}
                    color={colors.muted}
                  />
                  <Text style={ui.label}>Add a photo</Text>
                </View>
              )}
            </Pressable>
            {imageUri ? (
              <Button
                title="Remove photo"
                variant="secondary"
                disabled={saving}
                onPress={() => setImageUri(null)}
              />
            ) : null}
            <Field
              label="A short description"
              placeholder="Our first evening by the lake…"
              value={description}
              onChangeText={setDescription}
              multiline
              maxLength={1000}
              editable={!saving}
            />
            <Text style={ui.label}>Pick an emoji</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {emojis.map((value) => (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityLabel={`Choose ${value}`}
                  accessibilityState={{ selected: emoji === value }}
                  disabled={saving}
                  onPress={() => setEmoji(value)}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    borderWidth: 2,
                    borderColor: emoji === value ? colors.text : "transparent",
                    backgroundColor: emoji === value ? colors.bg : colors.bg,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 26 }}>{value}</Text>
                </Pressable>
              ))}
            </View>
            <Field
              label="Or type your own emoji"
              value={emoji}
              onChangeText={setEmoji}
              maxLength={32}
              editable={!saving}
            />
            <Field
              label="My mood right now"
              placeholder="Peaceful, a little tired, very happy."
              value={mood}
              onChangeText={setMood}
              maxLength={160}
              multiline
              editable={!saving}
            />
            <Button
              title={saving ? "Saving…" : "Save post"}
              variant="primary"
              icon="heart-outline"
              disabled={
                saving || (!description.trim() && !imageUri && !mood.trim())
              }
              onPress={save}
            />
            <Button
              title="Cancel"
              variant="secondary"
              disabled={saving}
              onPress={clearDraft}
            />
          </Card>
        )}
        <Text style={[ui.cardTitle, { marginTop: 8 }]}>Posts</Text>
        {!posts.length ? (
          <Empty
            icon="images-outline"
            title="No posts yet"
            body="Add a photo or note."
          />
        ) : (
          posts.map((post) => (
            <Card key={post.id} style={{ padding: 0, overflow: "hidden" }}>
              {post.image_uri ? (
                <Image
                  source={{ uri: post.image_uri }}
                  style={{ width: "100%", height: 240 }}
                  resizeMode="cover"
                  accessibilityLabel={post.description || "Journal photo"}
                />
              ) : null}
              <View style={{ padding: 16, gap: 12 }}>
                <View style={ui.row}>
                  <Text style={{ fontSize: 32 }}>{post.emoji}</Text>
                  <Text style={[ui.muted, { flex: 1 }]}>
                    {new Date(post.created_at).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove post"
                    onPress={() => removePost(post)}
                    style={{ padding: 12 }}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={19}
                      color={colors.muted}
                    />
                  </Pressable>
                </View>
                {post.description ? (
                  <Text
                    style={{ color: colors.text, fontSize: 16, lineHeight: 24 }}
                  >
                    {post.description}
                  </Text>
                ) : null}
                {post.mood ? (
                  <View
                    style={{
                      backgroundColor: colors.yellow,
                      padding: 12,
                      borderRadius: 14,
                      gap: 4,
                    }}
                  >
                    <Text
                      style={{
                        color: colors.yellowInk,
                        fontSize: 12,
                        fontWeight: "800",
                      }}
                    >
                      MY MOOD
                    </Text>
                    <Text style={{ color: colors.text, lineHeight: 21 }}>
                      {post.mood}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Card>
          ))
        )}
      </View>
    </View>
  );
}
