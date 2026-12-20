# Changelog

## 0.1.1 — 2026-12-20

- **Fix — plugin activation** — register the client module under the scoped package name `@zxncjxzg/dsh-folder-tree`. The 0.1.0 package kept the old unscoped module id, so boot failed to load it and the filter tabs and folders stayed hidden. Added a regression test that checks the registration id against the package name.

## 0.1.0 — 2026-12-20

First public release.

- **Workspace and session folders** — workspace folders nest up to two levels and every workspace has its own one-level set of session folders. Drag to sort or move, rename inline, collapse, color, and delete; deleted folders return their contents to Ungrouped.
- **Filter tabs** — built-in All, Colored, Pending, and Today tabs, plus custom tabs that combine background color, run status, time range, workspace, and folder conditions. Tab settings rename, hide, delete, and reorder tabs (drag or keyboard), and each tab has a workspace scope.
- **Search** — find session names, past questions, and folder names, optionally limited to one workspace. Folder hits reveal the folder in the tree.
- **Session actions** — pin, archive, rename, fork, copy session ID, reveal in workspace, move to another workspace, and delete several sessions from selection mode. Native workspace and session actions are preserved.
- **Automatic coloring** — when a run starts, color an uncolored session with the chosen color. Toggle and color live in Settings → Session Navigator.
- **Local-only data** — the folder document stays at `<DSH home>/dsh-folder-tree/folders.v1.json`; the plugin makes no network requests.
