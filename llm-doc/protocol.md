# nodejs-resumablejs — Protocol

## Requests of Resumable.js

| Request | Fields | Route of the application (NestJS) | Service |
|---|---|---|---|
| `GET <endpoint>` | query: `resumableChunkNumber`, `resumableChunkSize`, `resumableCurrentChunkSize`, `resumableTotalSize`, `resumableType`, `resumableIdentifier`, `resumableFilename`, `resumableRelativePath`, `resumableTotalChunks` | `@Get()`, `@Query()` | `handleTestChunk` → `true`: 200, `false`: 204 |
| `POST <endpoint>` | multipart: the same fields, the chunk as `file` | `@Post()`, `FileInterceptor('file')` | `handleUploadChunk(chunk, file.buffer)` → JSON |
| `DELETE <delete-endpoint>` | the full name in the path, URL-encoded | `@Delete(':name')` | `deleteTmpFile(name)` → 204; `ResumableError` → 403 |

The service reads four fields (`src/resumable.interfaces.ts:9-14`); a validated input that refuses unknown fields must
declare the five others. Express 5 decodes `:name`: `%40bltmp%2Fcv.pdf` → `@bltmp/cv.pdf` (measured on 5.2.1).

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
| `preview-endpoint` | none in the port: the application's own route, or nothing (the list shows the type icon) |

- The bridge reads `finalFilename` of the last answer; the field holds `@bltmp/<finalFilename>`.
- Every request carries the headers of `@blackcube/aurelia-api` and `X-CSRF-Token`, for the guards of the application.
