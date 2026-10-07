# CampMate

CampMate is a React Native camping companion for campers who want to organize gear, pack from reusable kits and remember their trips. Built with Expo SDK 57 and TypeScript for **Applikationsutveckling (APP), SUVNET25 — Inlämning 1**.

Repository: https://github.com/stenarvid/expo-init

## Features and audience

For campers and hikers: categorized gear with quantities, fill targets and nested sub-items; reusable kits and essential items; independent packing checklists; one trip page containing a place, photos, descriptions, emojis and moods. Map pins have editable place names, stickers and colors. Themes change the app's colors and scenery. JSON backup/restore includes photos.

### Upcoming trips, Quick Pack and recipes

- **Upcoming trips:** Start a trip with a departure date/time. Choose a notification one day, one week, one calendar month before, or choose a custom time. Month offsets clamp to the last valid day (March 31 → February 28/29). Past reminder times are rejected. Trip pages also support multiple named packing reminders, such as charging a headlamp or packing medication. Existing reminders keep their explicit dates if departure changes; remove/recreate them to move them.
- **Local notifications:** grant notification permission when scheduling. Notifications open the corresponding trip. Android may also require “Alarms & reminders” permission for exact scheduling; custom builds declare SCHEDULE_EXACT_ALARM. Delivery is controlled by the device and its battery/notification settings. These are local reminders, not remote push messages. SDK 57 local notification APIs are imported through `src/lib/localNotifications.ts` to avoid the package barrel's remote-push initialization in Android Expo Go. Verify this adapter if upgrading Expo.
- **Trip flow and Quick Pack:** future trips open in Plan with an editable scheduled date and a Pack category. The trip card also offers Change date. In Pack, mark items packed/unpacked and mark important items required. Kit essentials are required too. Add a missing required item directly to a trip, even if it is not in Owned Items. Packing complete opens a review popup with checkboxes and Finished/Redo choices; Finished is disabled while required items remain unpacked. Optional omissions require explicit confirmation. Once confirmed, the categories become Journal and Packed Kit. Packed Kit keeps a read-only snapshot of packed and left-behind items; Redo packing reopens the checklist without clearing checked items. The Journal focuses on posts, with place/map and older notes behind expandable rows. End trip separately moves the trip into history.
- **Simpler navigation:** Home shows the next trip and one action for its current stage. The bottom tabs are Home, Gear, Trips and Recipes; Gear switches between Items and Kits. Settings opens from the gear button at the top of each tab. Trips is a searchable list screen. Show map opens a separate map screen with trips below it; tapping a listed trip with a pin centers and highlights that pin, while trips without pins open their details.
- **Sounds:** short locally generated tones play for tab/button actions, successful item saves and packing. Mute action sounds in Settings. They respect media volume and silent-mode behavior; notification sounds are controlled separately by the OS.
- **Recipes:** save ingredients, instructions, personal notes, a photo and a tried flag. Import an HTTPS website with Schema.org Recipe JSON-LD into an editable draft. Sites that block requests or omit structured data need manual entry. Imported text should be reviewed; add your own photo using the picker. Share text or a standalone HTML recipe file containing the photo. Retain source attribution.
- Backups include recipes/photos, departure dates and reminder descriptions/times. Device notification IDs are not reused: after restore, open the trip and enable each future reminder on the receiving device.

Gear and memories stay in local SQLite storage and app files. Maps and current weather require internet. Weather requests send the selected coordinates to Open-Meteo; the map downloads OpenStreetMap tiles through a Leaflet WebView. Photos and journal text are not sent to either service.

## Clone, install and run in Expo Go

