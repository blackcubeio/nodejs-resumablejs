# The routes

The routes are the application's: these are the calls they make and what they answer.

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
| Does | saves the chunk when it is missing (a chunk received twice keeps its first copy); when all `resumableTotalChunks` chunks are there, assembles them in the natural order of their names (`part10` after `part9`, the `natsort` of the PHP) into `@bltmp/<clean name>` and deletes the `<identifier>` folder |
| Answers | `{ complete, finalFilename }`: `complete: false`, `finalFilename: null` until the last chunk; then `true` and the clean name |

The client reads `finalFilename` of the last answer: the file is `@bltmp/<finalFilename>`.

`resumableChunkNumber` and `resumableTotalChunks` are strings, cast as `(int)` of the PHP casts them: `1abc` is 1,
`1e3` is 1000, `abc` is 0 — its chunk is `<clean name>.part0`.

A file of the same clean name assembled again lands on the same path.

## Preview a file — `GET`

| | |
|---|---|
| Receives | the query: `name`, the full name of a stored file — `@bltmp/<name>`, or any other alias of the `FileProvider` —, and `original` |
| Calls | `handlePreview(name, original === '1')` |
| Answers | the stream of the preview, `Content-Type: <mimeType>`, `Content-Disposition: inline; filename="<filename>"`, `Content-Length: <length>` when it is told; `404` when the preview is `null`; `400` without `name` — the route's own check |

What the preview is depends on the extension of the name:

| File | `handlePreview` gives |
|---|---|
| `svg` | the file as it is, `mimeType` `image/svg+xml` |
| `png`, `jpg`, `jpeg`, `gif`, `webp`, `avif` | a thumbnail of the size of the options (200 × 200 by default), in the format of the image; the image as it is stored when `original` is asked; `mimeType` the type of the stored file |
| any other file that exists | the icon of its extension: a PNG, `filename` `icon.png`, `length` its size |
| a file that does not exist, a name without an alias of the `FileProvider`, a directory | `null` |

- The thumbnail covers the box: resized to fill it, the overflow cut around the centre (`cover` of
  `@blackcube/fileprovider`). It needs `sharp`; without it the image comes as it is stored.
- The icon is `<extension>.png` of the folder of the options (`filetypeIconAlias`), its `file.png` otherwise, then the
  icons of `@blackcube/fileprovider`. A file without an extension, or with one that has no icon, gets `file.png`.
- A file named as an image that is not one makes the thumbnail fail: `handlePreview` rejects, and resolves with
  `original`.
- The name is not encoded in `Content-Disposition` by the PHP: `été.jpg` is `filename="été.jpg"`.

`getPreview(name, original)` is the step under it — the stream, the MIME type of the stored file and its name,
whatever the file: no icon, no forced type. It rejects for a stored file whose type cannot be told — a text without a
known extension —, as the PHP raises; `handlePreview` answers an icon for such a file.

## Delete a temporary file — `DELETE`

| | |
|---|---|
| Receives | the full name, `@bltmp/<name>` (a path parameter, URL-encoded by the client) |
| Calls | `deleteTmpFile(name)` |
| Does | deletes the file, in a sub-folder of `@bltmp` too; a file already gone and a folder are no error, and nothing is deleted |
| Refuses | a name that does not start with `@bltmp/` — another alias, no alias, `@bltmp` alone —: `ResumableError`, `Can only delete temporary files` |
| Refuses | a path that climbs out of the storage (`@bltmp/../outside.txt`): the error of the `FileProvider`, whose `cause` is the `PathTraversalDetected` of Flystorage |
| Answers | `204`; `403` for the two refusals — `isRefusal(error)` tells them; any other error is rethrown |

This is `deleteTmpFile` of the PHP, and what its `ResumableDeleteHandler` catches
(`\InvalidArgumentException|PathTraversalDetected`). The route is written out in
[installation.md](installation.md#write-the-routes).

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
| `assemble(identifier, filename)` | the chunks of that file, in the natural order of their names, as one stream; the folder deleted; returns the clean name |

`filename` is clean: `saveChunk('import-1', cleanFilename(name), 1, buffer)`, then `assemble('import-1', cleanName)`.
