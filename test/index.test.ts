import { afterEach, beforeEach, describe, expect, it } from "vitest";
import extension from "../src/index";
import { fakeRoam, flush, resetDom, roamShell } from "./shared/fake-roam";

beforeEach(() => {
  resetDom();
  roamShell();
});
afterEach(() => extension.onunload());

describe("lifecycle (AC-5)", () => {
  it("registers once, writes nothing on load, and cleans up completely", async () => {
    const roam = fakeRoam();
    extension.onload(roam.args);
    extension.onload(roam.args);
    await flush();
    expect(roam.menus.blockContextMenu.size).toBe(2);
    expect(roam.commands.size).toBe(3);
    expect(document.documentElement.classList.contains("rpn-dup-mark")).toBe(true);
    expect(roam.stored.size).toBe(0);
    extension.onunload();
    expect(document.querySelectorAll(".rpn-area, style[data-rpn-style], [data-rpn-pinned]")).toHaveLength(0);
    expect([...document.documentElement.classList].filter((c) => c.startsWith("rpn-"))).toEqual([]);
    expect(roam.menus.blockContextMenu.size + roam.commands.size).toBe(0);
    expect((window as unknown as Record<string, unknown>).roamReferencePins).toBeUndefined();
  });
});
