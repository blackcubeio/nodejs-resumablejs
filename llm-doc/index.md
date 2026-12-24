# @blackcube/resumablejs — LLM index

**Role:** the port of `blackcube/resumable` (PHP) to Node, without the HTTP and without a framework: `ResumableService`
tests, saves and assembles the chunks of Resumable.js in the temporary storage of `@blackcube/fileprovider`
(`@bltmp/<identifier>/<name>.part<n>`, then `@bltmp/<clean name>`), previews a stored file (a thumbnail, the file, the
icon of its type), and deletes a temporary file. The routes are the application's: they call the service and answer —
`@blackcube/nestjs-resumablejs` gives them for NestJS. The client is `@blackcube/aurelia-bridge-resumablejs`.

## Package card

| | |
|---|---|
| Package | `@blackcube/resumablejs` |
| Entry | the package root only; ES module and CommonJS; 10 runtime exports, 4 types (`src/index.ts:7-16`) |
| Service | `ResumableService`, built with a `FileProvider` and options (`src/resumable-service.ts:26-248`) |
| Error | `ResumableError`, the refusal of `deleteTmpFile` (`src/resumable.errors.ts:12-17`) |
| Enums | `ChunkName`, `ResumableDetail`, `ImageExtension`, `SvgExtension`, `ThumbnailSize`, `PreviewMimeType`, `FiletypeIcon` (`src/resumable.enums.ts:8-49`) |
| Function | `cleanFilename(name)` (`src/clean-filename.ts:12-18`) |
| Types | `IResumableChunk` (4 strings), `IResumableChunkResult { complete, finalFilename }`, `IResumableOptions { thumbnailWidth?, thumbnailHeight?, filetypeIconAlias? }`, `IResumablePreview { stream, mimeType, filename, length? }` (`src/resumable.interfaces.ts:11-44`) |
| Requires | peer `@blackcube/fileprovider` ^1.0 (`package.json:45-47`); `sharp` (optional peer of `@blackcube/fileprovider`) for the thumbnails |
| PHP counterpart | `blackcube/resumable` (`src/ResumableService.php`, `ResumableUploadHandler`, `ResumablePreviewHandler`, `ResumableDeleteHandler`) |
| Routes for NestJS | `@blackcube/nestjs-resumablejs` (`ResumableModule`, `AbstractResumableController`) |
| Client | `@blackcube/aurelia-bridge-resumablejs` (`blak-upload`, `AbstractUpload`) |
| License | BSD-3-Clause |

## Rules

- The service receives its `FileProvider` and its options in the constructor (`src/resumable-service.ts:31-38`): the application builds both; under NestJS, `ResumableModule` of `@blackcube/nestjs-resumablejs`, or two providers of the application (`useFactory`).
- Options, all optional: `thumbnailWidth` and `thumbnailHeight` (200, `src/resumable.enums.ts:33-36`), `filetypeIconAlias` (a folder of the disk with its last `/`; `CacheFile.FILETYPE_ICONS_PATH` of `@blackcube/fileprovider` by default) (`src/resumable-service.ts:35-37`).
- Chunk folder: `<tempAlias>/<cleanFilename(identifier)>` (`:241-243`); chunk: `<folder>/<filename>.part<n>` (`:245-247`, `src/resumable.enums.ts:8-10`).
- The numbers arrive as strings and are read with `Number.parseInt(…, 10)` (`src/resumable-service.ts:42`, `:48`, `:55`).
- `handleUploadChunk`: save only when missing (`:51-53`) — a chunk received twice keeps its first copy; complete → `assemble` (`:55-57`); `complete` is `finalFilename` not null and not empty (`:59`).
- `isComplete`: every chunk from 1 to `totalChunks`; `totalChunks <= 0` → `false` (`:103-111`).
- `assemble`: the files of the folder (`type === 'file'`) starting with `<filename>.part`, sorted by their number (`:122-132`) — `part10` after `part9`, the `natsort` of the PHP —, read with `readStream` and written as one stream with `writeStream` into `<tempAlias>/<clean name>` (`:135-145`), then the folder deleted (`:146`).
- `deleteTmpFile`: throws `ResumableError('Can only delete temporary files')` for any name whose alias (`extractPaths`) is not the temporary one or whose relative path is not its own `cleanFilename` — no alias (the default one), a sub-folder, a climb (`:156-161`, `src/resumable.enums.ts:13-15`); the application answers 403. A missing file is no error (`src/resumable-service.ts:163-165`).
- `fileExists`: `canHandle(name)` then `fileExists(name)` of the `FileProvider` — `false` for a name without one of its aliases (`:169-177`).
- `getPreview(name, original = false)`: `null` when `fileExists` is `false`; else `{ stream, mimeType, filename }` — `mimeType` of the `FileProvider`, `filename` after the last `/`, the stream `cover(thumbnailWidth, thumbnailHeight).readStream(name)` for an image when `original` is `false`, `readStream(name)` otherwise (`:184-202`).
- `isImage` / `isSvg`: the extension (after the last `.` of the name, lower case, `:256-261`) is in `ImageExtension` (`png`, `jpg`, `jpeg`, `gif`, `webp`, `avif`) / `SvgExtension` (`svg`) (`:205-212`, `src/resumable.enums.ts:18-30`).
- `handlePreview(name, original = false)` — the `ResumablePreviewHandler` of the PHP without the HTTP: SVG → `getPreview(name, true)` with `mimeType` `image/svg+xml`; image → `getPreview(name, original)`; any other file that exists → the icon; else `null` (`src/resumable-service.ts:68-84`). The route checks `name` (400) and reads `original === '1'`.
- The icon: the first that reads among `<filetypeIconAlias><extension>.png`, `<filetypeIconAlias>file.png`, then the same two in `CacheFile.FILETYPE_ICONS_PATH`; `{ stream, mimeType: 'image/png', filename: 'icon.png', length }` (`:218-239`, `src/resumable.enums.ts:39-49`). The PHP answers 404 when the folder of the application has neither: here the icon of `@blackcube/fileprovider`.
- `cleanFilename`: removes `../`, `..\`, `..`, then replaces each run outside `[a-z0-9_\-.]` (case ignored) by `_` (`src/clean-filename.ts:13-17`).

## Parts

| File | Content | Read when |
|---|---|---|
| `service.md` | Each member of `ResumableService`, the paths, the answers. | before writing the routes |
| `protocol.md` | The fields of Resumable.js, the statuses it reads, the client side. | before wiring the client |
| `integration.md` | Installation, providers, routes, build, tests. | before plugging the package in |
| `extension.md` | Overridable points, what does not extend. | before extending |

A bare reference (`:n`) points into the file named last before it.
