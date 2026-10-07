// Load the real weather module with a fake fetch response. This checks request
// parameters and validation without depending on the live weather service.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function load(fetch) {
  const module = { exports: {} };
  const code = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "../src/lib/weather.ts"), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  new Function("module", "exports", "fetch", code)(
    module,
    module.exports,
    fetch,
  );
  return module.exports.fetchWeather;
}

test("weather requests pinned coordinates and returns JSON conditions including zero values", async () => {
  let requested;
  const fetchWeather = load(async (url, options) => {
    requested = { url: new URL(url), options };
    return {
      ok: true,
      json: async () => ({
        current: {
          temperature_2m: 0,
          wind_speed_10m: 5,
          precipitation: 0,
          time: "2026-09-23T12:00",
        },
      }),
    };
  });
  const controller = new AbortController();
  assert.deepEqual(await fetchWeather(59, 18, controller.signal), {
    temperature: 0,
    wind: 5,
    precipitation: 0,
    time: "2026-09-23T12:00",
  });
  assert.equal(requested.url.searchParams.get("latitude"), "59");
  assert.equal(requested.url.searchParams.get("longitude"), "18");
  assert.equal(requested.url.searchParams.get("timezone"), "GMT");
  assert.equal(requested.options.signal, controller.signal);
});

test("weather rejects invalid coordinates before requesting, HTTP errors and incomplete data", async () => {
  let calls = 0;
  const invalid = load(async () => {
    calls++;
  });
  await assert.rejects(invalid(91, 18), /valid map/);
  assert.equal(calls, 0);
  await assert.rejects(
    load(async () => ({ ok: false }))(59, 18),
    /unavailable/,
  );
  for (const current of [
    null,
    {},
    { temperature_2m: null, wind_speed_10m: 1, precipitation: 0, time: "now" },
  ]) {
    await assert.rejects(
      load(async () => ({ ok: true, json: async () => ({ current }) }))(59, 18),
      /incomplete/,
    );
  }
  await assert.rejects(
    load(async () => {
      throw new Error("Offline");
    })(59, 18),
    /Offline/,
  );
});
