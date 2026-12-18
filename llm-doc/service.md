# nestjs-resumablejs — `ResumableService`

Files: `src/resumable.service.ts`, `src/clean-filename.ts`, `src/resumable.enums.ts`, `src/resumable.interfaces.ts`.

## Members

| Member | Returns | Does | Ref |
|---|---|---|---|
| `handleTestChunk(chunk)` | `Promise<boolean>` | `chunkExists(identifier, cleanFilename(filename), chunkNumber)` | `src/resumable.service.ts:25-27` |
| `handleUploadChunk(chunk, contents: Buffer)` | `Promise<IResumableChunkResult>` | save when missing; assemble when complete | `:30-44` |
| `chunkExists(identifier, filename, chunkNumber)` | `Promise<boolean>` | `fileExists` of the chunk path | `:47-49` |
| `saveChunk(identifier, filename, chunkNumber, contents)` | `Promise<void>` | creates the folder when missing, writes the chunk | `:52-60` |
| `isComplete(identifier, filename, totalChunks)` | `Promise<boolean>` | chunks 1..`totalChunks` all there; `false` for 0 | `:63-71` |
| `assemble(identifier, filename)` | `Promise<string>` | chunks sorted by number, one stream, folder deleted; the clean name | `:78-109` |
| `deleteTmpFile(name)` | `Promise<void>` | `@bltmp/<clean name>` only; missing is no error | `:115-125` |
| `cleanFilename(name)` | `string` | exported function | `src/clean-filename.ts:6-12` |

`filename` of the steps is clean: the caller applies `cleanFilename` (`handleTestChunk` and `handleUploadChunk` do,
`src/resumable.service.ts:26`, `:31`).

## Paths

| Element | Path | Ref |
|---|---|---|
| chunk folder | `@bltmp/<cleanFilename(identifier)>` | `:127-129` |
| chunk | `@bltmp/<identifier>/<filename>.part<n>` | `:131-133` |
| assembled file | `@bltmp/<cleanFilename(filename)>` | `:80`, `:105` |

`@bltmp` is `FileProvider.getTempAlias()`: the `tempAlias` of the application.

## Answers

| Case | `handleUploadChunk` returns | Ref |
|---|---|---|
| chunk saved, file incomplete | `{ complete: false, finalFilename: null }` | `:33`, `:43` |
| last chunk | `{ complete: true, finalFilename: '<clean name>' }` | `:39-43` |

| Case | `deleteTmpFile` | Ref |
|---|---|---|
| `@bltmp/<clean name>` present | deleted | `:122-124` |
| `@bltmp/<clean name>` absent | resolves | `:122` |
| another alias, no alias (the default one), a sub-folder, a name that `cleanFilename` changes | `ForbiddenException('Can only delete temporary files')` | `:116-120`, `src/resumable.enums.ts:7-9` |
