# @blackcube/resumablejs — LLM index

**Role:** the port of `blackcube/resumable` (PHP) to Node, without the HTTP and without a framework: `ResumableService`
tests, saves and assembles the chunks of Resumable.js in the temporary storage of `@blackcube/fileprovider`
(`@bltmp/<identifier>/<name>.part<n>`, then `@bltmp/<clean name>`), previews a stored file (a thumbnail, the file, the
icon of its type), and deletes a temporary file. The routes are the application's: they call the service and answer —
`@blackcube/nestjs-resumablejs` gives them for NestJS. The client is `@blackcube/aurelia-bridge-resumablejs`. The PHP
is the reference: the service is tested against what it was measured to answer.

## Package card

| | |
|---|---|
| Package | `@blackcube/resumablejs` |
| Entry | the package root only; ES module and CommonJS; 12 runtime exports, 4 types (`src/index.ts:7-25`) |
| Service | `ResumableService`, built with a `FileProvider` and options (`src/resumable-service.ts:27-245`) |
| Errors | `ResumableError`, the refusal of `deleteTmpFile` (`src/resumable.errors.ts:14-19`); `isRefusal(error)`, what a deletion answers with a 403 (`:26-34`) |
| Enums | `ChunkName`, `ResumableDetail`, `RefusalCause`, `ImageExtension`, `SvgExtension`, `ThumbnailSize`, `PreviewMimeType`, `FiletypeIcon` (`src/resumable.enums.ts:8-57`) |
| Function | `cleanFilename(name)` (`src/clean-filename.ts:12-18`) |
| Types | `IResumableChunk` (4 strings), `IResumableChunkResult { complete, finalFilename }`, `IResumableOptions { thumbnailWidth?, thumbnailHeight?, filetypeIconAlias? }`, `IResumablePreview { stream, mimeType, filename, length? }` (`src/resumable.interfaces.ts:11-44`) |
| Requires | `@blackcube/php-compat` ^1.1, installed with the package (`package.json:32-34`); peer `@blackcube/fileprovider` ^1.0 (`:48-50`); `sharp` (optional peer of `@blackcube/fileprovider`) for the thumbnails |
| PHP counterpart | `blackcube/resumable` (`src/ResumableService.php`, `ResumableUploadHandler`, `ResumablePreviewHandler`, `ResumableDeleteHandler`) |
| Routes for NestJS | `@blackcube/nestjs-resumablejs` (`ResumableModule`, `AbstractResumableController`) |
| Client | `@blackcube/aurelia-bridge-resumablejs` (`blak-upload`, `AbstractUpload`) |
| License | BSD-3-Clause |

## Rules

