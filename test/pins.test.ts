import { describe, expect, it } from "vitest";
import { addPin, isPinMap, movePin, pinState, pruneMissing, removePin } from "../src/pins";
import { FakeGraph } from "./shared/fake-graph";

describe("pin map", () => {
  it("adds once, removes, reorders within bounds", () => {
    let map = addPin({}, "P", "a");
    map = addPin(map, "P", "b");
    expect(addPin(map, "P", "a")).toBe(map);
    map = movePin(map, "P", "b", -1);
    expect(map.P).toEqual(["b", "a"]);
    expect(movePin(map, "P", "b", -1)).toBe(map);
    map = removePin(removePin(map, "P", "a"), "P", "b");
    expect(map).toEqual({});
  });

  it("validates stored data", () => {
    expect(isPinMap({ P: ["a"] })).toBe(true);
    expect(isPinMap({ P: "a" })).toBe(false);
    expect(isPinMap([])).toBe(false);
  });
});

describe("pin state (AC-3, AC-7)", () => {
  it("is ok while the block references the page, stale when it stops, missing when deleted", async () => {
    const g = new FakeGraph();
    const target = g.page("Project Alpha");
    const src = g.page("Notes", ["key decision about [[Project Alpha]]", "unrelated"]);
    const [a, b] = g.children(src).map((x) => x.uid);
    expect(pinState(g, target, a)).toBe("ok");
    expect(pinState(g, target, b)).toBe("stale");
    await g.updateBlock(a, { string: "edited away" });
    expect(pinState(g, target, a)).toBe("stale");
    await g.deleteBlock(a);
    expect(pinState(g, target, a)).toBe("missing");
    expect(pruneMissing({ [target]: [a, b] }, g, target)).toEqual({ [target]: [b] });
  });
});
