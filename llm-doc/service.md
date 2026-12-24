# nodejs-resumablejs — `ResumableService`

Files: `src/resumable-service.ts`, `src/resumable.errors.ts`, `src/clean-filename.ts`, `src/resumable.enums.ts`,
`src/resumable.interfaces.ts`.

## Members

| Member | Returns | Does | Ref |
|---|---|---|---|
| `new ResumableService(fileProvider, options = {})` | | keeps the `FileProvider` of the application, the size of a thumbnail, the folder of the icons | `src/resumable-service.ts:32-39` |
| `handleTestChunk(chunk)` | `Promise<boolean>` | `chunkExists(identifier, cleanFilename(filename), (int) chunkNumber)` | `:42-44` |
| `handleUploadChunk(chunk, contents: Buffer)` | `Promise<IResumableChunkResult>` | save when missing; assemble when complete | `:47-61` |
| `handlePreview(name, original = false)` | `Promise<IResumablePreview \| null>` | SVG as it is, image as a thumbnail or as it is, icon for any other file; `null` when missing | `:69-85` |
| `chunkExists(identifier, filename, chunkNumber)` | `Promise<boolean>` | `fileExists` of the chunk path | `:88-90` |
| `saveChunk(identifier, filename, chunkNumber, contents)` | `Promise<void>` | creates the folder when missing, writes the chunk | `:93-101` |
| `isComplete(identifier, filename, totalChunks)` | `Promise<boolean>` | chunks 1..`totalChunks` all there; `false` for 0 | `:104-112` |
| `assemble(identifier, filename)` | `Promise<string>` | chunks in the natural order of their names, one stream, folder deleted; the clean name | `:119-147` |
| `deleteTmpFile(name)` | `Promise<void>` | a name under `@bltmp/` only; missing is no error; `ResumableError` otherwise | `:155-163` |
| `fileExists(name)` | `Promise<boolean>` | a file under an alias of the `FileProvider` | `:166-174` |
| `getPreview(name, original = false)` | `Promise<IResumablePreview \| null>` | the stream (thumbnail of an image unless `original`), the MIME type, the name; `null` when missing | `:181-199` |
| `isImage(name)` / `isSvg(name)` | `boolean` | by the extension | `:202-209` |
| `cleanFilename(name)` | `string` | exported function | `src/clean-filename.ts:12-18` |
| `isRefusal(error)` | `error is Error` | exported function: what a deletion answers with a 403 | `src/resumable.errors.ts:26-34` |

`filename` of the steps is clean: the caller applies `cleanFilename` (`handleTestChunk` and `handleUploadChunk` do,
`src/resumable-service.ts:43`, `:48`). `chunkNumber` of the steps is a `number` or a `bigint`.

## Numbers

`resumableChunkNumber` and `resumableTotalChunks` are strings, cast as `(int)` of the PHP casts them (`castInteger`,
`:251-253`: `phpInteger` of `@blackcube/php-compat`).

| Sent | Cast |
|---|---|
| `1`, `+3`, ` 4`, `007` | 1, 3, 4, 7 |
| `1abc`, `1.9`, `1 2` | 1 |
| `1e3` | 1000 |
| `abc`, the empty string, `.5`, `--1`, `0x1A` | 0 |
| `9223372036854775808`, `1e100` | 9223372036854775807 |

The chunk number keeps all its digits (`bigint`, `:49`): the chunk of `abc` is `<filename>.part0`. The number of chunks
goes to `isComplete` as a `number` (`:56`).

## Options

| Option | Default | Ref |
|---|---|---|
| `thumbnailWidth` | 200 (`ThumbnailSize.WIDTH`) | `:36`, `src/resumable.enums.ts:41-44` |
| `thumbnailHeight` | 200 (`ThumbnailSize.HEIGHT`) | `src/resumable-service.ts:37` |
| `filetypeIconAlias` | `CacheFile.FILETYPE_ICONS_PATH` of `@blackcube/fileprovider` — a folder of the disk, with its last `/` | `:38` |

## Paths

| Element | Path | Ref |
|---|---|---|
| chunk folder | `@bltmp/<cleanFilename(identifier)>` | `:238-240` |
| chunk | `@bltmp/<identifier>/<filename>.part<n>` | `:242-244` |
| assembled file | `@bltmp/<cleanFilename(filename)>` | `:121`, `:143` |
| icon | `<filetypeIconAlias><extension>.png`, `<filetypeIconAlias>file.png`, then the same in the folder of `@blackcube/fileprovider` | `:216-221` |

`@bltmp` is `FileProvider.getTempAlias()`: the `tempAlias` of the application.

