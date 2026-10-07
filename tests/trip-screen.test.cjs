const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Run the actual screen callbacks with controlled asynchronous storage and hooks.
// Native rendering is stubbed; these tests cover state/data races, not appearance.
function screenHarness({
  ready = false,
  scheduledAt = null,
  sectionParam,
} = {}) {
  const slots = [];
  let cursor = 0;
  let focus;
  let alertButtons;
  let storedPacked = 0;
  let writes = 0;
  let resets = 0;
  let finishWrite;
  const item = () => ({
    id: "part",
    trip_id: "trip",
    name: "Water",
    parent_item_id: null,
    category_name: "Water",
    category_icon: "water-outline",
    is_packed: storedPacked,
    is_essential: 0,
  });
  const hooks = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots))
        slots[index] = typeof initial === "function" ? initial() : initial;
      return [
        slots[index],
        (value) => {
          slots[index] =
            typeof value === "function" ? value(slots[index]) : value;
        },
      ];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useCallback: (callback) => callback,
    useMemo: (callback) => callback(),
  };
  const jsx = (type, props) => ({ type, props });
  const repository = {
    getTrip: async () => ({
      id: "trip",
      name: "Weekend",
      status: "active",
      start_date: "2026-09-23",
      scheduled_at: scheduledAt,
      ready_at: ready ? new Date().toISOString() : null,
      journal_text: "Saved text",
      rating: 2,
    }),
    listTripItems: async () => [item()],
    listTripPhotos: async () => [],
    addTripPhoto: async () => {},
    resetTripChecklist: async () => {
      resets++;
      storedPacked = 0;
    },
    setTripItemPacked: async (_, id, packed) => {
      writes++;
      await new Promise((resolve) => {
        finishWrite = resolve;
      });
      storedPacked = packed ? 1 : 0;
    },
  };
  const mocks = {
    react: hooks,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": {
      Text: "Text",
      View: "View",
      Pressable: "Pressable",
      Image: "Image",
      Alert: {
        alert: (_, __, buttons) => {
          alertButtons = buttons;
        },
      },
      Share: {},
    },
    "expo-router": {
      useLocalSearchParams: () => ({ id: "trip", section: sectionParam }),
      useFocusEffect: (callback) => {
        focus = callback;
      },
      router: {},
    },
    "expo-sqlite": { useSQLiteContext: () => ({}) },
    "expo-image-picker": {
      launchImageLibraryAsync: async () => ({
        canceled: false,
        assets: [{ uri: "photo.jpg" }],
      }),
    },
    "@expo/vector-icons/Ionicons": { default: "Icon", __esModule: true },
    "@/src/components/ui": {
      Button: "Button",
      Card: "Card",
      Field: "Field",
      IconBadge: "IconBadge",
      Screen: "Screen",
      useUI: () => ({}),
    },
    "@/src/db/repository": repository,
    "@/src/lib/photos": { persistPhoto: (uri) => uri },
    "@/src/components/ThemeProvider": { useTheme: () => ({ colors: {} }) },
    "@/src/lib/itemTree": { roots: (items) => items, descendants: () => [] },
    "@/src/db/planning": {
      localDate: (date) => date.toISOString().slice(0, 10),
      reopenPacking: async () => {},
    },
    "@/src/components/QuickPack": { default: "QuickPack", __esModule: true },
    "@/src/components/TripSchedule": {
      default: "TripSchedule",
      __esModule: true,
    },
    "@/src/lib/feedback": { playFeedback: () => {} },
    "@/src/lib/reminders": { cancelTripReminders: async () => {} },
    "@/src/components/TripMemories": {
      default: "TripMemories",
      __esModule: true,
    },
    "@/src/components/TripKitPicker": {
      default: "TripKitPicker",
      __esModule: true,
    },
    "@/src/components/ItemTree": { ItemTree: "ItemTree" },
    "@/src/components/PackedKit": { default: "PackedKit", __esModule: true },
  };
  // Use the real shared stage rules while keeping native modules mocked.
  const stageCode = ts.transpileModule(
    fs.readFileSync(path.resolve(__dirname, "../src/lib/tripStage.ts"), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS } },
  ).outputText;
  const stageModule = { exports: {} };
  new Function("require", "module", "exports", stageCode)(
    (name) => mocks[name],
    stageModule,
    stageModule.exports,
  );
  mocks["@/src/lib/tripStage"] = stageModule.exports;
  const filename = path.resolve(__dirname, "../app/trips/[id].tsx");
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", code)(
    (name) => {
      if (!(name in mocks)) throw new Error(name);
      return mocks[name];
    },
    module,
    module.exports,
  );
  let tree;
  const render = () => {
    cursor = 0;
    tree = module.exports.default();
    return tree;
  };
  const find = (predicate) => {
    const visit = (node) => {
      if (Array.isArray(node)) return node.map(visit).find(Boolean);
      if (!node || typeof node !== "object") return null;
      if (predicate(node)) return node;
      return visit(node.props?.children);
    };
    return visit(tree);
  };
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  return {
    render,
    find,
    flush,
    focus: () => focus(),
    buttons: () => alertButtons,
    writes: () => writes,
    resets: () => resets,
    stored: () => storedPacked,
    finish: () => finishWrite(),
  };
}

