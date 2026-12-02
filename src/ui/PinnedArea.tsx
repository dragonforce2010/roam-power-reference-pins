import { Button } from "@blueprintjs/core";
import React from "react";
import { pinState } from "../pins";
import type { PageView, PinsController } from "../controller";
import { useStoreVersion } from "./settings-panel";

function RoamBlock({ uid }: { uid: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    const components = window.roamAlphaAPI?.ui.components;
    if (!el || !components) return;
    void components.renderBlock({ uid, el, "zoom-path?": true });
    return () => {
      components.unmountNode?.({ el });
    };
  }, [uid]);
  return <div className="rpn-block" ref={ref} />;
}

export function PinnedArea({ controller, target }: { controller: PinsController; target: PageView }) {
  useStoreVersion(controller.store);
  const t = controller.t();
  const pins = controller.pins(target.uid);
  const collapsed = controller.store.get("collapsed")[target.uid] === true;
  const toggle = () => controller.store.set("collapsed", { ...controller.store.get("collapsed"), [target.uid]: !collapsed });
  if (!pins.length) return null;
  return (
    <section className="rpn-section" aria-label={t.title}>
      <button type="button" className="rpn-header" aria-expanded={!collapsed} onClick={toggle}>
        <span className={`rpn-caret${collapsed ? "" : " rpn-caret--open"}`} aria-hidden="true">
          ▸
        </span>
        <span className="rpn-title">📌 {t.title}</span>
        <span className="rpn-count">{pins.length}</span>
      </button>
      {!collapsed && (
        <ol className="rpn-list">
          {pins.map((uid, index) => {
            const state = pinState(controller.graph, target.uid, uid);
            if (state === "missing") return null;
            return (
              <li key={uid} className={`rpn-item${state === "stale" ? " rpn-item--stale" : ""}`}>
                <div className="rpn-tools">
                  {state === "stale" && <span className="rpn-stale">{t.stale}</span>}
                  <span className="rpn-spacer" />
                  <Button minimal small icon="arrow-up" disabled={index === 0} title={t.up} aria-label={t.up} onClick={() => controller.move(target.uid, uid, -1)} />
                  <Button minimal small icon="arrow-down" disabled={index === pins.length - 1} title={t.down} aria-label={t.down} onClick={() => controller.move(target.uid, uid, 1)} />
                  <Button minimal small icon="add-column-right" title={t.sidebar} aria-label={t.sidebar} onClick={() => void window.roamAlphaAPI?.ui.rightSidebar.addWindow({ window: { type: "block", "block-uid": uid } })} />
                  <Button minimal small icon="pin" title={t.unpin} aria-label={t.unpin} onClick={() => controller.unpin(target.uid, uid)} />
                </div>
                <RoamBlock uid={uid} />
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
