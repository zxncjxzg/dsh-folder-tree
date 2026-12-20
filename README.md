# Folder Tree · dsh-folder-tree

Folders, filter tabs, and search for the DeepSeek Harness sidebar. Group workspaces and sessions without leaving the sidebar, narrow them into focused tabs, and find a conversation by name or by what you asked.

[简体中文](README.zh.md)

![Folder Tree — folders in the DSH sidebar](https://raw.githubusercontent.com/zxncjxzg/dsh-folder-tree/main/docs/folders.png)

## Install

Search for **dsh-folder-tree** in the DSH plugin market and install it, or run:

```bash
dsh plugin --profile <profile> add @zxncjxzg/dsh-folder-tree
```

Requires DeepSeek Harness `0.2.1-rc.5` or later.

## What it does

### Folders for workspaces and sessions

- Workspace folders nest up to two levels. Drag a workspace in or out, reorder and collapse folders, rename inline, and give each folder a color.
- Every workspace has its own one-level set of session folders. Sessions outside a folder stay directly under the workspace.
- Nothing changes until you create the first folder. With no folders there is no extra header, no "Ungrouped" row, and no setup prompt.
- Deleting a folder moves its workspaces or sessions back to Ungrouped instead of deleting them. The confirmation names what will move.
- Folder names, colors, order, and collapsed state persist across restarts.

### Filter tabs

![Filter tabs above the sidebar](https://raw.githubusercontent.com/zxncjxzg/dsh-folder-tree/main/docs/tabs.png)

- **All** is always one click away.
- The built-in **Colored**, **Pending**, and **Today** tabs narrow the sidebar to colored sessions, sessions waiting for you, and today's sessions.
- Add your own tabs. A tab can require a background color, a run status, a time range, a workspace, and/or a folder; a session must match every condition in the tab.
- Tab settings let you rename, hide, delete, and reorder tabs by drag or keyboard. Each tab also has a workspace scope selector.

![Tab settings](https://raw.githubusercontent.com/zxncjxzg/dsh-folder-tree/main/docs/tab-settings.png)

### Search

- Search session names, your past questions, and folder names.
- Limit a search to one workspace.
- Pick a folder result and the plugin reveals that folder in the tree.

### Session actions

- Pin and unpin, archive and unarchive, rename, fork, copy a session ID, and reveal a session in its workspace.
- Move a session to another workspace.
- Enter selection mode to delete several sessions at once.

The native workspace and session actions the sidebar already had remain available in the folder view.

### Automatic coloring

- When a run starts, a session without a color is marked with the auto-color.
- Turn this off or choose another color in **Settings → Session Navigator** (Chinese UI: **设置 → 对话导航栏**).
- The default color is `#3f9f6e`.

![Automatic coloring settings](https://raw.githubusercontent.com/zxncjxzg/dsh-folder-tree/main/docs/settings.png)

## Data and privacy

- Folder structure, colors, and preferences are stored on this machine by the plugin host at `<DSH home>/dsh-folder-tree/folders.v1.json` (default `~/.dsh/dsh-folder-tree/folders.v1.json`).
- The plugin makes no network requests and sends no data anywhere.
- Disabling or removing the plugin restores the native sidebar browser. The data file stays on disk.

## Compatibility

- Targets DeepSeek Harness `0.2.1-rc.5` and later; verified on DSH `0.3.0-rc.4`.
- The plugin replaces the native sidebar workspace browser to draw the folder tree. A DSH release that changes that browser's UI contract may need a plugin update.
- Works in the desktop and Web UI.

## Development

```bash
npm test
npm run check
```

## License

MIT
