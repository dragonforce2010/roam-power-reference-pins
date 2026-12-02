/**
 * Reference Pins — Roam Depot entry point.
 */
import React from "react";
import { registerBlockMenu, registerPalette } from "./core/commands";
import { copyText, observe, onViewChange } from "./core/dom";
import { roamGraph } from "./core/graph";
import { fill, resolveLanguage } from "./core/i18n";
import { startInstance, stopInstance } from "./core/lifecycle";
import { SettingsStore } from "./core/settings-store";
import { StyleSlots } from "./core/style-slots";
import { Toaster, toastCss } from "./core/toast";
import { PinsController } from "./controller";
import { isPinMap, references, type PinMap } from "./pins";
import { SCHEMA } from "./settings";
import { STRINGS } from "./strings";
import type { OnloadArgs } from "./types";
import { settingsCss } from "./ui/settings-panel";
import { SettingsTab } from "./ui/SettingsTab";
import css from "./ui/styles.css";

export const VERSION = "1.0.0";
const INSTANCE = "__roamReferencePins";
const API_NAME = "roamReferencePins";

function onload({ extensionAPI }: OnloadArgs) {
  const lifecycle = startInstance(INSTANCE, "Reference Pins");
  const slots = new StyleSlots("rpn");
  lifecycle.track("style slots", () => slots.removeAll());
  slots.set("ui", css + toastCss("rpn") + settingsCss("rpn"));

  const store = new SettingsStore(extensionAPI, SCHEMA, "Reference Pins");
  const t = () => STRINGS[resolveLanguage(store.get("language"))];
  const graph = roamGraph();
  const toaster = new Toaster("rpn", lifecycle);
  const controller = new PinsController(graph, store, toaster, t, lifecycle);

  const root = document.documentElement;
  const applyDuplicateMode = () => {
    root.classList.toggle("rpn-dup-mark", store.get("duplicates") === "mark");
    root.classList.toggle("rpn-dup-hide", store.get("duplicates") === "hide");
  };
  applyDuplicateMode();
  lifecycle.track("root classes", () => root.classList.remove("rpn-dup-mark", "rpn-dup-hide"));
  lifecycle.track("marks", () => controller.clearMarks());

  const scheduleView = onViewChange(lifecycle, () => void controller.refreshView().then(maybeHint));
  let pending = 0;
  const body = document.querySelector(".roam-body-main") ?? document.body;
  observe(lifecycle, body, { childList: true, subtree: true }, (records) => {
    if (records.every((r) => [...r.addedNodes, ...r.removedNodes].every((n) => n instanceof Element && n.closest?.(".rpn-area")))) return;
    if (pending) return;
    pending = window.setTimeout(() => {
      pending = 0;
      controller.sync();
    }, 120);
  });
  lifecycle.track("sync timer", () => window.clearTimeout(pending));
  lifecycle.track(
    "settings listener",
    store.subscribe((key) => {
      if (key === SCHEMA.duplicates.key) applyDuplicateMode();
      if (key === SCHEMA.pins.key || key === SCHEMA.position.key) controller.sync();
    }),
  );
  void controller.refreshView();
  scheduleView();

  function maybeHint() {
    if (store.get("hinted") || Object.keys(store.get("pins")).length) return;
    if (!document.querySelector(".roam-body-main .rm-reference-main .rm-reference-item")) return;
    store.set("hinted", true);
    toaster.show({ message: t().hint, timeoutMs: 9000 });
  }

  registerBlockMenu(lifecycle, [
    {
      label: "Reference Pins: Pin to top of this page's references",
      run: (context) => void controller.pin(context["block-uid"]),
      when: (context) => !!controller.view && !controller.isPinned(controller.view.uid, context["block-uid"]) && references(context["block-string"], controller.view.title),
    },
    {
      label: "Reference Pins: Unpin",
      run: (context) => {
        if (controller.view) controller.unpin(controller.view.uid, context["block-uid"]);
      },
      when: (context) => !!controller.view && controller.isPinned(controller.view.uid, context["block-uid"]),
    },
  ]);

  const exportPins = async () => {
    if (await copyText(JSON.stringify(store.get("pins"), null, 2))) toaster.show({ message: t().exported, intent: "success" });
  };
  const importPins = async () => {
    try {
      const parsed = JSON.parse(await navigator.clipboard.readText()) as unknown;
      if (!isPinMap(parsed)) throw new Error("invalid");
      const merged: PinMap = { ...store.get("pins") };
      for (const [target, list] of Object.entries(parsed as PinMap)) merged[target] = [...new Set([...(merged[target] ?? []), ...list])];
      store.set("pins", merged);
      toaster.show({ message: fill(t().imported, { n: Object.keys(parsed as PinMap).length }), intent: "success" });
    } catch {
      toaster.show({ message: t().importInvalid, intent: "warning" });
    }
  };
  registerPalette(extensionAPI, lifecycle, [
    {
      label: "Reference Pins: Pin focused block to this page's references",
      run: () => {
        const uid = window.roamAlphaAPI?.ui.getFocusedBlock()?.["block-uid"];
        if (uid) controller.pin(uid);
      },
    },
    { label: "Reference Pins: Copy pins as JSON", run: exportPins },
    { label: "Reference Pins: Import pins from clipboard", run: importPins },
  ]);

  void extensionAPI.settings.panel?.create({
    tabTitle: "Roam Power Reference Pins",
    settings: [{ id: "rpn-panel", name: "Roam Power Reference Pins", action: { type: "reactComponent", component: () => React.createElement(SettingsTab, { store, t, exportPins: () => void exportPins(), importPins: () => void importPins() }) } }],
  });

  const publicApi = {
    version: VERSION,
    view: () => controller.view,
    pins: (target: string) => controller.pins(target),
    pin: (uid: string) => controller.pin(uid),
    unpin: (target: string, uid: string) => controller.unpin(target, uid),
    refresh: () => controller.refreshView(),
  };
  (window as unknown as Record<string, unknown>)[API_NAME] = publicApi;
  lifecycle.track("public api", () => delete (window as unknown as Record<string, unknown>)[API_NAME]);
}

function onunload() {
  stopInstance(INSTANCE);
}

export default { onload, onunload };
