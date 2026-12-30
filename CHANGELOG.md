# Changelog

## 1.0.2 — 2026-12-30

- Fixed: with pinned blocks set to “hide”, they also disappeared from query results on the page. Only the page's Linked References are affected now.

## 1.0.1 — 2026-12-25

- Fixed: pinning a block with a `{{query}}` made the pinned section flash, because the query's own result list was taken for the page's Linked References.
- Fixed: with the position set to “below the title”, the section was rebuilt on every page update.

## 1.0.0 — 2026-12-01

First release.

- **Hubs drown in references.** The decision, the definition, the canonical note — buried under daily-note chatter. Pin them.
- **Native blocks.** Pinned references are rendered by Roam itself with their breadcrumb; edit them in place.
- **Always first.** The pinned section sits above Linked References (or under the title) and survives paging, filters and re-renders.
- **Tidy.** Pinned blocks are marked 📌 in the normal list (or hidden there), stale pins are greyed, deleted ones vanish.
