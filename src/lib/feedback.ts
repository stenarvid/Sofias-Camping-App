type Sound = "tap" | "success";
// A registered callback lets screens request feedback without mounting players
// or knowing whether the user has disabled sounds.
let listener: ((sound: Sound) => void) | null = null;
export function registerFeedback(next: typeof listener) {
  listener = next;
}
export function playFeedback(sound: Sound = "tap") {
  listener?.(sound);
}
