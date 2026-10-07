import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, Text } from "react-native";
import { fetchWeather, type Weather } from "@/src/lib/weather";
import { Button, Card, useUI } from "./ui";

export default function TripWeather({
  latitude,
  longitude,
}: {
  latitude: number | null;
  longitude: number | null;
}) {
  const ui = useUI();
  const [weather, setWeather] = useState<Weather | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const pending = useRef<AbortController | null>(null);
  // A new pin invalidates the old forecast. Abort its request on coordinate
  // change or unmount so a late response cannot show weather for the wrong place.
  useEffect(() => {
    setWeather(null);
    setError("");
    setLoading(false);
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [latitude, longitude]);
  const load = async () => {
    if (latitude == null || longitude == null || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    setLoading(true);
    setError("");
    setWeather(null);
    try {
      const result = await fetchWeather(latitude, longitude, controller.signal);
      if (pending.current === controller) setWeather(result);
    } catch (error) {
      if (pending.current === controller)
        setError(
          controller.signal.aborted
            ? "Weather request timed out. Please try again."
            : error instanceof Error
              ? error.message
              : "Check your connection and try again.",
        );
    } finally {
      clearTimeout(timeout);
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  };
  return (
    <Card style={{ gap: 8 }}>
      <Text style={ui.cardTitle}>Weather now</Text>
      <Text style={ui.muted}>
        {latitude == null || longitude == null
          ? "Add a map pin to check weather at this place."
          : "Current weather at the map pin."}
      </Text>
      {weather ? (
        <>
          <Text style={ui.cardTitle}>
            {weather.temperature} °C · Wind {weather.wind} km/h
          </Text>
          <Text style={ui.muted}>
            Precipitation: {weather.precipitation} mm ·{" "}
            {weather.time.replace("T", " ")} UTC
          </Text>
        </>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={ui.muted}>
          {error}
        </Text>
      ) : null}
      <Button
        title={
          loading
            ? "Loading weather..."
            : weather
              ? "Refresh weather"
              : "Load weather"
        }
        variant="secondary"
        disabled={loading || latitude == null || longitude == null}
        onPress={load}
      />
      <Pressable
        accessibilityRole="link"
        onPress={() => {
          void Linking.openURL("https://open-meteo.com/").catch(() =>
            setError("Could not open the weather provider website."),
          );
        }}
      >
        <Text style={ui.muted}>Weather data: Open-Meteo (CC BY 4.0)</Text>
      </Pressable>
    </Card>
  );
}
