# PROJECT_MAP.md

Use this map before searching broadly. Start with the files listed for the requested task, then expand only if the local context is insufficient.

## App Entry Points

- Electron app/window setup: `electron/main.js`
- Preload API exposed to renderer: `electron/preload.js`
- IPC registration hub: `electron/ipc/index.js`
- Renderer entry/composition: `renderer/renderer.js`
- DOM structure: `renderer/index.html`
- Styles: `renderer/styles.css`

## Renderer Features

- App event wiring and drag/drop handlers: `renderer/app-events.js`
- Shared UI state: `renderer/state.js`
- DOM element references: `renderer/elements.js`
- UI helpers, status, toast, file URLs, readable errors: `renderer/ui-helpers.js`
- Selection order and checkbox state: `renderer/features/selection.js`
- Folder data reset/update after file changes: `renderer/features/folder-data.js`
- Thumbnail list rendering and search filtering: `renderer/features/library.js`
- Selected image loading and missing-file recovery: `renderer/features/image-selection.js`
- Preview rendering, crop viewport, white-background preview, Original EN text: `renderer/features/preview.js`
- Path copy/export workflow: `renderer/features/path-export.js`
- Image folder and Excel loading: `renderer/features/data-loader.js`
- Supplemental image modal and pending image list: `renderer/features/quick-save.js`

## Electron IPC

- App bootstrap: `electron/ipc/app-ipc.js`
- Folder selection and scanning: `electron/ipc/folder-ipc.js`
- Excel import: `electron/ipc/excel-ipc.js`
- Output folder and export copy: `electron/ipc/export-ipc.js`
- Image probing, crop, white fill, external viewer, supplemental save: `electron/ipc/image-ipc.js`
- Settings persistence: `electron/ipc/settings-ipc.js`

## Electron Services

- Folder scanning and image metadata: `electron/services/folder-service.js`
- Image crop, transparent-background detection, white fill: `electron/services/image-service.js`
- Export selected files to output folder: `electron/services/export-service.js`
- Supplemental image unique naming and saving: `electron/services/quick-save-service.js`
- Settings file read/write: `electron/services/settings-service.js`
- Supported image extensions: `electron/services/image-constants.js`
- Excel parsing helpers: `electron/excel-utils.js`

## Shared Utilities

- URL/path composition and export-relative paths: `shared/path-utils.js`
- Filename barcode and tag parsing: `shared/filename-utils.js`
- Crop rectangle calculation: `shared/crop-utils.js`
- Frontend ES module adapters: `shared/path-utils.mjs`, `shared/filename-utils.mjs`, `shared/crop-utils.mjs`

## Common Task Routes

- Add or change a toolbar button: start with `renderer/index.html`, `renderer/styles.css`, `renderer/elements.js`, then the related feature module.
- Change thumbnail behavior: start with `renderer/features/library.js`, `renderer/features/selection.js`, and `renderer/styles.css`.
- Change selected preview behavior: start with `renderer/features/image-selection.js`, `renderer/features/preview.js`, and `renderer/app-events.js`.
- Change crop/export behavior: start with `renderer/features/path-export.js`, `electron/services/image-service.js`, and `shared/crop-utils.js`.
- Change copied path format: start with `shared/path-utils.js`, `renderer/features/path-export.js`, and `scripts/smoke-test.js`.
- Change output folder copy behavior: start with `electron/services/export-service.js`, `electron/ipc/export-ipc.js`, and `renderer/features/path-export.js`.
- Change supplemental image workflow: start with `renderer/features/quick-save.js`, `electron/services/quick-save-service.js`, and `electron/ipc/image-ipc.js`.
- Change Excel matching or displayed product description: start with `electron/excel-utils.js`, `electron/ipc/excel-ipc.js`, `renderer/features/data-loader.js`, and `renderer/features/preview.js`.
- Change persistent settings: start with `electron/services/settings-service.js`, the relevant IPC file, and the renderer feature that reads/writes it.
- Change packaging/installers: start with `package.json` and `electron/main.js`; do not inspect `dist/` unless necessary.

## Files To Avoid Unless Explicitly Needed

- `node_modules/`
- `dist/`
- `build/`
- `.git/`
- `.local/`
- `app-assets/`
- Product images, thumbnails, installers, archives, caches, and other binary media
