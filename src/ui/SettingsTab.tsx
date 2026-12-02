import { Button } from "@blueprintjs/core";
import React from "react";
import { LANGUAGE_SETTINGS } from "../core/i18n";
import type { SettingsStore } from "../core/settings-store";
import { DUPLICATES, POSITIONS, type Settings } from "../settings";
import type { Strings } from "../strings";
import { ErrorBoundary } from "./error-boundary";
import { SettingsPanel } from "./settings-panel";

export function SettingsTab({ store, t, exportPins, importPins }: { store: SettingsStore<Settings>; t: () => Strings; exportPins: () => void; importPins: () => void }) {
  return (
    <ErrorBoundary name="Reference Pins settings">
      <SettingsPanel
        store={store}
        prefix="rpn"
        intro={t().settingsIntro}
        fields={() => {
          const s = t();
          return [
            { kind: "select", name: "position", label: s.position, options: POSITIONS.map((v) => ({ value: v, label: v === "above-refs" ? s.aboveRefs : s.belowTitle })) },
            { kind: "select", name: "duplicates", label: s.duplicates, options: DUPLICATES.map((v) => ({ value: v, label: v === "mark" ? s.mark : s.hide })) },
            {
              kind: "custom",
              label: s.exportLabel,
              render: () => (
                <span style={{ display: "inline-flex", gap: 8 }}>
                  <Button small icon="export" text={s.exportButton} onClick={exportPins} />
                  <Button small icon="import" text={s.importButton} onClick={importPins} />
                </span>
              ),
            },
            { kind: "select", name: "language", label: s.language, options: LANGUAGE_SETTINGS.map((v) => ({ value: v, label: v === "auto" ? s.langAuto : v === "en" ? "English" : "简体中文" })) },
          ];
        }}
      />
    </ErrorBoundary>
  );
}
