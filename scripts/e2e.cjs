// End-to-end happy path against a running app with an EMPTY database.
// Usage: BASE_URL=http://localhost:8000 SHOTS=/some/dir node scripts/e2e.cjs
const { chromium, devices } = require("playwright");
const assert = require("node:assert");
const BASE = process.env.BASE_URL || "http://localhost:8000";
const SHOTS = process.env.SHOTS;

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices["iPhone 13"], defaultBrowserType: undefined, colorScheme: "dark" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|ERR_INTERNET/.test(m.text()) && errors.push(m.text()));
  let dialogs = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
  const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
  const noSideScroll = async (where) =>
    assert.ok(await page.evaluate((w) => document.documentElement.scrollWidth <= w, page.viewportSize().width), `horizontal scroll on ${where}`);
  const nav = (name) => page.getByRole("navigation", { name: "Main" }).last().getByRole("link", { name }).click();
  const synced = () => page.getByRole("status").filter({ hasText: "Synced" }).first().waitFor();

  await page.goto(BASE);
  await page.getByLabel("Password").fill("test-password-1");
  await page.getByRole("button", { name: "Create password" }).click();
  await page.getByRole("button", { name: "Start workout" }).waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await noSideScroll("home");
  await shot("1-home");

  // Looking at a workout does not start it.
  await page.getByRole("button", { name: "Start workout" }).click();
  await page.getByRole("button", { name: "Start now" }).waitFor();
  await shot("1b-preview");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Start workout" }).waitFor();

  // Started by accident: one tap on the cross ends it, from any step.
  const begin = async () => { await page.getByRole("button", { name: "Start now" }).click(); await page.getByRole("heading", { name: "Warm-up" }).waitFor(); };
  await page.getByRole("button", { name: "Start workout" }).click();
  await begin();
  await shot("1c-warmup");
  await page.getByRole("button", { name: "End workout" }).click();
  await page.getByRole("button", { name: "Start workout" }).waitFor();
  assert.equal(dialogs.length, 0, "ending an empty workout must not ask");

  await page.getByRole("button", { name: "Start workout" }).click();
  await begin();
  await page.getByRole("button", { name: "Start exercises" }).click();
  await page.getByRole("img", { name: "Animation: Leg Press" }).waitFor();
  assert.ok(await page.locator("svg animate").count() > 10, "the figure moves");
  await noSideScroll("exercise");
  const fits = await page.evaluate(() => document.querySelector('[aria-label="Complete warm-up 1"]').getBoundingClientRect().bottom - [...document.querySelectorAll('nav[aria-label="Main"]')].at(-1).getBoundingClientRect().top);
  assert.ok(fits <= 0, `the Done button is ${fits}px below the fold`);
  await shot("2a-exercise");
  await page.getByLabel("Weight, warm-up 1").fill("20");
  await page.getByRole("button", { name: "Complete warm-up 1" }).click();
  await page.getByRole("button", { name: "Skip rest" }).click();

  // Offline in the gym: log, reload, nothing is lost.
  await context.setOffline(true);
  for (let i = 1; i <= 3; i++) {
    if (i === 1) await page.getByLabel("Weight, set 1").fill("42,5");
    await page.getByRole("button", { name: `Complete set ${i}`, exact: true }).click();
    if (i < 3) await page.getByRole("button", { name: "Skip rest" }).click();
  }
  await page.getByRole("timer").waitFor();
  await shot("2-workout");
  await noSideScroll("workout");
  await page.reload();
  await page.getByText("All sets done").waitFor();
  await page.getByRole("button", { name: "Show set 3" }).click();
  await page.getByRole("button", { name: "Undo set 3" }).waitFor();
  await page.getByRole("timer").waitFor();
  await page.getByRole("status").filter({ hasText: "Saved on phone" }).first().waitFor();
  await context.setOffline(false);
  await synced();

  await page.getByRole("button", { name: "Skip rest" }).click();
  await page.getByRole("button", { name: "More options" }).click();
  await shot("3a-more");
  await page.getByRole("button", { name: "Swap exercise" }).click();
  await page.getByRole("dialog").getByRole("heading", { name: "Same movement" }).or(page.getByRole("dialog").getByRole("heading", { name: "Your choices for this slot" })).first().waitFor();
  await shot("3-swap");
  await page.getByRole("button", { name: "Close" }).click();

  // With completed sets the cross asks first.
  await page.getByRole("button", { name: "End workout" }).click();
  await page.getByRole("button", { name: "Keep going" }).click();
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.getByRole("button", { name: "Finish & save" }).click();
  await page.getByText("Workout saved").waitFor();
  await synced();
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByText("Recent workouts").waitFor();
  await shot("4-home-after");

  // The program moved on to workout B, and history is on the server.
  await page.getByText("Full Body B — Pull emphasis").first().waitFor();
  let data = await page.evaluate(() => fetch("/api/bootstrap").then((r) => r.json()));
  assert.equal(data.sessions.length, 1);
  assert.equal(data.sessions[0].status, "completed");
  assert.equal(data.sessions[0].exercises[0].sets.filter((s) => s.done).length, 4);
  assert.equal(data.sessions[0].exercises[0].sets[1].weight_kg, 42.5);

  // Second time round, last weights are prefilled.
  await nav("Workout");
  await page.getByRole("button", { name: /Full Body A/ }).click();
  await begin();
  await page.getByRole("button", { name: "Start exercises" }).click();
  await page.getByRole("button", { name: "Show set 1" }).click();
  assert.equal(await page.getByLabel("Weight, set 1").inputValue(), "42.5");
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Which machine?" }).click();
  await page.getByRole("button", { name: "Add this machine" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Leg press by the window");
  await page.getByLabel("Seat", { exact: true }).fill("4");
  await page.getByRole("button", { name: "Save machine" }).click();
  await page.getByText("Leg press by the window · Seat 4").waitFor();
  await nav("Home");
  await page.getByRole("button", { name: "Discard workout" }).click();
  await page.getByRole("button", { name: "Start workout" }).waitFor();
  await synced();

  await nav("Library");
  await noSideScroll("library list");
  await page.getByLabel("Search exercises").fill("triceps rope");
  await page.getByText("Rope Triceps Pushdown").first().click();
  await page.getByRole("dialog").getByText("How to do it").waitFor();
  await shot("5-exercise");
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Search exercises").fill("");
  await page.getByRole("button", { name: "Muscle map" }).click();
  await shot("6-library");
  await noSideScroll("library");

  await nav("Plans");
  await page.getByRole("heading", { name: "Programs" }).waitFor();
  await noSideScroll("plans");
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  const firstSlot = page.getByRole("dialog").getByRole("button", { name: /^Reorder/ });
  const before = await firstSlot.first().getAttribute("aria-label");
  await firstSlot.first().focus();
  for (const key of ["Space", "ArrowDown", "Space"]) { await page.keyboard.press(key); await page.waitForTimeout(250); }
  assert.notEqual(await firstSlot.first().getAttribute("aria-label"), before, "reorder");
  await shot("7-editor");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });

  await nav("Progress");
  await page.getByText("Sets per muscle").waitFor();
  await noSideScroll("progress");
  await shot("8-progress");

  await page.goto(`${BASE}/history`);
  await page.getByText("Full Body A").first().click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Reps", { exact: true }).nth(1).fill("12");
  await page.getByRole("button", { name: "Save changes" }).click();
  await synced().catch(() => {});
  await page.waitForTimeout(1500);
  data = await page.evaluate(() => fetch("/api/bootstrap").then((r) => r.json()));
  assert.equal(data.sessions[0].exercises[0].sets[1].reps, 12);

  await page.goto(`${BASE}/settings`);
  await page.getByLabel("Theme").selectOption("light");
  await page.waitForFunction(() => !document.documentElement.classList.contains("dark"));
  await noSideScroll("settings");
  await page.goto(BASE);
  await page.getByRole("button", { name: "Start workout" }).waitFor();
  await shot("9-home-light");

  await page.setViewportSize({ width: 1280, height: 800 });
  await shot("10-desktop");

  assert.deepEqual(errors, [], "browser errors");
  console.log("E2E passed. Dialogs seen:", dialogs);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
