import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Lifecycle } from "../src/core/lifecycle";
import { SettingsStore } from "../src/core/settings-store";
import { Toaster } from "../src/core/toast";
import { PinsController } from "../src/controller";
import { SCHEMA } from "../src/settings";
import { STRINGS } from "../src/strings";
import { FakeGraph } from "./shared/fake-graph";
import { fakeRoam, flush, resetDom, type FakeRoam } from "./shared/fake-roam";

let g: FakeGraph;
let roam: FakeRoam;
let life: Lifecycle;
let controller: PinsController;
let target: string;
let a: string;
let b: string;

function pageDom(refUids: string[] = []) {
  document.body.innerHTML = `<div class="roam-body-main"><div class="roam-article">
    <div class="rm-title-display-container"><h1 class="rm-title-display">Project Alpha</h1></div>
    <div class="page-body">blocks</div>
    <div class="refs-parent"><div class="rm-reference-main">${refUids.map((u) => `<div class="rm-reference-item"><div id="block-input-main-window-${u}"></div></div>`).join("")}</div></div>
  </div></div>`;
}

beforeEach(async () => {
  roam = fakeRoam();
  g = new FakeGraph();
  target = g.page("Project Alpha");
  const src = g.page("Notes", ["decision: ship v2 [[Project Alpha]]", "kickoff with [[Project Alpha]] team", "unrelated"]);
  [a, b] = g.children(src).map((x) => x.uid);
  life = new Lifecycle();
  controller = new PinsController(g, new SettingsStore(roam.api, SCHEMA, "t"), new Toaster("rpn", life), () => STRINGS.en, life);
  roam.view = { type: "outline", uid: target, title: "Project Alpha" };
  pageDom([a, b]);
  await controller.refreshView();
});
afterEach(() => {
  life.dispose();
  resetDom();
});

