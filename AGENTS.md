# AGENTS.md

## Project Scope

This is an Electron desktop app for browsing folder images, cropping/exporting selected images, copying image paths, importing product description Excel data, and adding supplemental images.

## Work Style

- Keep context small. Spend tokens on the requested feature, not on repo-wide discovery.
- Do not scan the whole repo unless necessary.
- Before reading or editing code, briefly state which files will be inspected and why.
- Use `PROJECT_MAP.md` first to locate likely files for the requested task.
- First inspect only files related to the requested feature.
- Start with 3-6 likely files. Expand only when the local context is insufficient.
- Prefer small targeted patches.
- Preserve existing behavior unless the user explicitly asks to change it.
- Do not refactor unrelated files during feature work.
- Do not touch build output or packaged artifacts unless the task is specifically about packaging.

## Ignore During Normal Work

Do not inspect these unless the task is specifically about packaging, dependencies, or assets:

- `node_modules/`
- `dist/`
- `build/`
- `.git/`
- `.local/`
- packaged installers
- cache files

Do not read image resources, product photos, generated thumbnails, sample assets, or binary media unless the user explicitly asks about that exact asset. Do not open image files just to understand code behavior. Prefer reasoning from filenames, metadata, or code paths instead.

## Verification

For normal code changes, prefer:

```bash
npm run test:smoke
```

For frontend/module changes, also run JavaScript syntax checks when practical.

For packaging changes, run the relevant build command only when requested.

Match verification to the change size. Do not run packaging builds for ordinary UI or logic changes.
