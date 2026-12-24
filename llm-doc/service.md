# nodejs-resumablejs — `ResumableService`

Files: `src/resumable-service.ts`, `src/resumable.errors.ts`, `src/clean-filename.ts`, `src/resumable.enums.ts`,
`src/resumable.interfaces.ts`.

## Members

| Member | Returns | Does | Ref |
|---|---|---|---|
| `new ResumableService(fileProvider, options = {})` | | keeps the `FileProvider` of the application, the size of a thumbnail, the folder of the icons | `src/resumable-service.ts:31-38` |
| `handleTestChunk(chunk)` | `Promise<boolean>` | `chunkExists(identifier, cleanFilename(filename), chunkNumber)` | `:41-43` |
| `handleUploadChunk(chunk, contents: Buffer)` | `Promise<IResumableChunkResult>` | save when missing; assemble when complete | `:46-60` |
| `handlePreview(name, original = false)` | `Promise<IResumablePreview \| null>` | SVG as it is, image as a thumbnail or as it is, icon for any other file; `null` when missing | `:68-84` |
| `chunkExists(identifier, filename, chunkNumber)` | `Promise<boolean>` | `fileExists` of the chunk path | `:87-89` |
| `saveChunk(identifier, filename, chunkNumber, contents)` | `Promise<void>` | creates the folder when missing, writes the chunk | `:92-100` |
| `isComplete(identifier, filename, totalChunks)` | `Promise<boolean>` | chunks 1..`totalChunks` all there; `false` for 0 | `:103-111` |
| `assemble(identifier, filename)` | `Promise<string>` | chunks sorted by number, one stream, folder deleted; the clean name | `:118-149` |
| `deleteTmpFile(name)` | `Promise<void>` | `@bltmp/<clean name>` only; missing is no error; `ResumableError` otherwise | `:156-166` |
| `fileExists(name)` | `Promise<boolean>` | a file under an alias of the `FileProvider` | `:169-177` |
| `getPreview(name, original = false)` | `Promise<IResumablePreview \| null>` | the stream (thumbnail of an image unless `original`), the MIME type, the name; `null` when missing | `:184-202` |
| `isImage(name)` / `isSvg(name)` | `boolean` | by the extension | `:205-212` |
| `cleanFilename(name)` | `string` | exported function | `src/clean-filename.ts:12-18` |

`filename` of the steps is clean: the caller applies `cleanFilename` (`handleTestChunk` and `handleUploadChunk` do,
`src/resumable-service.ts:42`, `:47`).

## Options

| Option | Default | Ref |
|---|---|---|
| `thumbnailWidth` | 200 (`ThumbnailSize.WIDTH`) | `:35`, `src/resumable.enums.ts:33-36` |
| `thumbnailHeight` | 200 (`ThumbnailSize.HEIGHT`) | `src/resumable-service.ts:36` |
| `filetypeIconAlias` | `CacheFile.FILETYPE_ICONS_PATH` of `@blackcube/fileprovider` — a folder of the disk, with its last `/` | `:37` |

## Paths

| Element | Path | Ref |
|---|---|---|
| chunk folder | `@bltmp/<cleanFilename(identifier)>` | `:241-243` |
| chunk | `@bltmp/<identifier>/<filename>.part<n>` | `:245-247` |
| assembled file | `@bltmp/<cleanFilename(filename)>` | `:120`, `:145` |
| icon | `<filetypeIconAlias><extension>.png`, `<filetypeIconAlias>file.png`, then the same in the folder of `@blackcube/fileprovider` | `:219-224` |

`@bltmp` is `FileProvider.getTempAlias()`: the `tempAlias` of the application.

## Answers

| Case | `handleUploadChunk` returns | Ref |
|---|---|---|
| chunk saved, file incomplete | `{ complete: false, finalFilename: null }` | `:49`, `:59` |
| last chunk | `{ complete: true, finalFilename: '<clean name>' }` | `:55-59` |

| Case | `deleteTmpFile` | Ref |
|---|---|---|
| `@bltmp/<clean name>` present | deleted | `:163-165` |
| `@bltmp/<clean name>` absent | resolves | `:163` |
| another alias, no alias (the default one), a sub-folder, a name that `cleanFilename` changes | `ResumableError('Can only delete temporary files')` | `:157-161`, `src/resumable.enums.ts:13-15` |

| Case | `handlePreview` returns | Ref |
|---|---|---|
| `*.svg` that exists, `original` or not | `{ stream: the file, mimeType: 'image/svg+xml', filename }` | `src/resumable-service.ts:71-76` |
| image (`png`, `jpg`, `jpeg`, `gif`, `webp`, `avif`) that exists | `{ stream: the thumbnail, mimeType: of the stored file, filename }` | `:77-78`, `:192-193` |
| the same with `original` | `{ stream: the file, mimeType, filename }` | `:194-196` |
| any other file that exists (no extension included) | `{ stream: the icon, mimeType: 'image/png', filename: 'icon.png', length }` | `:79-80`, `:218-239` |
| no file, a name without an alias of the `FileProvider`, a directory | `null` | `:69`, `:83` |
| a file named as an image that is not one, without `original` | rejects (the error of `@blackcube/fileprovider`) | `:193` |

Measured against the PHP (`tests/php-resumable-preview.json`, 97 answers of `ResumablePreviewHandler`): the same
`mimeType`, `filename` and `length`; the same bytes for a file as it is stored and for an icon; the same format and size
for a thumbnail. Without `sharp`, `cover` resizes nothing: the stream is the stored image.

`ResumableError` extends `Error`, `name` `'ResumableError'` (`src/resumable.errors.ts:12-17`): the role of the
`InvalidArgumentException` the PHP throws, that its `ResumableDeleteHandler` answers with a 403.
