import { LANGUAGE_SETTINGS } from "./core/i18n";
import { def } from "./core/settings-store";
import { isPinMap, type PinMap } from "./pins";

export const POSITIONS = ["above-refs", "below-title"] as const;
export const DUPLICATES = ["mark", "hide"] as const;

const isStringMap = (v: unknown) => typeof v === "object" && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === "boolean");

export const SCHEMA = {
  pins: def.json<PinMap>("rpn-pins", {}, isPinMap),
  collapsed: def.json<Record<string, boolean>>("rpn-collapsed", {}, isStringMap),
  position: def.choice("rpn-position", "above-refs", POSITIONS),
  duplicates: def.choice("rpn-duplicates", "mark", DUPLICATES),
  hinted: def.bool("rpn-hinted", false),
  language: def.choice("rpn-language", "auto", LANGUAGE_SETTINGS),
};

export type Settings = typeof SCHEMA;
