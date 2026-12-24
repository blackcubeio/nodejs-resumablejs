# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.2.0] - 2026-12-24

A minor version: the peer `@blackcube/fileprovider` is required in `^1.1` (it was `^1.0`) — an application on
`@blackcube/fileprovider` 1.0.0 upgrades it with this version — and an export is deprecated. Nothing is removed:
`isRefusal` keeps its signature, and its answers where the service and the `FileProvider` are loaded by the same module
system. Where one is `import`ed and the other `require`d, a path that climbs out is no longer told (1.1.0 told it).

- Changed: the peer `@blackcube/fileprovider` is required in `^1.1`. 1.1.0 exports the `PathTraversalDetected` that
  `isRefusal` reads; beside 1.0.0 the package does not load as an ES module.
- Changed: `isRefusal(error)` tells a path that climbs out by the class of its cause — `error.cause instanceof
  PathTraversalDetected` — where 1.1.0 compared the name of the class. The service and the `FileProvider` are to be
  loaded by the same module system, both ES modules or both CommonJS.
- Deprecated: enum `RefusalCause`, not read any more. It stays exported.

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

Aligned on the PHP, the reference — the service is now played against what `ResumableService` of `blackcube/resumable`
was measured to answer (`tests/php-resumable.json`), and 1.0.0 answered otherwise on these edges:

- `deleteTmpFile` is the one of the PHP: a name that does not start with `@bltmp/` is refused (`ResumableError`), any
  file under it is deleted. A file in a sub-folder (`@bltmp/sub/file.txt`) is deleted — 1.0.0 refused it; `@bltmp`
  alone is refused — 1.0.0 resolved. A path that climbs out (`@bltmp/../outside.txt`) rejects with the error of the
  `FileProvider`, whose cause is the `PathTraversalDetected` of Flystorage — 1.0.0 raised a `ResumableError`.
- `isRefusal(error)`: the two errors a deletion answers with a 403, as the `ResumableDeleteHandler` of the PHP catches
  them. A route that tested `error instanceof ResumableError` tests `isRefusal(error)`. Enum `RefusalCause`.
- The chunk number and the number of chunks are cast as `(int)` of the PHP casts them: `abc` is 0 (`.part0` — 1.0.0
  wrote `.partNaN`), `1e3` is 1000 (1.0.0 read 1). `chunkExists` and `saveChunk` take a `number` or a `bigint`.
- The chunks are assembled in the order of `natsort()` of the PHP: the same as before for the chunks Resumable.js
  numbers from 1; `part-1` before `part-2`, and the chunks of a file whose name starts with `<name>.part` in between.
- `isImage`, `isSvg` and the icon of a preview read the extension as `pathinfo()` of the PHP: `a.png/` is an image.
- Dependency: `@blackcube/php-compat` `^1.1` (`phpInteger`, `phpNatsort`, `phpStrtolower`).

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