1. Install Git and **Node.js 24 or newer** (tests use Node's built-in SQLite).
2. Install Expo Go compatible with **Expo SDK 57** on your Android device/emulator or supported iOS device. For Android emulation, install Android Studio and start a device from Device Manager.
3. Open a terminal and run:

```sh
git clone https://github.com/stenarvid/expo-init.git
cd expo-init
npm ci
npx expo start
```

4. Connect your phone to the same network. Scan the QR code using Expo Go on Android or the Camera app on iOS. For a running Android emulator, press **a** in the Expo terminal.
5. On Windows PowerShell, if scripts are blocked, use `npm.cmd ci` and `npx.cmd expo start --android`. To clear Metro's cache, use `npx.cmd expo start --clear`.
6. Add gear in **Gear → Items**, create a kit in **Gear → Kits**, then start a trip in **Trips**. Alternatively, choose **Show map**, drop a pin and add a checklist later. Tap **Load weather** inside a pinned trip to demonstrate the Web API.

No account, API key or environment file is required. Dependencies are pinned in package-lock.json. Android/iOS are the submission targets, not web. An Android bundle check does not replace the manual device rehearsal described below.

## React Native components

These components are imported from `react-native`. StyleSheet and Alert are APIs and are not counted.

| Component  | Purpose                                         | Example source                      |
| ---------- | ----------------------------------------------- | ----------------------------------- |
| View       | Screen layouts, cards and rows                  | src/components/ui.tsx               |
| Text       | Headings, labels and content                    | src/components/ui.tsx               |
| Pressable  | Buttons, checklist controls and sticker choices | src/components/PinStickerPicker.tsx |
| TextInput  | Gear names, notes and mood inputs               | src/components/ui.tsx               |
| ScrollView | Scrollable screens and theme options            | src/components/ui.tsx               |
| Image      | Gear and journal photos                         | src/components/TripMemories.tsx     |
| Modal      | Theme selection overlay                         | src/components/ThemePicker.tsx      |

## Expo SDK modules

| Module               | Purpose                                    | Example source                       |
| -------------------- | ------------------------------------------ | ------------------------------------ |
| expo-sqlite          | Persist gear, trips, posts and preferences | app/_layout.tsx, src/db/migrate.ts   |
| expo-image-picker    | Select photos for gear and posts           | src/components/TripMemories.tsx      |
| expo-file-system     | Persist photos and read/write backup files | src/lib/photos.ts, src/lib/backup.ts |
| expo-document-picker | Select a JSON backup to restore            | src/lib/backup.ts                    |
| expo-sharing         | Export a backup using native sharing       | src/lib/backup.ts                    |
| expo-status-bar      | Status bar appearance                      | app/_layout.tsx                      |
| expo-notifications   | Local trip and packing reminders           | src/lib/reminders.ts                 |
| expo-audio           | Short action feedback tones                | src/components/FeedbackProvider.tsx  |

The date/time controls use the additional external package `@react-native-community/datetimepicker`. The generated WAV assets in `assets/sounds/` contain synthesized tones, not third-party recordings.

**Expo Router is a separate requirement, not one of these modules.** Routes live in `app/`. Trip cards navigate to `/trips/<id>`; `app/trips/[id].tsx` reads that ID using `useLocalSearchParams` and loads the corresponding checklist. Item and kit editors also use route IDs.

## External module and Web API (VG)

**react-native-webview** is listed in [React Native Directory](https://reactnative.directory/package/react-native-webview/score). `src/components/JournalMap.tsx` uses it for a Leaflet map with draggable pins and messages between the map and native app. See [Expo SDK 57 WebView documentation](https://docs.expo.dev/versions/v57.0.0/sdk/webview/).

**Open-Meteo Forecast API:** `src/lib/weather.ts` fetches JSON from `https://api.open-meteo.com/v1/forecast`, supplying the pin coordinates and requesting current temperature, wind speed and precipitation. It checks HTTP status and required JSON fields. `TripWeather.tsx` displays results, loading, errors and retry, cancels stale requests and uses a 12-second timeout. Requests happen when Load/Refresh weather is pressed. Weather is current at that location, not historical weather on the trip date.

Attribution: [Open-Meteo](https://open-meteo.com/), [API documentation](https://open-meteo.com/en/docs), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Map attribution appears on the map: [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Review the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/) before distributing at scale.

## Structure and data

- `app/`: Expo Router screens and navigation.
- `src/components/`: reusable UI, editors, map, posts and weather card.
- `src/db/`: parameterized SQL, repositories and migrations.
- `src/lib/`: hierarchy, photos, themes, backup and API helpers.
- `tests/`: data integrity, screen callback and API regression checks.

Kits snapshot into trips so inventory edits do not rewrite historical checklists. Trips own their location and posts. Former standalone journals migrate into trips with their content preserved; entries are not automatically matched by name. Old notes, ratings and photos remain available. Backups include photos and support earlier formats.

## Verification

Source code uses the project-local Prettier dependency with its default settings.
Run `npm run format` to apply formatting or `npm run format:check` to check it
without changing files. No global Prettier installation is required; `npm ci`
installs the pinned version. Generated files and local tooling are excluded in
`.prettierignore`.

```sh
npm run format:check
npm run typecheck
npm test
npx expo export --platform android --output-dir .expo/submission-check --max-workers 2
```

Tests cover hierarchy, snapshots, quantities/fill targets, backups, journal migration, pin appearance, JSON weather/error handling, rapid packing taps/unsaved notes, required-item readiness, calendar reminder offsets, notification permissions/cleanup and structured recipe imports. They use real SQL in an in-memory database and controlled native mocks. They are not end-to-end device tests, and bundle compilation does not prove every native interaction works.

For the new features, rehearse on a device: schedule a custom reminder a few minutes ahead and tap the delivered notification; mark a Quick Pack item required and confirm Ready stays disabled until it is packed; check an optional item directly in the review popup; toggle action sounds; save/import a recipe and share its photo file. Restore a backup and explicitly re-enable a future reminder. Notification delivery and audible playback still require this device check.

For the project flow and explanations of the harder code, see [docs/KODFLODE.md](docs/KODFLODE.md).

## AI assistance and reflection

**OpenAI Codex** was used in this development conversation for feature implementation, UI/themes, bug diagnosis, optimization, the trip/journal merge, regression tests, documentation and submission preparation. Assistance was substantial and included generated code; the project is not presented as entirely handwritten.

Verification included TypeScript checking, automated SQLite/screen/API tests and Android bundle compilation. Earlier map interactions were checked in an Android emulator; the final feature set still needs the student's own manual rehearsal. Generated code and tests must be reviewed rather than assumed correct.

Issues addressed included unsaved notes disappearing after photo updates, rapid checkbox writes, theme changes resetting the map and preserving historical data during the merge. In the presentation, explain what you personally verified, what was difficult, what you would simplify and what you learned. The student must understand and be able to explain the submitted code; this document does not claim a personal review or presentation has already happened.

## Requirements checklist

### G

- [x] React Native, Expo and TypeScript, with at least four RN components and four Expo SDK modules.
- [x] Component/module uses and fulfilled requirements documented in README.
- [x] Expo Router navigation with parameterized screens.
- [x] Incremental Git history and a configured GitHub repository.
- [ ] Confirm public repository access and push the final submission commit.
- [x] README title, audience, description and clone-to-Expo-Go instructions.
- [ ] Upload the ZIP to the learning platform before **October 7, 2026 at 20:00**.
- [ ] Complete the oral presentation on **October 7, 2026**.

### VG

- [ ] All G requirements complete (submission and presentation remain student actions).
- [x] External module from React Native Directory: react-native-webview.
- [x] JSON Web API: Open-Meteo current weather at the pin.
- [x] AI tools, uses and verification documented above.
- [ ] Discuss AI use and personal reflection in the presentation.

## Create the submission ZIP

From Windows PowerShell:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/package-submission.ps1
```

The script creates a timestamped archive in `submission/`, includes `.git` history/config, excludes `node_modules`, local Expo caches and agent-local folders, and verifies required entries. Commit final changes before packaging; regenerate the ZIP after any edits. Check the repository while signed out, rehearse the app and upload the ZIP through the learning platform. Preparing the package does not submit the assignment.
