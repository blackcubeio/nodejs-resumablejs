# nodejs-resumablejs — `ResumableService`

Files: `src/resumable-service.ts`, `src/resumable.errors.ts`, `src/clean-filename.ts`, `src/resumable.enums.ts`,
`src/resumable.interfaces.ts`.

## Members

| Member | Returns | Does | Ref |
|---|---|---|---|
| `new ResumableService(fileProvider)` | | keeps the `FileProvider` of the application | `src/resumable-service.ts:25-28` |
| `handleTestChunk(chunk)` | `Promise<boolean>` | `chunkExists(identifier, cleanFilename(filename), chunkNumber)` | `:31-33` |
| `handleUploadChunk(chunk, contents: Buffer)` | `Promise<IResumableChunkResult>` | save when missing; assemble when complete | `:36-50` |
| `chunkExists(identifier, filename, chunkNumber)` | `Promise<boolean>` | `fileExists` of the chunk path | `:53-55` |
| `saveChunk(identifier, filename, chunkNumber, contents)` | `Promise<void>` | creates the folder when missing, writes the chunk | `:58-66` |
| `isComplete(identifier, filename, totalChunks)` | `Promise<boolean>` | chunks 1..`totalChunks` all there; `false` for 0 | `:69-77` |
| `assemble(identifier, filename)` | `Promise<string>` | chunks sorted by number, one stream, folder deleted; the clean name | `:84-115` |
| `deleteTmpFile(name)` | `Promise<void>` | `@bltmp/<clean name>` only; missing is no error; `ResumableError` otherwise | `:122-132` |
| `cleanFilename(name)` | `string` | exported function | `src/clean-filename.ts:12-18` |

`filename` of the steps is clean: the caller applies `cleanFilename` (`handleTestChunk` and `handleUploadChunk` do,
`src/resumable-service.ts:32`, `:37`).

## Paths

| Element | Path | Ref |
|---|---|---|
| chunk folder | `@bltmp/<cleanFilename(identifier)>` | `:134-136` |
| chunk | `@bltmp/<identifier>/<filename>.part<n>` | `:138-140` |
| assembled file | `@bltmp/<cleanFilename(filename)>` | `:86`, `:111` |

`@bltmp` is `FileProvider.getTempAlias()`: the `tempAlias` of the application.

## Answers

| Case | `handleUploadChunk` returns | Ref |
|---|---|---|
| chunk saved, file incomplete | `{ complete: false, finalFilename: null }` | `:39`, `:49` |
| last chunk | `{ complete: true, finalFilename: '<clean name>' }` | `:45-49` |

| Case | `deleteTmpFile` | Ref |
|---|---|---|
| `@bltmp/<clean name>` present | deleted | `:129-131` |
| `@bltmp/<clean name>` absent | resolves | `:129` |
| another alias, no alias (the default one), a sub-folder, a name that `cleanFilename` changes | `ResumableError('Can only delete temporary files')` | `:123-127`, `src/resumable.enums.ts:13-15` |

`ResumableError` extends `Error`, `name` `'ResumableError'` (`src/resumable.errors.ts:12-17`): the role of the
`InvalidArgumentException` the PHP throws, that its `ResumableDeleteHandler` answers with a 403.
