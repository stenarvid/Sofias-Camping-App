import { makeJournalMapHtml } from "@/src/lib/journalMapHtml";
import type { Palette } from "@/src/lib/theme";
import { useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import type { Journal } from "@/src/types/models";
import { useTheme } from "@/src/components/ThemeProvider";
import { Button, useUI } from "./ui";

type Coordinate = { latitude: number; longitude: number };
type Props = {
  active?: boolean;
  journals: Journal[];
  focusTripId?: string | null;
  draft: Coordinate | null;
  draftSticker?: string;
  draftColor?: string;
  onPlace: (coordinate: Coordinate) => void;
  onOpen: (id: string) => void;
};

export default function JournalMap({
  journals,
  focusTripId = null,
  draft,
  draftSticker = "",
  draftColor = "",
  active = true,
  onPlace,
  onOpen,
}: Props) {
  const { colors } = useTheme();
  const ui = useUI();
  const styles = createStyles(colors);

  // Keep one document alive: replacing HTML on theme/data changes resets zoom and draft dragging.
  // Subsequent changes cross the WebView bridge through syncMap instead.
  const [source] = useState(() => ({
    html: makeJournalMapHtml(colors),
    baseUrl: "https://campmate.local/",
  }));
  const web = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!ready) return;
    const payload = JSON.stringify({
      palette: {
        bg: colors.bg,
        primary: colors.primary,
        warning: colors.warning,
      },
      journals: journals
        .filter(
          (journal) => journal.latitude != null && journal.longitude != null,
        )
        .map(({ id, title, latitude, longitude, pin_sticker, pin_color }) => ({
          id,
          title,
          latitude,
          longitude,
          pin_sticker,
          pin_color,
        })),
      draft,
      draftSticker,
      draftColor,
    }).replace(/</g, "\\u003c");
    web.current?.injectJavaScript(
      "window.syncMap && window.syncMap(" + payload + ");true;",
    );
  }, [journals, draft, draftSticker, draftColor, ready, colors]);
  useEffect(() => {
    if (ready && active)
      web.current?.injectJavaScript(
        "window.refreshMap && window.refreshMap();true;",
      );
  }, [ready, active]);
  useEffect(() => {
    if (ready && focusTripId)
      web.current?.injectJavaScript(
        "window.focusPin && window.focusPin(" +
          JSON.stringify(focusTripId) +
          ");true;",
      );
  }, [ready, focusTripId]);
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.container}>
        <WebView
          ref={web}
          key={attempt}
          source={source}
          originWhitelist={["*"]}
          javaScriptEnabled
          scrollEnabled={false}
          nestedScrollEnabled
          onLoadStart={() => setReady(false)}
          userAgent="CampMate/1.0 (camping journal; ReactNativeWebView)"
          onShouldStartLoadWithRequest={(request) => {
            if (
              request.url === "about:blank" ||
              request.url.startsWith("https://campmate.local/")
            )
              return true;
            if (request.url === "https://www.openstreetmap.org/copyright")
              void Linking.openURL(request.url);
            return false;
          }}
          onError={() =>
            setError("The map could not load. Check your connection and retry.")
          }
          onMessage={(event) => {
            try {
              // The WebView is a separate runtime; validate coordinates and IDs at this boundary.
              const message = JSON.parse(event.nativeEvent.data);
              if (message.type === "ready") {
                setReady(true);
                setError("");
              }
              if (message.type === "error")
                setError(
                  "The map could not load. Check your connection and retry.",
                );
              if (message.type === "tiles-error")
                setError(
                  "Map tiles are unavailable. Check your connection and retry.",
                );
              if (message.type === "tiles-ok") setError("");
              if (
                message.type === "place" &&
                Number.isFinite(message.latitude) &&
                Math.abs(message.latitude) <= 90 &&
                Number.isFinite(message.longitude) &&
                Math.abs(message.longitude) <= 180
              )
                onPlace({
                  latitude: message.latitude,
                  longitude: message.longitude,
                });
              if (
                message.type === "open" &&
                journals.some((journal) => journal.id === message.id)
              )
                onOpen(message.id);
            } catch {
              /* Ignore malformed map messages. */
            }
          }}
        />
      </View>
      {error ? (
        <View style={{ gap: 8 }}>
          <Text style={ui.muted}>{error}</Text>
          <Button
            title="Retry map"
            variant="secondary"
            onPress={() => {
              setReady(false);
              setError("");
              setAttempt((value) => value + 1);
            }}
          />
        </View>
      ) : null}
      <Button
        title="Drop a pin here"
        variant="secondary"
        icon="location-outline"
        disabled={!ready}
        onPress={() => web.current?.injectJavaScript("window.dropPin();true;")}
      />
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    container: {
      height: 260,
      borderRadius: 14,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
    },
  });