test("adding a photo and resetting packing preserve unsaved trip notes", async () => {
  const h = screenHarness();
  h.render();
  h.focus();
  await h.flush();
  h.render();
  h.find(
    (node) => node.type === "Field" && node.props.label === "Notes",
  ).props.onChangeText("Unsaved memory");
  h.render();
  await h
    .find(
      (node) =>
        node.type === "Button" && node.props.title === "Add journal photo",
    )
    .props.onPress();
  await h.flush();
  h.render();
  assert.equal(
    h.find((node) => node.type === "Field").props.value,
    "Unsaved memory",
  );
  const reset = h.find(
    (node) =>
      node.type === "Pressable" &&
      node.props.children?.props?.name === "refresh-outline",
  );
  reset.props.onPress();
  await h
    .buttons()
    .find((button) => button.text === "Reset")
    .onPress();
  h.render();
  assert.equal(
    h.find((node) => node.type === "Field").props.value,
    "Unsaved memory",
  );
});

test("rapid repeated packing taps produce one write and match the saved checkbox state", async () => {
  const h = screenHarness();
  h.render();
  h.focus();
  await h.flush();
  h.render();
  const rows = h.find((node) => node.type === "ItemTree");
  const checkbox = rows.props.renderItem(rows.props.items[0]);
  const first = checkbox.props.onPress();
  const second = checkbox.props.onPress();
  assert.equal(h.writes(), 1);
  h.finish();
  await Promise.all([first, second]);
  h.render();
  const updated = h.find((node) => node.type === "ItemTree");
  assert.equal(updated.props.items[0].is_packed, h.stored());
  assert.equal(h.stored(), 1);
});

test("reset cannot overlap an in-flight packing toggle", async () => {
  const h = screenHarness();
  h.render();
  h.focus();
  await h.flush();
  h.render();
  const rows = h.find((node) => node.type === "ItemTree");
  const pending = rows.props.renderItem(rows.props.items[0]).props.onPress();
  const reset = h.find(
    (node) =>
      node.type === "Pressable" &&
      node.props.children?.props?.name === "refresh-outline",
  );
  reset.props.onPress();
  await h
    .buttons()
    .find((button) => button.text === "Reset")
    .onPress();
  assert.equal(h.resets(), 0);
  h.finish();
  await pending;
  h.render();
  assert.equal(h.stored(), 1);
  assert.equal(
    h.find((node) => node.type === "ItemTree").props.items[0].is_packed,
    1,
  );
});

test("switching Journal and Packed Kit preserves unsaved notes", async () => {
  const h = screenHarness({ ready: true });
  h.render();
  h.focus();
  await h.flush();
  h.render();
  const tab = (label) =>
    h.find(
      (node) =>
        node.props?.accessibilityRole === "tab" &&
        node.props.children?.props?.children === label,
    );
  assert.equal(tab("Journal").props.accessibilityState.selected, true);
  tab("Journal").props.onPress();
  h.render();
  h.find(
    (node) => node.type === "Field" && node.props.label === "Notes",
  ).props.onChangeText("Keep this draft");
  h.render();
  tab("Packed Kit").props.onPress();
  h.render();
  assert.equal(tab("Packed Kit").props.accessibilityState.selected, true);
  tab("Journal").props.onPress();
  h.render();
  assert.equal(
    h.find((node) => node.type === "Field" && node.props.label === "Notes")
      .props.value,
    "Keep this draft",
  );
});

test("future trips open in Plan and keep Journal hidden until packing is confirmed", async () => {
  const h = screenHarness({
    scheduledAt: new Date(Date.now() + 86400000).toISOString(),
  });
  h.render();
  h.focus();
  await h.flush();
  h.render();
  const tab = (label) =>
    h.find(
      (node) =>
        node.props?.accessibilityRole === "tab" &&
        node.props.children?.props?.children === label,
    );
  assert.equal(tab("Plan").props.accessibilityState.selected, true);
  assert.ok(!tab("Journal"));
  assert.ok(!tab("Packed Kit"));
  tab("Pack").props.onPress();
  h.render();
  assert.equal(tab("Pack").props.accessibilityState.selected, true);
  assert.equal(
    h.find((node) => node.type === "QuickPack").props.onFinished instanceof
      Function,
    true,
  );
});

test("finished packing shows Journal and Packed Kit categories instead of Plan and Pack", async () => {
  const h = screenHarness({
    ready: true,
    scheduledAt: new Date(Date.now() + 86400000).toISOString(),
  });
  h.render();
  h.focus();
  await h.flush();
  h.render();
  const tab = (label) =>
    h.find(
      (node) =>
        node.props?.accessibilityRole === "tab" &&
        node.props.children?.props?.children === label,
    );
  assert.equal(tab("Journal").props.accessibilityState.selected, true);
  assert.ok(!tab("Plan"));
  assert.ok(!tab("Pack"));
  tab("Packed Kit").props.onPress();
  h.render();
  assert.equal(tab("Packed Kit").props.accessibilityState.selected, true);
  assert.equal(
    h.find((node) => node.type === "PackedKit").props.items.length,
    1,
  );
});

test("Change date opens the editor in Journal after packing is finished", async () => {
  const h = screenHarness({ ready: true, sectionParam: "editDate" });
  h.render();
  h.focus();
  await h.flush();
  h.render();
  assert.ok(h.find((node) => node.type === "TripSchedule"));
  assert.equal(
    h.find(
      (node) =>
        node.props?.accessibilityRole === "tab" &&
        node.props.children?.props?.children === "Journal",
    ).props.accessibilityState.selected,
    true,
  );
});