describe("pinned area (AC-1..AC-4, AC-8, AC-9)", () => {
  it("only pins blocks that reference the open page", () => {
    const unrelated = g.children(g.pageUidByTitle("Notes")!)[2].uid;
    expect(controller.pin(unrelated)).toBe(false);
    expect(controller.pin(b)).toBe(true);
    expect(controller.pins(target)).toEqual([b]);
  });

  it("mounts above Linked References with blocks rendered by Roam, in pin order", async () => {
    await act(async () => {
      controller.pin(b);
      controller.pin(a);
      controller.sync();
      await flush();
    });
    const area = document.querySelector(".rpn-area")!;
    expect(area.nextElementSibling?.classList.contains("rm-reference-main")).toBe(true);
    expect([...area.querySelectorAll("[data-rendered-block]")].map((el) => el.getAttribute("data-rendered-block"))).toEqual([b, a]);
    expect(area.textContent).toContain("Pinned references");
  });

  it("stays a single instance and comes back after Roam re-renders the region", async () => {
    await act(async () => {
      controller.pin(a);
      controller.sync();
      controller.sync();
      await flush();
    });
    expect(document.querySelectorAll(".rpn-area")).toHaveLength(1);
    document.querySelector(".rpn-area")!.remove();
    await act(async () => {
      controller.sync();
      await flush();
    });
    expect(document.querySelectorAll(".rpn-area")).toHaveLength(1);
  });

  it("marks pinned blocks inside the native list", async () => {
    await act(async () => {
      controller.pin(a);
      controller.sync();
      await flush();
    });
    expect(document.querySelector(`[data-rpn-pinned="${a}"]`)).not.toBeNull();
    expect(document.querySelector(`[data-rpn-pinned="${b}"]`)).toBeNull();
    controller.unpin(target, a);
    controller.sync();
    expect(document.querySelectorAll("[data-rpn-pinned]")).toHaveLength(0);
  });

  it("can sit below the page title", async () => {
    controller.store.set("position", "below-title");
    await act(async () => {
      controller.pin(a);
      controller.sync();
      await flush();
    });
    expect(document.querySelector(".rpn-area")!.previousElementSibling?.classList.contains("rm-title-display-container")).toBe(true);
  });

  it("does not show in the daily-notes log or a zoomed block", async () => {
    controller.pin(a);
    roam.view = { type: "log" };
    await act(async () => {
      await controller.refreshView();
      await flush();
    });
    expect(document.querySelector(".rpn-area")).toBeNull();
    roam.view = { type: "outline", uid: a };
    await controller.refreshView();
    expect(document.querySelector(".rpn-area")).toBeNull();
  });

  it("greys out stale pins and drops deleted ones", async () => {
    controller.pin(a);
    controller.pin(b);
    await g.updateBlock(a, { string: "no longer about it" });
    await act(async () => {
      controller.sync();
      await flush();
    });
    expect(document.querySelector(".rpn-item--stale")?.textContent).toContain("No longer references this page");
    await g.deleteBlock(b);
    await act(async () => {
      controller.sync();
      await flush();
    });
    expect(controller.pins(target)).toEqual([a]);
  });

  it("unpin and move buttons work", async () => {
    controller.pin(a);
    controller.pin(b);
    await act(async () => {
      controller.sync();
      await flush();
    });
    await act(async () => {
      (document.querySelectorAll<HTMLButtonElement>("[aria-label='Move up']")[1]).click();
      await flush();
    });
    expect(controller.pins(target)).toEqual([b, a]);
    await act(async () => {
      (document.querySelectorAll<HTMLButtonElement>("[aria-label='Unpin']")[0]).click();
      await flush();
    });
    expect(controller.pins(target)).toEqual([a]);
  });

  // Roam Depot PR #1579: pinning a {{query}} block left the pinned area flashing. The rendered query holds
  // its own .rm-reference-main, which was taken for the page's Linked References.
  it("keeps the area mounted when a pinned query renders its own reference list (#1579)", async () => {
    await act(async () => {
      controller.pin(a);
      controller.sync();
      await flush();
    });
    const area = document.querySelector(".rpn-area")!;
    area.querySelector(".rpn-block")!.innerHTML = `<div class="rm-query"><div class="rm-reference-main"><div class="rm-reference-item"><div id="block-input-query-${a}"></div></div></div></div>`;
    for (let i = 0; i < 3; i++) {
      await act(async () => {
        controller.sync();
        await flush();
      });
      expect(document.querySelector(".rpn-area")).toBe(area);
    }
    expect(area.isConnected).toBe(true);
    expect(area.nextElementSibling?.classList.contains("rm-reference-main")).toBe(true);
    expect(area.querySelector("[data-rpn-pinned]")).toBeNull();
  });

  it("ignores a query in the page body when looking for Linked References (#1579)", async () => {
    document.querySelector(".page-body")!.innerHTML = `<div class="roam-block-container"><div class="rm-query"><div class="rm-reference-main"></div></div></div>`;
    await act(async () => {
      controller.pin(a);
      controller.sync();
      await flush();
    });
    expect(document.querySelector(".rpn-area")!.parentElement?.classList.contains("refs-parent")).toBe(true);
  });

  // Roam Depot PR #1579, follow-up: "Hide" also hid pinned blocks from the results of queries on the page.
  it("marks pinned blocks in Linked References only, not in query results (#1579)", async () => {
    const results = `<div class="rm-query"><div class="rm-reference-main"><div class="rm-reference-item"><div id="block-input-query-${a}"></div></div></div></div>`;
    document.querySelector(".page-body")!.innerHTML = `<div class="roam-block-container">${results}</div>`;
    const refs = document.querySelector(".refs-parent > .rm-reference-main")!;
    refs.insertAdjacentHTML("beforeend", `<div class="rm-reference-item"><div id="block-input-main-window-${b}"></div>${results}</div>`); // a linked reference that is a query
    await act(async () => {
      controller.pin(a);
      controller.sync();
      await flush();
    });
    expect([...document.querySelectorAll("[data-rpn-pinned]")]).toEqual([refs.querySelector(":scope > .rm-reference-item")]);
    expect(document.querySelector(".rm-query [data-rpn-pinned]")).toBeNull();
  });

  it("does not remount below the title on every sync (#1579)", async () => {
    controller.store.set("position", "below-title");
    await act(async () => {
      controller.pin(a);
      controller.sync();
      await flush();
    });
    const area = document.querySelector(".rpn-area");
    await act(async () => {
      controller.sync();
      await flush();
    });
    expect(document.querySelector(".rpn-area")).toBe(area);
  });
});
