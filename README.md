# CampMate

A local-first Expo camping app with:
- Owned gear inventory
- Custom categories and icons
- Reusable kits
- Per-kit essential items
- Trips with a fresh Quick Pack checklist every time
- Collapsible packing categories
- Trip journals with photos
- Map journals with draggable pins and dated photo, emoji and mood posts
- Shareable journal text
- Full JSON backup/restore including photos

## Run

```bash
npm install
npx expo start
```

If you are copying this into an existing Expo SDK 57 project instead of using the included package.json, install:

```bash
npx expo install expo-sqlite expo-image-picker expo-file-system expo-document-picker expo-sharing
```

Then replace your `app/` folder and copy `src/` from this project.

## Notes
- Kits start empty. Some common **categories** are seeded on first launch and can be edited/deleted or supplemented with custom categories.
- A kit references Owned Items. `isEssential` belongs to the kit/item relationship, not the item itself.
- Starting a trip snapshots the kit into a brand-new unchecked checklist.
- Backup export embeds photos as base64 so they can be restored on another phone.

## Map journals

Open **Journal** from Home or the bottom tabs. Tap the map (or **Drop a pin here**), hold and drag the gold pin to your spot, then name and create the journal. Open a saved pin or journal card to browse its posts and add another photo, description, emoji and mood. These journals are independent of packing trips; existing trip notes stay in Trips.

The map uses Leaflet in `react-native-webview` on Android and iOS, with OpenStreetMap tiles and visible attribution. It works in Expo Go without a Google Maps key. Map resources need an internet connection; saved journals and posts are stored locally. The map sends only pin coordinates and journal IDs back to the app; journal photos and post text stay on the device. Review the [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/) before distributing at scale.

Run data checks with `node --test tests/sub-items.test.cjs` (Node 24 or newer).
