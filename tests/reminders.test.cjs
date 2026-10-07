// Mock the native notification API to verify scheduling order and cleanup
// when database persistence or notification permission fails.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const path = require("node:path");
function harness({ granted = true, failSave = false } = {}) {
  const events = [];
  const native = {
    setNotificationHandler() {},
    AndroidImportance: { DEFAULT: 3 },
    IosAuthorizationStatus: { PROVISIONAL: 3 },
    SchedulableTriggerInputTypes: { DATE: "date" },
    setNotificationChannelAsync: async () => events.push("channel"),
    requestPermissionsAsync: async () => {
      events.push("permission");
      return { granted };
    },
    scheduleNotificationAsync: async (input) => {
      events.push(input);
      return "native-id";
    },
    cancelScheduledNotificationAsync: async (id) => events.push(["cancel", id]),
  };
  const code = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "../src/lib/reminders.ts"), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", code)(
    (name) => {
      if (name === "@/src/lib/localNotifications") return native;
      if (name === "react-native") return { Platform: { OS: "android" } };
      if (name === "./id") return { makeId: () => "reminder-id" };
      throw new Error(name);
    },
    module,
    module.exports,
  );
  const db = {
    runAsync: async (...args) => {
      if (failSave) throw new Error("DB failed");
      events.push(["save", ...args]);
    },
  };
  return { ...module.exports, events, db };
}
test("local reminder creates channel before permission and carries the trip route", async () => {
  const h = harness();
  const date = new Date(Date.now() + 60000);
  await h.addReminder(h.db, "trip1", "Pack medication", date);
  assert.equal(h.events[0], "channel");
  assert.equal(h.events[1], "permission");
  assert.equal(h.events[2].content.data.tripId, "trip1");
  assert.equal(h.events[2].trigger.date, date);
  assert.equal(h.events[3][0], "save");
});
test("denied/past reminders do not schedule and DB failure cancels the native notification", async () => {
  const denied = harness({ granted: false });
  await assert.rejects(
    denied.addReminder(
      denied.db,
      "trip1",
      "Pack",
      new Date(Date.now() + 60000),
    ),
    /disabled/,
  );
  assert.equal(denied.events.length, 2);
  const failed = harness({ failSave: true });
  await assert.rejects(
    failed.addReminder(
      failed.db,
      "trip1",
      "Pack",
      new Date(Date.now() + 60000),
    ),
    /DB failed/,
  );
  assert.deepEqual(failed.events.at(-1), ["cancel", "native-id"]);
  const past = harness();
  await assert.rejects(
    past.addReminder(past.db, "trip1", "Pack", new Date(0)),
    /future/,
  );
  assert.equal(past.events.length, 0);
});
