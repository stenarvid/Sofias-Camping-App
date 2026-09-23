# CampMate presentation — approximately 12 minutes

Use this as a rehearsal outline, not a claim that the presentation is complete.

## 0–2 minutes: purpose and working app

CampMate is for campers who want to organize their gear, prepare packing lists and remember trips. Show the running app in Expo Go. Explain that data is stored locally.

## 2–5 minutes: demonstrate one journey

1. Add a water bottle with quantity and a fill target; show a cookpot with sub-items.
2. Create a kit and mark an essential item.
3. Start a trip, open its checklist and check an item.
4. Add a map pin, place name, color and sticker to that same trip.
5. Add a post with a photo, description, emoji and mood.
6. Load current weather at the pin. Explain that this is current weather, not weather on a past trip date.

Prepare example gear before the presentation, but demonstrate at least one live edit. Keep an internet connection for the map and weather.

## 5–8 minutes: show the code

- RN components: `src/components/ui.tsx` (`View`, `Text`, `Pressable`, `TextInput`, `ScrollView`). Show `Image` in the post feed and `Modal` in the theme picker.
- Routing: `app/trips/[id].tsx` reads `id` using `useLocalSearchParams`; trip cards navigate to that ID.
- `expo-sqlite`: `app/_layout.tsx`, `src/db/migrate.ts`, `src/db/repository.ts` — provider, tables and parameterized SQL.
- `expo-image-picker`: `src/components/TripMemories.tsx` — select a photo and handle cancellation.
- `expo-file-system`: `src/lib/photos.ts` — copy the chosen photo into app storage.
- `expo-document-picker` and `expo-sharing`: `src/lib/backup.ts` — choose an import file and share an export.
- External module: `src/components/JournalMap.tsx` uses `react-native-webview`.
- Web API: `src/lib/weather.ts` uses `fetch`, checks HTTP status, reads JSON and validates it; `TripWeather.tsx` handles loading, errors, cancellation and display.

## 8–10 minutes: process and structure

Show the real Git history (`git log --oneline --reverse`). Explain the evolution from gear and kits to quantities/sub-items, the map, themes, bug fixes and unified trips. Do not claim a plan or work you did not personally do.

Explain the folders: routes in `app`, reusable UI in `src/components`, SQL in `src/db`, helpers/API/backup in `src/lib`, regression checks in `tests`.

## 10–12 minutes: reflection and AI

AI assistance from OpenAI Codex was used for implementation, refactoring, bug fixes, tests, documentation and submission preparation. Explain which suggestions you reviewed, changed and tested yourself.

Choose real examples you can explain:

- Why an inventory item and a trip snapshot are different.
- Why migrations preserve old journals rather than delete them.
- How a second checkbox tap could race with a pending write.
- Why matching trips only by name could lose or combine unrelated data.
- Why a passing test or bundle build does not prove every native interaction works.

Before presenting, answer in your own words: What was hardest? What would you simplify if starting again? What did you learn? Which code do you still need to understand?

## Final manual rehearsal checklist

- [ ] Run the app in Expo Go on your presentation device.
- [ ] Create/edit gear, sub-items and a kit; verify persistence after reopening.
- [ ] Create a trip; check packing and post a photo/mood.
- [ ] Drag a pin and change its color, sticker and place name.
- [ ] Load weather online; test its error/retry behavior offline.
- [ ] Export a backup and restore it in a test database/device.
- [ ] Open the public GitHub link signed out.
- [ ] Explain the code examples without relying on generated prose.
- [ ] Present the app and discuss AI use on October 7.
