export type Weather = {
  temperature: number;
  wind: number;
  precipitation: number;
  time: string;
};

// Open-Meteo returns JSON; the request uses UTC, Celsius and km/h explicitly.
export async function fetchWeather(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<Weather> {
  if (
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  )
    throw new Error("Choose a valid map location first.");
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,wind_speed_10m,precipitation&temperature_unit=celsius&wind_speed_unit=kmh&precipitation_unit=mm&timezone=GMT`,
    { signal },
  );
  if (!response.ok)
    throw new Error("Weather service unavailable. Please try again.");
  const data = await response.json();
  const current = data?.current;
  if (
    !current ||
    ![
      current.temperature_2m,
      current.wind_speed_10m,
      current.precipitation,
    ].every((value) => typeof value === "number" && Number.isFinite(value)) ||
    typeof current.time !== "string"
  )
    throw new Error("The weather service returned incomplete data.");
  return {
    temperature: current.temperature_2m,
    wind: current.wind_speed_10m,
    precipitation: current.precipitation,
    time: current.time,
  };
}
