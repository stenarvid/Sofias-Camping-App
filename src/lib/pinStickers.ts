// These allowlists are shared by the picker, database validation and the
// WebView icon builder. Arbitrary text must not become map icon HTML or CSS.
export const pinStickers = [
  { value: "", label: "Plain pin" },
  { value: "🌸", label: "Cherry blossom" },
  { value: "🏕️", label: "Camping" },
  { value: "🌲", label: "Forest" },
  { value: "⛰️", label: "Mountain" },
  { value: "🔥", label: "Campfire" },
  { value: "🌊", label: "Water" },
  { value: "☀️", label: "Sunshine" },
  { value: "🌙", label: "Moon" },
  { value: "⭐", label: "Star" },
  { value: "💗", label: "Heart" },
  { value: "🐾", label: "Paw prints" },
];

export function validatePinSticker(value: unknown): asserts value is string {
  if (!pinStickers.some((sticker) => sticker.value === value))
    throw new Error("Choose a pin sticker from the list.");
}

export const pinColors = [
  { value: "", label: "Theme color" },
  { value: "#E9A6BF", label: "Pink" },
  { value: "#B8A4DE", label: "Lavender" },
  { value: "#93BFA2", label: "Sage" },
  { value: "#8FBED9", label: "Blue" },
  { value: "#E8C66C", label: "Yellow" },
  { value: "#E7A382", label: "Peach" },
];

export function validatePinDetails(color: unknown, place: unknown) {
  if (!pinColors.some((option) => option.value === color))
    throw new Error("Choose a pin color from the list.");
  if (typeof place !== "string" || place.length > 160)
    throw new Error("Keep your place name under 160 characters.");
}
