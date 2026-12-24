# nodejs-resumablejs — Protocol

## Requests of Resumable.js

| Request | Fields | Route of the application (NestJS) | Service |
|---|---|---|---|
| `GET <endpoint>` | query: `resumableChunkNumber`, `resumableChunkSize`, `resumableCurrentChunkSize`, `resumableTotalSize`, `resumableType`, `resumableIdentifier`, `resumableFilename`, `resumableRelativePath`, `resumableTotalChunks` | `@Get()`, `@Query()` | `handleTestChunk` → `true`: 200, `false`: 204 |
| `POST <endpoint>` | multipart: the same fields, the chunk as `file` | `@Post()`, `FileInterceptor('file')` | `handleUploadChunk(chunk, file.buffer)` → JSON |
| `DELETE <delete-endpoint>` | the full name in the path, URL-encoded | `@Delete(':name')` | `deleteTmpFile(name)` → 204; an error `isRefusal` tells → 403 |

The service reads four fields (`src/resumable.interfaces.ts:11-16`); a validated input that refuses unknown fields must
declare the five others. Express 5 decodes `:name`: `%40bltmp%2Fcv.pdf` → `@bltmp/cv.pdf` (measured on 5.2.1).

## Request of the preview

Not a request of Resumable.js: the client (`@blackcube/aurelia-bridge-resumablejs`) asks it for each file of its list.

| Request | Fields | Route of the application (NestJS) | Service |
|---|---|---|---|
| `GET <preview-endpoint>` | query: `name` (the full name, URL-encoded), `original=1` on the link of a file | `@Get('preview')`, `@Query('name')`, `@Query('original')` | `handlePreview(name, original === '1')` → the stream and its headers; `null`: 404; no `name`: 400 |

## Statuses read by Resumable.js

| Request | Status | Effect |
|---|---|---|
| test | 200, 201 | chunk skipped |
| test | other | chunk sent |
| chunk | 200, 201 | next chunk; the last answer completes the file |
| chunk | other | error (the bridge sets no retry) |

## Client: `@blackcube/aurelia-bridge-resumablejs`

| Option | Value |
|---|---|
| `endpoint` | the route of `GET` and `POST` |
| `delete-endpoint` | the `DELETE` route with `__name__`, replaced by `encodeURIComponent('@bltmp/<name>')` |
| `preview-endpoint` | the preview route with `__name__`, replaced the same way: `/uploads/preview?name=__name__`; the link of a file appends `&original=1`; none: the list shows the type icon of the page |

- The bridge reads `finalFilename` of the last answer; the field holds `@bltmp/<finalFilename>`.
- The requests of the upload and of the deletion carry the headers of `@blackcube/aurelia-api` and `X-CSRF-Token`, for
  the guards of the application.
- The requests of the preview are the browser's — `fetch` for a `.svg`, the `src` of an `<img>` otherwise, the `href`
  of the link: the cookies of the page, no header of `@blackcube/aurelia-api`.
