// Real-Roam E2E for Reference Pins (run: scripts/e2e/run.sh reference-pins). TEST graph only.
const SLUG = "reference-pins";
const PREFIX = "rpn";
const API = "roamReferencePins";

export async function run({ page, c, H, mediaDir }) {
  await H.openGraph(page);
  await H.lifecycleChecks(page, c, { slug: SLUG, prefix: PREFIX, apiName: API, expectedRoots: 0 });

  const target = await H.demoPage(page, { title: "Project Nimbus", plugin: "Reference Pins", demo: "pin references to the top", blocks: ["Project Nimbus is our note-sync side project."] });
  const notes = [];
  for (let i = 1; i <= 6; i++) {
    const p = await H.demoPage(page, {
      title: `Nimbus standup ${i}`,
      plugin: "Reference Pins",
      demo: "reference source",
      blocks: [i === 4 ? "Decision: [[Project Nimbus]] ships the beta on Dec 15" : `Standup ${i}: small progress on [[Project Nimbus]]`],
    });
    notes.push(Object.values(p.uids)[0]);
  }
  const decision = notes[3];
  await page.evaluate((uid) => window.roamAlphaAPI.ui.mainWindow.openPage({ page: { uid } }), target.uid);
  await H.waitFor(page, () => document.querySelectorAll(".roam-article .rm-reference-main .rm-reference-item").length >= 6, undefined, 20000);
  await page.evaluate((api) => window[api].refresh(), API);
  await page.waitForTimeout(500);

  const pinned = await page.evaluate(([api, uid]) => window[api].pin(uid), [API, decision]);
  c.check("pins a block that references the open page", pinned === true);
  const refused = await page.evaluate(([api, uid]) => window[api].pin(uid), [API, target.uids["Project Nimbus is our note-sync side project."]]);
  c.check("refuses a block that does not reference the page", refused === false);
  const placed = await H.waitFor(page, () => {
    const area = document.querySelector(".roam-article .rpn-area");
    return !!area && area.nextElementSibling?.classList.contains("rm-reference-main") && !!area.querySelector(".rm-block-main, .roam-block") && area.textContent.includes("Decision");
  }, undefined, 10000);
  c.check("pinned area sits right above Linked References with Roam's native block (AC-1)", placed);
  const marked = await page.evaluate((uid) => !!document.querySelector(`.rm-reference-main [data-rpn-pinned="${uid}"]`), decision);
  c.check("the pinned block is marked inside the native list (AC-8)", marked);
  if (mediaDir) await page.screenshot({ path: `${mediaDir}/e2e-pinned.png` });

  await page.reload({ timeout: 90000 });
  await H.ready(page);
  const persisted = await H.waitFor(page, () => !!document.querySelector(".roam-article .rpn-area") && document.querySelector(".roam-article .rpn-area").textContent.includes("Decision"), undefined, 20000);
  c.check("pins persist across reload", persisted);
  const single = await page.evaluate(() => document.querySelectorAll(".rpn-area").length);
  c.check("one pinned area after Roam re-renders (AC-4)", single === 1, single);

  // Edit through the pinned area: Roam's own block editor writes back to the original block (AC-2)
  await page.click(".rpn-area .rm-block-main .rm-block-text", { label: "edit pinned block" });
  await H.waitFor(page, () => !!document.querySelector(".rpn-area textarea.rm-block-input"), undefined, 5000);
  // End only reaches the end of the visual line in a wrapped textarea; put the caret at the end explicitly.
  await page.evaluate(() => {
    const ta = document.querySelector(".rpn-area textarea.rm-block-input");
    ta.setSelectionRange(ta.value.length, ta.value.length);
  });
  await page.keyboard.type(" (confirmed)");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1500);
  const edited = await page.evaluate((uid) => window.roamAlphaAPI.pull("[:block/string]", [":block/uid", uid])[":block/string"], decision);
  c.check("editing inside the pinned area writes to the original block (AC-2)", edited.endsWith("(confirmed)"), edited);
  await page.evaluate(([uid, s]) => window.roamAlphaAPI.data.block.update({ block: { uid, string: s.replace(" (confirmed)", "") } }), [decision, edited]);

  // Native filter semantics for the 1.1 "mute source" feature (PRD-04 FR-5): observation only.
  const filter = await page.evaluate(async (title) => {
    const api = window.roamAlphaAPI;
    const count = () => document.querySelectorAll(".roam-article .rm-reference-main .rm-ref-page-view").length;
    const before = count();
    const prior = api.ui.filters.getPageLinkedRefsFilters({ page: { title } });
    await api.ui.filters.setPageLinkedRefsFilters({ page: { title }, filters: { removes: ["Nimbus standup 1"] } });
    await new Promise((r) => setTimeout(r, 1500));
    const after = count();
    await api.ui.filters.setPageLinkedRefsFilters({ page: { title }, filters: prior ?? {} });
    return { before, after };
  }, "Project Nimbus");
  console.log(`OBSERVATION removes-by-source-page: groups ${filter.before} -> ${filter.after}`);

  await page.evaluate(() => window.roamAlphaAPI.ui.mainWindow.openDailyNotes?.());
  await page.waitForTimeout(1500);
  c.check("no pinned area in the daily-notes log (AC-9)", await page.evaluate(() => !document.querySelector(".rpn-area")));
  await page.evaluate((uid) => window.roamAlphaAPI.ui.mainWindow.openPage({ page: { uid } }), target.uid);
  await H.waitFor(page, () => !!document.querySelector(".rpn-area"), undefined, 10000);

  await H.teardownChecks(page, c, { slug: SLUG, prefix: PREFIX, apiName: API, expectedRoots: 1 }); // the pinned area is mounted on this page
}
