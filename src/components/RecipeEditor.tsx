import { useEffect, useRef, useState } from "react";
import { Alert, Image, Share, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import * as ImagePicker from "expo-image-picker";
import {
  deleteRecipe,
  getRecipe,
  saveRecipe,
  type Recipe,
} from "@/src/db/recipes";
import { importRecipeUrl } from "@/src/lib/recipeImport";
import { persistPhoto } from "@/src/lib/photos";
import { shareRecipeFile } from "@/src/lib/recipeShare";
import { playFeedback } from "@/src/lib/feedback";
import { Button, Card, Field, Screen, Title, useUI } from "./ui";

const blank = {
  title: "",
  ingredients: "",
  instructions: "",
  notes: "",
  image_uri: null as string | null,
  source_url: null as string | null,
  tried: 0,
};
// The form keeps a local draft. Website import fills recipe text while the
// user's photo and notes stay in place until Save recipe is pressed.
export default function RecipeEditor({ id }: { id?: string }) {
  const db = useSQLiteContext();
  const ui = useUI();
  const [draft, setDraft] = useState(blank);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(!id);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    let live = true;
    if (id)
      void getRecipe(db, id)
        .then((recipe) => {
          if (!live) return;
          if (!recipe) {
            setError("Recipe no longer exists.");
            return;
          }
          setDraft(recipe);
          setUrl(recipe.source_url || "");
          setLoaded(true);
        })
        .catch(() => {
          if (live) setError("Could not load recipe.");
        });
    return () => {
      live = false;
      request.current?.abort();
    };
  }, [db, id]);
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      Alert.alert(
        "Recipe",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  // A slow website request times out and is aborted when the editor unmounts.
  const importUrl = () =>
    run(async () => {
      const controller = new AbortController();
      request.current = controller;
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const imported = await importRecipeUrl(url, controller.signal);
        setDraft((current) => ({ ...current, ...imported }));
        Alert.alert(
          "Recipe draft imported",
          "Review the text before saving. Add your own photo below.",
        );
      } finally {
        clearTimeout(timeout);
        request.current = null;
      }
    });
  const beginImport = () => {
    if (draft.title || draft.ingredients || draft.instructions)
      Alert.alert(
        "Replace recipe text?",
        "Import replaces the title, ingredients, steps and source link. Your photo and notes stay.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Import", onPress: importUrl },
        ],
      );
    else void importUrl();
  };
  const shareData = () =>
    ({
      ...draft,
      source_url: url.trim() || null,
      id: id || "draft",
      created_at: "",
      updated_at: "",
    }) as Recipe;
  if (error)
    return (
      <Screen>
        <Text style={ui.muted}>{error}</Text>
      </Screen>
    );
  if (!loaded)
    return (
      <Screen>
        <Text style={ui.muted}>Loading recipe…</Text>
      </Screen>
    );
  return (
    <Screen>
      <Title>{id ? "Your recipe" : "Add recipe"}</Title>
      <Card style={{ gap: 8 }}>
        <Field
          label="Website link (optional)"
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          editable={!busy}
        />
        <Button
          title="Import from website"
          variant="secondary"
          disabled={busy || !url.trim()}
          onPress={beginImport}
        />
        <Text style={ui.muted}>
          Some websites aren't supported. You can enter the recipe below.
        </Text>
      </Card>
      <Field
        label="Title"
        value={draft.title}
        onChangeText={(title) => setDraft({ ...draft, title })}
        maxLength={160}
        editable={!busy}
      />
      {draft.image_uri ? (
        <Image
          source={{ uri: draft.image_uri }}
          style={{ width: "100%", height: 220, borderRadius: 12 }}
        />
      ) : null}
      <Button
        title={draft.image_uri ? "Change photo" : "Add photo"}
        disabled={busy}
        variant="secondary"
        onPress={() =>
          run(async () => {
            const result = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["images"],
              quality: 0.8,
            });
            if (!result.canceled)
              setDraft((current) => ({
                ...current,
                image_uri: persistPhoto(result.assets[0].uri, "recipe"),
              }));
          })
        }
      />
      {draft.image_uri ? (
        <Button
          title="Remove photo"
          disabled={busy}
          variant="secondary"
          onPress={() => setDraft({ ...draft, image_uri: null })}
        />
      ) : null}
      <Field
        label="Ingredients (one per line)"
        value={draft.ingredients}
        onChangeText={(ingredients) => setDraft({ ...draft, ingredients })}
        multiline
        maxLength={30000}
        editable={!busy}
      />
      <Field
        label="Instructions"
        value={draft.instructions}
        onChangeText={(instructions) => setDraft({ ...draft, instructions })}
        multiline
        maxLength={50000}
        editable={!busy}
      />
      <Field
        label="My notes"
        value={draft.notes}
        onChangeText={(notes) => setDraft({ ...draft, notes })}
        multiline
        maxLength={10000}
        editable={!busy}
      />
      <View style={ui.row}>
        <Text style={[ui.label, { flex: 1 }]}>I have tried this recipe</Text>
        <Switch
          disabled={busy}
          value={!!draft.tried}
          onValueChange={(value) =>
            setDraft({ ...draft, tried: value ? 1 : 0 })
          }
        />
      </View>
      <Button
        variant="primary"
        title={busy ? "Working…" : "Save recipe"}
        disabled={busy || !draft.title.trim()}
        onPress={() =>
          run(async () => {
            await saveRecipe(db, {
              ...draft,
              id,
              source_url: url.trim() || null,
            });
            playFeedback("success");
            router.back();
          })
        }
      />
      <Button
        title="Share text"
        disabled={busy || !draft.title.trim()}
        variant="secondary"
        onPress={() =>
          run(async () => {
            await Share.share({
              message: `${draft.title}\n\n${draft.ingredients}\n\n${draft.instructions}\n\n${draft.notes}\n${url}`,
            });
          })
        }
      />
      <Button
        title="Share recipe file with photo"
        disabled={busy || !draft.title.trim()}
        variant="secondary"
        onPress={() => run(() => shareRecipeFile(shareData()))}
      />
      {id ? (
        <Button
          title="Delete recipe"
          disabled={busy}
          variant="danger"
          onPress={() =>
            Alert.alert(
              "Delete recipe?",
              "This removes it from your collection.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Delete",
                  style: "destructive",
                  onPress: () =>
                    run(async () => {
                      await deleteRecipe(db, id);
                      router.back();
                    }),
                },
              ],
            )
          }
        />
      ) : null}
    </Screen>
  );
}
