# @blackcube/nestjs-resumablejs — LLM index

**Role:** the port of `blackcube/resumable` (PHP) to NestJS, without the HTTP: `ResumableService` tests, saves and
assembles the chunks of Resumable.js in the temporary storage of `@blackcube/nestjs-fileprovider`
(`@bltmp/<identifier>/<name>.part<n>`, then `@bltmp/<clean name>`), and deletes a temporary file. The routes are the
application's controller: it calls the service and answers. The client is `@blackcube/aurelia-bridge-resumablejs`.

## Package card

| | |
|---|---|
| Package | `@blackcube/nestjs-resumablejs` |
| Entry | the package root only; ES module and CommonJS; 3 runtime exports, 2 types (`src/index.ts:1-4`) |
| Module | `ResumableModule`: provides and exports `ResumableService` (`src/resumable.module.ts:8-16`) |
| Service | `ResumableService` (`src/resumable.service.ts:17-134`) |
| Function | `cleanFilename(name)` (`src/clean-filename.ts:6-12`) |
| Types | `IResumableChunk` (4 strings), `IResumableChunkResult { complete, finalFilename }` (`src/resumable.interfaces.ts:3-14`) |
| Requires | peers `@blackcube/nestjs-fileprovider` ^1.0.0 — its global `FileProviderModule` imported by the application —, `@nestjs/common` ^12.1.3 (`package.json:49-52`) |
| PHP counterpart | `blackcube/resumable` (`src/ResumableService.php`, `ResumableUploadHandler`, `ResumableDeleteHandler`) |
| Client | `@blackcube/aurelia-bridge-resumablejs` (`blak-upload`, `AbstractUpload`) |
| License | BSD-3-Clause |

## Rules

- The service injects `FileProvider` (`src/resumable.service.ts:19-22`): `FileProviderModule` must be imported (global) or the module does not resolve.
- Chunk folder: `<tempAlias>/<cleanFilename(identifier)>` (`:127-129`); chunk: `<folder>/<filename>.part<n>` (`:131-133`, `src/resumable.enums.ts:2-4`).
- The numbers arrive as strings and are read with `Number.parseInt(…, 10)` (`src/resumable.service.ts:26`, `:32`, `:39`).
- `handleUploadChunk`: save only when missing (`:35-37`) — a chunk received twice keeps its first copy; complete → `assemble` (`:39-41`); `complete` is `finalFilename` not null and not empty (`:43`).
- `isComplete`: every chunk from 1 to `totalChunks`; `totalChunks <= 0` → `false` (`:63-71`).
- `assemble`: the files of the folder starting with `<filename>.part`, sorted by their number (`:82-92`) — `part10` after `part9`, the `natsort` of the PHP —, streamed into `<tempAlias>/<clean name>` (`:95-105`), then the folder deleted (`:106`).
- `deleteTmpFile`: refuses (`ForbiddenException('Can only delete temporary files')`) any name whose alias is not the temporary one or whose relative path is not its own `cleanFilename` — a sub-folder, a climb (`:115-120`, `src/resumable.enums.ts:7-9`); a missing file is no error (`src/resumable.service.ts:122-124`).
- `cleanFilename`: removes `../`, `..\`, `..`, then replaces each run outside `[a-z0-9_\-.]` (case ignored) by `_` (`src/clean-filename.ts:7-11`).
- No preview: the `ResumablePreviewHandler` of the PHP is not ported.

## Parts

| File | Content | Read when |
|---|---|---|
| `service.md` | Each member of `ResumableService`, the paths, the answers. | before writing the controller |
| `protocol.md` | The fields of Resumable.js, the statuses it reads, the client side. | before wiring the client |
| `integration.md` | Installation, modules, controller, build, tests. | before plugging the package in |
| `extension.md` | Overridable points, what does not extend. | before extending |

A bare reference (`:n`) points into the file named last before it.
