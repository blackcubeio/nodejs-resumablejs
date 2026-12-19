# @blackcube/nodejs-resumablejs — LLM index

**Role:** the port of `blackcube/resumable` (PHP) to Node, without the HTTP and without a framework: `ResumableService`
tests, saves and assembles the chunks of Resumable.js in the temporary storage of `@blackcube/nodejs-fileprovider`
(`@bltmp/<identifier>/<name>.part<n>`, then `@bltmp/<clean name>`), and deletes a temporary file. The routes are the
application's: they call the service and answer. The client is `@blackcube/aurelia-bridge-resumablejs`.

## Package card

| | |
|---|---|
| Package | `@blackcube/nodejs-resumablejs` |
| Entry | the package root only; ES module and CommonJS; 5 runtime exports, 2 types (`src/index.ts:7-11`) |
| Service | `ResumableService`, built with a `FileProvider` (`src/resumable-service.ts:24-141`) |
| Error | `ResumableError`, the refusal of `deleteTmpFile` (`src/resumable.errors.ts:12-17`) |
| Enums | `ChunkName`, `ResumableDetail` (`src/resumable.enums.ts:8-15`) |
| Function | `cleanFilename(name)` (`src/clean-filename.ts:12-18`) |
| Types | `IResumableChunk` (4 strings), `IResumableChunkResult { complete, finalFilename }` (`src/resumable.interfaces.ts:9-20`) |
| Requires | peer `@blackcube/nodejs-fileprovider` ^1.0.0 (`package.json:44-46`) |
| PHP counterpart | `blackcube/resumable` (`src/ResumableService.php`, `ResumableUploadHandler`, `ResumableDeleteHandler`) |
| Client | `@blackcube/aurelia-bridge-resumablejs` (`blak-upload`, `AbstractUpload`) |
| License | BSD-3-Clause |

## Rules

- The service receives its `FileProvider` in the constructor (`src/resumable-service.ts:25-28`): the application builds both; under NestJS, two providers of the application (`useFactory`).
- Chunk folder: `<tempAlias>/<cleanFilename(identifier)>` (`:134-136`); chunk: `<folder>/<filename>.part<n>` (`:138-140`, `src/resumable.enums.ts:8-10`).
- The numbers arrive as strings and are read with `Number.parseInt(…, 10)` (`src/resumable-service.ts:32`, `:38`, `:45`).
- `handleUploadChunk`: save only when missing (`:41-43`) — a chunk received twice keeps its first copy; complete → `assemble` (`:45-47`); `complete` is `finalFilename` not null and not empty (`:49`).
- `isComplete`: every chunk from 1 to `totalChunks`; `totalChunks <= 0` → `false` (`:69-77`).
- `assemble`: the files of the folder (`type === 'file'`) starting with `<filename>.part`, sorted by their number (`:88-98`) — `part10` after `part9`, the `natsort` of the PHP —, read with `readStream` and written as one stream with `writeStream` into `<tempAlias>/<clean name>` (`:101-111`), then the folder deleted (`:112`).
- `deleteTmpFile`: throws `ResumableError('Can only delete temporary files')` for any name whose alias (`extractPaths`) is not the temporary one or whose relative path is not its own `cleanFilename` — no alias (the default one), a sub-folder, a climb (`:122-127`, `src/resumable.enums.ts:13-15`); the application answers 403. A missing file is no error (`src/resumable-service.ts:129-131`).
- `cleanFilename`: removes `../`, `..\`, `..`, then replaces each run outside `[a-z0-9_\-.]` (case ignored) by `_` (`src/clean-filename.ts:13-17`).
- No preview: the `ResumablePreviewHandler` of the PHP is not ported.

## Parts

| File | Content | Read when |
|---|---|---|
| `service.md` | Each member of `ResumableService`, the paths, the answers. | before writing the routes |
| `protocol.md` | The fields of Resumable.js, the statuses it reads, the client side. | before wiring the client |
| `integration.md` | Installation, providers, routes, build, tests. | before plugging the package in |
| `extension.md` | Overridable points, what does not extend. | before extending |

A bare reference (`:n`) points into the file named last before it.
