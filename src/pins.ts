/**
 * Pins per target page: `{ [targetPageUid]: blockUid[] }`, in display order.
 */
import type { Graph } from "./core/graph";
import { parseRefs } from "./core/roam-syntax";

export type PinMap = Record<string, string[]>;

export const isPinMap = (value: unknown): boolean =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.values(value).every((list) => Array.isArray(list) && list.every((x) => typeof x === "string"));

export function addPin(map: PinMap, target: string, uid: string): PinMap {
  const list = map[target] ?? [];
  if (list.includes(uid)) return map;
  return { ...map, [target]: [...list, uid] };
}

export function removePin(map: PinMap, target: string, uid: string): PinMap {
  const list = (map[target] ?? []).filter((x) => x !== uid);
  const next = { ...map, [target]: list };
  if (!list.length) delete next[target];
  return next;
}

export function movePin(map: PinMap, target: string, uid: string, delta: -1 | 1): PinMap {
  const list = [...(map[target] ?? [])];
  const index = list.indexOf(uid);
  const to = index + delta;
  if (index < 0 || to < 0 || to >= list.length) return map;
  [list[index], list[to]] = [list[to], list[index]];
  return { ...map, [target]: list };
}

export type PinState = "ok" | "stale" | "missing";

/** Whether the pinned block still exists and still references the target page directly. */
export function pinState(graph: Graph, targetUid: string, uid: string): PinState {
  const block = graph.block(uid);
  if (!block) return "missing";
  const title = graph.pageTitle(targetUid);
  if (!title) return "stale";
  return parseRefs(block.string).pages.includes(title) ? "ok" : "stale";
}

/** Drops pins whose block was deleted; returns the same object when nothing changed. */
export function pruneMissing(map: PinMap, graph: Graph, target: string): PinMap {
  const list = map[target] ?? [];
  const kept = list.filter((uid) => graph.block(uid) !== null);
  if (kept.length === list.length) return map;
  const next = { ...map, [target]: kept };
  if (!kept.length) delete next[target];
  return next;
}

export function references(blockText: string, pageTitle: string): boolean {
  return parseRefs(blockText).pages.includes(pageTitle);
}
