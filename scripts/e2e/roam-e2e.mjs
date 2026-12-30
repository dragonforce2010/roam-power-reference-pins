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
  // A loading layer covers the page for a moment after the reload.
  await H.waitFor(page, () => {
    const el = document.querySelector(".rpn-area .rm-block-main .rm-block-text");
    const r = el?.getBoundingClientRect();
    return !!r && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }, undefined, 15000);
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

  // Roam Depot PR #1579: a pinned {{query}} renders its own .rm-reference-main; the area kept remounting.
  const queries = await H.demoPage(page, { title: "Nimbus queries", plugin: "Reference Pins", demo: "pinned query", blocks: ['{{[[query]]: "Open Nimbus tasks" {and: [[TODO]] [[Project Nimbus]]}}}'] });
  const query = Object.values(queries.uids)[0];
  await page.waitForTimeout(800);
  for (const position of ["above-refs", "below-title"]) {
    await H.chooseSetting(page, SLUG, position);
    const stable = await page.evaluate(
      async ([name, target, uid]) => {
        const api = window[name];
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        if (!api.pins(target).includes(uid)) api.pin(uid);
        for (let i = 0; i < 40 && !document.querySelector(".rpn-area .rm-reference-main"); i++) await wait(100);
        const nested = !!document.querySelector(".rpn-area .rm-reference-main");
        await wait(500);
        const area = document.querySelector(".rpn-area");
        let changes = 0;
        const isArea = (n) => n instanceof Element && n.classList.contains("rpn-area");
        const observer = new MutationObserver((records) => records.forEach((r) => (changes += [...r.addedNodes, ...r.removedNodes].filter(isArea).length)));
        observer.observe(document.body, { childList: true, subtree: true });
        const article = document.querySelector(".roam-body-main .roam-article");
        for (let i = 0; i < 12; i++) {
          article.appendChild(document.createElement("i")).remove(); // any page update triggers a sync
          await api.refresh();
          await wait(200);
        }
        observer.disconnect();
        return { nested, changes, same: area !== null && document.querySelector(".rpn-area") === area };
      },
      [API, target.uid, query],
    );
    c.check(`a pinned query stays put, position ${position} (#1579)`, stable.nested && stable.changes === 0 && stable.same, stable);
    if (mediaDir) await H.lightAndDark(page, `${mediaDir}/e2e-query-${position}`);
  }
  await H.chooseSetting(page, SLUG, "above-refs");
  await page.evaluate(([name, target, uid]) => window[name].unpin(target, uid), [API, target.uid, query]);

  // Roam Depot PR #1579, follow-up: "Hide" must not touch the results of a query on the page.
  await H.chooseSetting(page, SLUG, "hide");
  const list = await page.evaluate(async (parent) => {
    const uid = window.roamAlphaAPI.util.generateUID();
    await window.roamAlphaAPI.data.block.create({ location: { "parent-uid": parent, order: "last" }, block: { uid, string: '{{[[query]]: "All Nimbus notes" {and: [[Project Nimbus]] {not: [[TODO]]}}}}' } });
    return uid;
  }, target.uid);
  const inQuery = await H.waitFor(page, (uid) => [...document.querySelectorAll(".roam-article .roam-block-container .rm-reference-main .rm-reference-item")].some((e) => !e.closest(".rpn-area") && e.querySelector(`[id$="${uid}"]`)), decision, 15000);
  await page.evaluate((api) => window[api].refresh(), API);
  await page.waitForTimeout(800);
  const shown = await page.evaluate((uid) => {
    const items = [...document.querySelectorAll(".roam-article .rm-reference-item")].filter((e) => !e.closest(".rpn-area") && e.querySelector(`[id$="${uid}"]`));
    const visible = (e) => e.getBoundingClientRect().height > 0;
    return { query: items.filter((e) => e.closest(".roam-block-container")).map(visible), refs: items.filter((e) => !e.closest(".roam-block-container")).map(visible) };
  }, decision);
  c.check("Hide removes the pinned block from Linked References but not from query results (#1579)", inQuery && shown.query.length > 0 && shown.query.every(Boolean) && shown.refs.length > 0 && !shown.refs.some(Boolean), { inQuery, ...shown });
  if (mediaDir) await H.lightAndDark(page, `${mediaDir}/e2e-hide-with-query`);
  await page.evaluate((uid) => window.roamAlphaAPI.data.block.delete({ block: { uid } }), list);
  await H.chooseSetting(page, SLUG, "mark");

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