## Answers

| Case | `handleUploadChunk` returns | Ref |
|---|---|---|
| chunk saved, file incomplete | `{ complete: false, finalFilename: null }` | `:50`, `:60` |
| last chunk | `{ complete: true, finalFilename: '<clean name>' }` | `:56-60` |

`assemble` sorts the names of the chunks with `phpNatsort` of `@blackcube/php-compat` (`:124-130`), the `natsort()` of
the PHP: `part9` before `part10`; `part-1` before `part-2`; for `a.txt`, the chunks of a file named `a.txt.part1`
that shares its folder come in between.

| Case | `deleteTmpFile` | Ref |
|---|---|---|
| `@bltmp/<name>` present, a sub-folder included (`@bltmp/sub/file.txt`, `@bltmp/sub/../sub/file.txt`) | deleted | `:160-162` |
| `@bltmp/<name>` absent, `@bltmp/`, a folder (`@bltmp/dir`) | resolves, nothing deleted | `:160` |
| another alias, an unknown alias, no alias (the default one), the alias alone (`@bltmp`), the empty string | `ResumableError('Can only delete temporary files')` | `:156-158`, `src/resumable.enums.ts:13-15` |
| a path that climbs out of the storage (`@bltmp/../outside.txt`) | rejects with the error of the `FileProvider` (`UnableToCheckFileExistence` of Flystorage), whose `cause` is its `PathTraversalDetected` | `src/resumable-service.ts:160` |

`isRefusal(error)` is `true` for the last two rows and for no other error (`src/resumable.errors.ts:26-34`): the
`\InvalidArgumentException` and the `PathTraversalDetected` the `ResumableDeleteHandler` of the PHP answers with a 403.
The traversal is told by the class of the cause: `error.cause instanceof PathTraversalDetected`, the class
`@blackcube/fileprovider` re-exports from 1.0.1 (`src/resumable.errors.ts:29-31`). Measured on the build, 2026-12-24:
`true` when the service and the `FileProvider` are loaded by the same module system (both ES modules, or both
CommonJS), `false` when one is `import`ed and the other `require`d — two copies of the class. `RefusalCause` is
deprecated: not read any more (`src/resumable.enums.ts:21-23`).

| Case | `handlePreview` returns | Ref |
|---|---|---|
| `*.svg` that exists, `original` or not | `{ stream: the file, mimeType: 'image/svg+xml', filename }` | `src/resumable-service.ts:72-77` |
| image (`png`, `jpg`, `jpeg`, `gif`, `webp`, `avif`) that exists | `{ stream: the thumbnail, mimeType: of the stored file, filename }` | `:78-79`, `:189-190` |
| the same with `original` | `{ stream: the file, mimeType, filename }` | `:191-193` |
| any other file that exists (no extension included) | `{ stream: the icon, mimeType: 'image/png', filename: 'icon.png', length }` | `:80-81`, `:215-236` |
| no file, a name without an alias of the `FileProvider`, a directory | `null` | `:70`, `:84` |
| a file named as an image that is not one, without `original` | rejects (the error of `@blackcube/fileprovider`) | `:190` |

The extension is the one of `pathinfo()` of the PHP (`:256-271`): `@bltmp/a.png/` is an image, `@bltmp/dir.png/file`
is not, `@bltmp/photo.JPG` is, `@bltmp/a.jpg ` (a space after) is not.

## Measured against the PHP

- `tests/php-resumable.json` (`tests/resumable-measures.spec.ts`): the 43 names of `cleanFilename`, the 26 names of
  `isImage` and `isSvg`, the 4 sets of names of the natural order, the 24 strings cast to an integer, and the cases
  of `ResumableService` — the chunks saved and found, `isComplete`, `assemble`, `deleteTmpFile`, `fileExists` — each
  with the result or the error the PHP gave.
- `tests/php-resumable-preview.json` (`tests/resumable-preview.spec.ts`), 97 answers of `ResumablePreviewHandler`: the
  same `mimeType`, `filename` and `length`; the same bytes for a file as it is stored and for an icon; the same format
  and size for a thumbnail. Without `sharp`, `cover` resizes nothing: the stream is the stored image.

Where the error is Flysystem's in the PHP, it is Flystorage's here: `PathTraversalDetected` is the `cause` of the error
thrown, worded `Path traversal detected for: <path>`; `UnableToWriteFile` (a name cleaned to nothing) ends with what
the system answered.

`ResumableError` extends `Error`, `name` `'ResumableError'` (`src/resumable.errors.ts:14-19`): the role of the
`InvalidArgumentException` the PHP throws.
