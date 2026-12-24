# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.1.0] - 2026-12-24

- The preview, ported from `blackcube/resumable`: `getPreview(name, original)` gives the stream, the MIME type and the
  name of a stored file — an image covered to the size of a thumbnail unless the original is asked;
  `handlePreview(name, original)` is its `ResumablePreviewHandler` without the HTTP — an SVG under `image/svg+xml`, an
  image as a thumbnail or as it is stored, the icon of its type for any other file, `null` for the 404.
- `fileExists(name)`, `isImage(name)`, `isSvg(name)`.
- Options of the service, all with a default: `new ResumableService(fileProvider, { thumbnailWidth, thumbnailHeight,
  filetypeIconAlias })` — 200 × 200, and the icons of `@blackcube/fileprovider`. `new ResumableService(fileProvider)`
  is unchanged.
- File type icons: the folder of the application (`filetypeIconAlias`), then the icons of `@blackcube/fileprovider`
  where that folder has neither the icon of the extension nor `file.png` — the PHP answers 404 there.
- Types `IResumableOptions`, `IResumablePreview`; enums `ImageExtension`, `SvgExtension`, `ThumbnailSize`,
  `PreviewMimeType`, `FiletypeIcon`.
- The thumbnails need `sharp`, the optional peer of `@blackcube/fileprovider`; without it an image is previewed as it
  is stored.
- Tested against what the PHP measured (`tests/php-resumable-preview.json`): 88 previews of its service and 97 answers
  of its handler, over 22 stored files.
- The routes for NestJS are in `@blackcube/nestjs-resumablejs`.

## [1.0.0] - 2026-12-19

Initial release.

- The port of `blackcube/resumable` (PHP), without the HTTP: `ResumableService` tests, saves and assembles the chunks
  of Resumable.js in the temporary storage of `@blackcube/fileprovider` (`@bltmp/<identifier>/`, then
  `@bltmp/<clean name>`), and deletes a temporary file; the routes stay the application's.
- No framework: `new ResumableService(fileProvider)`; under NestJS, a provider of the application.
- `handleTestChunk` (the `GET`: 200 or 204), `handleUploadChunk` (the `POST`: `{ complete, finalFilename }`),
  `deleteTmpFile` (a `ResumableError` outside `@bltmp`, a 403 for the application); the steps `chunkExists`,
  `saveChunk`, `isComplete`, `assemble`; `cleanFilename`, identical to the PHP.
- The chunks assembled in numeric order (`part10` after `part9`), as one stream.
- Not in the port: the preview.
- Documentation: `docs/` for developers, `llm-doc/` for LLMs, shipped in the package.
- Tested with a real `FileProvider` on local filesystems in a temporary folder, no mock.
- Peer dependency: `@blackcube/fileprovider` `^1.0.0`.
