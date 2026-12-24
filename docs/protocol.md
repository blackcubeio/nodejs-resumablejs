# Protocol

## What Resumable.js sends

Every request carries these fields — in the query of the `GET`, in the multipart body of the `POST`:

| Field | The service reads it |
|---|---|
| `resumableIdentifier` | yes: the folder of the chunks |
| `resumableFilename` | yes: the name, cleaned |
| `resumableChunkNumber` | yes: from 1 |
| `resumableTotalChunks` | yes: the file is complete when they are all there |
| `resumableChunkSize`, `resumableCurrentChunkSize`, `resumableTotalSize`, `resumableType`, `resumableRelativePath` | no |

The `POST` carries the chunk as `file`. The identifier is built by Resumable from the size and the name of the file.

## What Resumable.js reads

| Answer | Effect on the client |
|---|---|
| `GET` `200` or `201` | the chunk is skipped |
| `GET` another status | the chunk is sent |
| `POST` `200` or `201` | the next chunk; the answer of the last one is the result of the file |
| `POST` another status | the upload fails (with `@blackcube/aurelia-bridge-resumablejs`: no retry, an error toast) |

## With `@blackcube/aurelia-bridge-resumablejs`

| Option of `blak-upload` | Route |
|---|---|
| `endpoint: /uploads` | `GET` and `POST` |
| `preview-endpoint: /uploads/preview?name=__name__` | `GET`: `__name__` replaced by the URL-encoded full name; the link of a file adds `&original=1` |
| `delete-endpoint: /uploads/__name__` | `DELETE`: `__name__` replaced by the URL-encoded full name, `%40bltmp%2Fcv.pdf`, decoded by Express into `@bltmp/cv.pdf` |

- The bridge reads `finalFilename` in the answer of the last chunk: without it, an error toast and nothing joins the
  field.
- Each request of the upload and of the deletion carries the headers of `@blackcube/aurelia-api` (its codecs:
  `Authorization`…) and `X-CSRF-Token`: the guards of the application read them as on any route.
- The requests of the preview are the browser's — the `fetch` of an SVG, the source of an `<img>` for any other file,
  the link of a file: they carry the cookies of the page, not the headers of `@blackcube/aurelia-api`. A guard that
  reads `Authorization` refuses them.
- Without `preview-endpoint`, the list shows the file type icon of the page.
