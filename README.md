# CampMate

A local-first Expo camping app with:
- Owned gear inventory
- Custom categories and icons
- Reusable kits
- Per-kit essential items
- Trips with a fresh Quick Pack checklist every time
- Collapsible packing categories
- Trip journals with photos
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
