/**
 * Tracks the open page, keeps the pinned area mounted next to its Linked References
 * (Roam re-renders that region often), and marks pinned blocks in the native list.
 */
import React from "react";
import type { Graph } from "./core/graph";
import { fill } from "./core/i18n";
import type { Lifecycle } from "./core/lifecycle";
import type { SettingsStore } from "./core/settings-store";
import type { Toaster } from "./core/toast";
import { mountReact } from "./core/dom";
import { addPin, movePin, pruneMissing, references, removePin } from "./pins";
import type { Settings } from "./settings";
import type { Strings } from "./strings";
import { PinnedArea } from "./ui/PinnedArea";

export interface PageView {
  uid: string;
  title: string;
}

export const AREA_CLASS = "rpn-area";
const ROOT = "data-rpn-root";

/**
 * The page's own Linked References. A {{query}} renders a `.rm-reference-main` too, in the page body
 * or inside the pinned area itself; taking that one for the page's made the area remount forever.
 */
function linkedReferences(article: Element): Element | null {
  return [...article.querySelectorAll(".rm-reference-main")].find((el) => !el.closest(`.${AREA_CLASS}, .roam-block-container, .rm-query`)) ?? null;
}

/** True for changes inside the pinned area. The target decides: removed nodes no longer have ancestors. */
export function isOwnMutation(record: MutationRecord): boolean {
  if (record.target instanceof Element && record.target.closest(`.${AREA_CLASS}`)) return true;
  return [...record.addedNodes, ...record.removedNodes].every((node) => node instanceof Element && node.classList.contains(AREA_CLASS));
}

/** The insertion point for the pinned area inside the main window's single-page view. */
export function findAnchor(position: "above-refs" | "below-title"): { parent: Element; before: Element | null } | null {
  const article = document.querySelector(".roam-body-main .roam-article");
  if (!article || article.querySelector(".roam-log-container, .roam-log-page")) return null;
  if (position === "below-title") {
    const title = article.querySelector(".rm-title-display");
    const holder = title?.closest(".rm-title-display-container") ?? title?.parentElement ?? null;
    if (holder?.parentElement) {
      const next = holder.nextElementSibling;
      return { parent: holder.parentElement, before: next?.classList.contains(AREA_CLASS) ? next.nextElementSibling : next };
    }
  }
  const refs = linkedReferences(article);
  if (refs?.parentElement) return { parent: refs.parentElement, before: refs };
  return { parent: article, before: null };
}

export class PinsController {
  view: PageView | null = null;
  private unmount: (() => void) | null = null;
  private mountedFor = "";
  private container: HTMLElement | null = null;

  constructor(
    readonly graph: Graph,
    readonly store: SettingsStore<Settings>,
    private readonly toaster: Toaster,
    readonly t: () => Strings,
    private readonly lifecycle: Lifecycle,
  ) {
    lifecycle.track("pinned area", () => this.unmountArea());
  }

  pins(target: string): string[] {
    return this.store.get("pins")[target] ?? [];
  }

  isPinned(target: string, uid: string): boolean {
    return this.pins(target).includes(uid);
  }

  pin(uid: string): boolean {
    const t = this.t();
    if (!this.view) {
      this.toaster.show({ message: t.noPage, intent: "warning" });
      return false;
    }
    const block = this.graph.block(uid);
    if (!block || !references(block.string, this.view.title)) {
      this.toaster.show({ message: t.notReferencing, intent: "warning" });
      return false;
    }
    this.store.set("pins", addPin(this.store.get("pins"), this.view.uid, uid));
    this.toaster.show({ message: fill(t.pinned, { page: this.view.title }), intent: "success", timeoutMs: 3000 });
    return true;
  }

  unpin(target: string, uid: string): void {
    this.store.set("pins", removePin(this.store.get("pins"), target, uid));
  }

  move(target: string, uid: string, delta: -1 | 1): void {
    this.store.set("pins", movePin(this.store.get("pins"), target, uid, delta));
  }

  /** Reads the main window's view: a single page (not a zoomed block, not the daily-notes log). */
  async refreshView(): Promise<void> {
    let next: PageView | null = null;
    try {
      const view = await window.roamAlphaAPI?.ui.mainWindow.getOpenView?.();
      if (view?.type === "outline" && view.uid && typeof view.title === "string") next = { uid: view.uid, title: view.title };
    } catch {
      next = null;
    }
    this.view = next;
    this.sync();
  }

  /** Mounts/unmounts the pinned area and marks duplicates; cheap when nothing changed. */
  sync(): void {
    const view = this.view;
    if (view) {
      const map = this.store.get("pins");
      const pruned = pruneMissing(map, this.graph, view.uid);
      if (pruned !== map) this.store.set("pins", pruned);
    }
    const pins = view ? this.pins(view.uid) : [];
    if (!view || !pins.length) {
      this.unmountArea();
      this.markDuplicates([]);
      return;
    }
    const anchor = findAnchor(this.store.get("position"));
    if (!anchor) {
      this.unmountArea();
      return;
    }
    const key = `${view.uid}|${this.store.get("position")}`;
    const inPlace = this.container?.isConnected && this.container.parentElement === anchor.parent && this.container.nextElementSibling === anchor.before;
    if (!inPlace || this.mountedFor !== key) {
      this.unmountArea();
      const container = document.createElement("div");
      container.className = AREA_CLASS;
      anchor.parent.insertBefore(container, anchor.before);
      this.container = container;
      this.mountedFor = key;
      this.unmount = mountReact(this.lifecycle, "area", container, React.createElement(PinnedArea, { controller: this, target: view }), ROOT);
    }
    this.markDuplicates(pins);
  }

  private unmountArea(): void {
    this.unmount?.();
    this.unmount = null;
    this.container = null;
    this.mountedFor = "";
  }

  /** Adds `data-rpn-pinned` to the page's Linked References that render a pinned block, not to query results. */
  markDuplicates(pins: string[]): void {
    const set = new Set(pins);
    document.querySelectorAll("[data-rpn-pinned]").forEach((el) => {
      if (!set.size || !set.has(el.getAttribute("data-rpn-pinned") ?? "")) el.removeAttribute("data-rpn-pinned");
    });
    if (!set.size) return;
    const article = document.querySelector(".roam-body-main .roam-article");
    const refs = article && linkedReferences(article);
    for (const item of refs?.querySelectorAll(".rm-reference-item") ?? []) {
      if (item.closest(".rm-reference-main") !== refs) continue; // a query inside a linked reference
      const input = item.querySelector("[id^='block-input-']");
      const uid = input?.id.slice(-9);
      if (uid && set.has(uid)) item.setAttribute("data-rpn-pinned", uid);
    }
  }

  clearMarks(): void {
    document.querySelectorAll("[data-rpn-pinned]").forEach((el) => el.removeAttribute("data-rpn-pinned"));
  }
}
