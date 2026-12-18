# The routes

The controller is the application's: these are the calls it makes and what it answers.

## Test a chunk — `GET`

Resumable.js asks, before each chunk, whether the server already has it: resuming an upload skips what arrived.

| | |
|---|---|
| Receives | the query: `resumableIdentifier`, `resumableFilename`, `resumableChunkNumber` (strings) |
| Calls | `handleTestChunk(chunk)`: `true` when `@bltmp/<identifier>/<clean name>.part<n>` exists |
| Answers | `200` when `true`, `204` when `false` — any status but 200 and 201 makes Resumable send the chunk |

## Upload a chunk — `POST`

| | |
|---|---|
| Receives | a multipart body: the `resumable*` fields, the chunk as `file` |
| Calls | `handleUploadChunk(chunk, file.buffer)` |
| Does | saves the chunk when it is missing (a chunk received twice keeps its first copy); when all `resumableTotalChunks` chunks are there, assembles them in numeric order into `@bltmp/<clean name>` and deletes the `<identifier>` folder |
| Answers | `{ complete, finalFilename }`: `complete: false`, `finalFilename: null` until the last chunk; then `true` and the clean name |

The client reads `finalFilename` of the last answer: the file is `@bltmp/<finalFilename>`.

A file of the same clean name assembled again lands on the same path.

## Delete a temporary file — `DELETE`

| | |
|---|---|
| Receives | the full name, `@bltmp/<name>` (a path parameter, URL-encoded by the client) |
| Calls | `deleteTmpFile(name)` |
| Does | deletes the file; a file already gone is no error |
| Refuses | another alias, no alias, a sub-folder, a climb (`..`): `ForbiddenException`, `Can only delete temporary files` — 403 |
| Answers | `204` (`@HttpCode`) |

## The names

`cleanFilename(name)` — identical to the PHP: the directory climbs (`../`, `..\`, `..`) removed, every run of characters
other than letters, digits, `_`, `-` and `.` replaced by one `_`. `résumé final.pdf` becomes `r_sum_final.pdf`. The
identifier sent by Resumable is cleaned the same way for the name of the chunks folder.

## The steps

For a file received another way (a single `POST`, an import), the steps are public:

| Method | |
|---|---|
| `chunkExists(identifier, filename, chunkNumber)` | |
| `saveChunk(identifier, filename, chunkNumber, buffer)` | creates the `<identifier>` folder when needed |
| `isComplete(identifier, filename, totalChunks)` | every chunk from 1 to `totalChunks`; never with 0 |
| `assemble(identifier, filename)` | the chunks of that file, in numeric order, as one stream; the folder deleted; returns the clean name |

`filename` is clean: `saveChunk('import-1', cleanFilename(name), 1, buffer)`, then `assemble('import-1', cleanName)`.