- The service receives its `FileProvider` and its options in the constructor (`src/resumable-service.ts:32-39`): the application builds both; under NestJS, `ResumableModule` of `@blackcube/nestjs-resumablejs`, or two providers of the application (`useFactory`).
- Options, all optional: `thumbnailWidth` and `thumbnailHeight` (200, `src/resumable.enums.ts:41-44`), `filetypeIconAlias` (a folder of the disk with its last `/`; `CacheFile.FILETYPE_ICONS_PATH` of `@blackcube/fileprovider` by default) (`src/resumable-service.ts:36-38`).
- Chunk folder: `<tempAlias>/<cleanFilename(identifier)>` (`:238-240`); chunk: `<folder>/<filename>.part<n>` (`:242-244`, `src/resumable.enums.ts:8-10`).
- The numbers arrive as strings and are cast as `(int)` of the PHP casts them — `phpInteger` of `@blackcube/php-compat`: `abc` → 0, `1abc` → 1, `1e3` → 1000 (`src/resumable-service.ts:43`, `:49`, `:56`, `:251-253`). The chunk number keeps its 64 bits (a `bigint`); the steps take a `number` or a `bigint`.
- `handleUploadChunk`: save only when missing (`:52-54`) — a chunk received twice keeps its first copy; complete → `assemble` (`:56-58`); `complete` is `finalFilename` not null and not empty (`:60`).
- `isComplete`: every chunk from 1 to `totalChunks`; `totalChunks <= 0` → `false` (`:104-112`).
- `assemble`: the files of the folder (`type === 'file'`) starting with `<filename>.part`, in the natural order of their names — `phpNatsort` of `@blackcube/php-compat`, the `natsort` of the PHP: `part10` after `part9` (`:123-130`) —, read with `readStream` and written as one stream with `writeStream` into `<tempAlias>/<clean name>` (`:133-143`), then the folder deleted (`:144`).
- `deleteTmpFile`: throws `ResumableError('Can only delete temporary files')` when `FileProvider.isTempPath(name)` is `false` — the name does not start with `<tempAlias>/`: another alias, no alias, the alias alone (`:156-158`, `src/resumable.enums.ts:13-15`). Then deletes the file when it exists (`src/resumable-service.ts:160-162`): a file of a sub-folder is deleted; a missing file and a folder are no error. A path that climbs out (`@bltmp/../x`) rejects with the error of the `FileProvider`, whose `cause` is the `PathTraversalDetected` of Flystorage.
- `isRefusal(error)`: `true` for a `ResumableError` and for an error whose `cause` is a `PathTraversalDetected` — `instanceof` the class `@blackcube/fileprovider` exports from 1.0.1 (`src/resumable.errors.ts:26-34`) — the two exceptions the `ResumableDeleteHandler` of the PHP answers with a 403; the application does the same.
- `fileExists`: `canHandle(name)` then `fileExists(name)` of the `FileProvider` — `false` for a name without one of its aliases (`src/resumable-service.ts:166-174`).
- `getPreview(name, original = false)`: `null` when `fileExists` is `false`; else `{ stream, mimeType, filename }` — `mimeType` of the `FileProvider`, `filename` the basename of the name, the stream `cover(thumbnailWidth, thumbnailHeight).readStream(name)` for an image when `original` is `false`, `readStream(name)` otherwise (`:181-199`).
- `isImage` / `isSvg`: the extension — `strtolower(pathinfo($name, PATHINFO_EXTENSION))` of the PHP: after the last `.` of the basename, the `/` a name ends with aside, its ASCII letters in lower case (`:256-271`) — is in `ImageExtension` (`png`, `jpg`, `jpeg`, `gif`, `webp`, `avif`) / `SvgExtension` (`svg`) (`:202-209`, `src/resumable.enums.ts:26-38`).
- `handlePreview(name, original = false)` — the `ResumablePreviewHandler` of the PHP without the HTTP: SVG → `getPreview(name, true)` with `mimeType` `image/svg+xml`; image → `getPreview(name, original)`; any other file that exists → the icon; else `null` (`src/resumable-service.ts:69-85`). The route checks `name` (400) and reads `original === '1'`.
- The icon: the first that reads among `<filetypeIconAlias><extension>.png`, `<filetypeIconAlias>file.png`, then the same two in `CacheFile.FILETYPE_ICONS_PATH`; `{ stream, mimeType: 'image/png', filename: 'icon.png', length }` (`:215-236`, `src/resumable.enums.ts:47-57`). The PHP answers 404 when the folder of the application has neither: here the icon of `@blackcube/fileprovider`.
- `cleanFilename`: removes `../`, `..\`, `..`, then replaces each run outside `[a-z0-9_\-.]` (case ignored) by `_` (`src/clean-filename.ts:13-17`).

## Parts

| File | Content | Read when |
|---|---|---|
| `service.md` | Each member of `ResumableService`, the paths, the answers. | before writing the routes |
| `protocol.md` | The fields of Resumable.js, the statuses it reads, the client side. | before wiring the client |
| `integration.md` | Installation, providers, routes, build, tests. | before plugging the package in |
| `extension.md` | Overridable points, what does not extend. | before extending |

A bare reference (`:n`) points into the file named last before it.
