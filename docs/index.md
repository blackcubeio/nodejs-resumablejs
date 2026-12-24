# Documentation — @blackcube/resumablejs

The server side of Resumable.js for a Node application — the port of `blackcube/resumable` (PHP): the chunks tested,
received and assembled in the temporary storage of `@blackcube/fileprovider`, a stored file previewed, the temporary
file deleted on demand. The package gives the service of the routes; the routes stay the application's. No framework:
the examples use NestJS, any Node server calls the same methods — and under NestJS, `@blackcube/nestjs-resumablejs`
gives the routes ready.

## What this package gives you

```
  Resumable.js (@blackcube/aurelia-bridge-resumablejs)
     GET  /uploads?resumableChunkNumber=3&…        is chunk 3 there?
     POST /uploads  multipart: resumable* + file   chunk 3
     GET  /uploads/preview?name=%40bltmp%2Fcv.pdf  the preview of the file
     DELETE /uploads/%40bltmp%2Fcv.pdf             the temporary file
            │
            ▼  the routes of the application (its paths, its guards, its validation)
  ResumableService
     handleTestChunk(chunk)          → true: 200, false: 204
     handleUploadChunk(chunk, bytes) → @bltmp/<identifier>/cv.pdf.part3
                                       the last one: @bltmp/cv.pdf, the chunks deleted
                                       → { complete: true, finalFilename: 'cv.pdf' }
     handlePreview('@bltmp/cv.pdf')  → { stream, mimeType, filename }: a thumbnail, the file, an icon
                                       null: 404
     deleteTmpFile('@bltmp/cv.pdf')  → deleted; a refusal (isRefusal) outside @bltmp: 403
            │
            ▼
  FileProvider (@blackcube/fileprovider), the system of @bltmp: local or S3
```

Two parts:

- **The service** — `ResumableService`, built on the application's `FileProvider`: the four operations of the routes,
  and their steps for a file received another way.
- **The routes** — the application's: they read the request, call the service, answer.

## Contents

| File | Topic |
|---|---|
| [installation.md](installation.md) | Install, build the service, write the routes |
| [routes.md](routes.md) | Each route: what it receives, what the service does, what it answers |
| [protocol.md](protocol.md) | What Resumable.js sends, what it reads, the client side (`@blackcube/aurelia-bridge-resumablejs`) |

## When to use what

| You want to… | Use |
|---|---|
| Receive files from Resumable.js | routes with `handleTestChunk` (`GET`) and `handleUploadChunk` (`POST`) |
| Show what was uploaded | `handlePreview(name, original)` on a `GET` route: a thumbnail, an SVG, the icon of the file type |
| Read a stored file as it is, or its thumbnail, elsewhere than in a route | `getPreview(name, original)` |
| Let the client remove a file it uploaded | `deleteTmpFile(name)` on a `DELETE` route, an error `isRefusal` tells answered with a 403 |
| Keep the file once the form is posted | `FileProvider.move('@bltmp/<name>', '@blfs/…')` |
| Assemble a file received in one piece | `saveChunk(identifier, name, 1, buffer)`, then `assemble(identifier, name)` |
| Clean a name sent by a browser | `cleanFilename(name)` |

## Conventions

- **The routes are the application's.** Paths, guards, validation, statuses: the package never declares a route.
- **Everything goes through the `FileProvider`.** The service never touches a disk: `@bltmp` is local or S3, as the
  application configures it. The file type icons alone are read in their folder.
- **The temporary storage only, to write.** The chunks, the assembled file and the deletions stay in `@bltmp`; the
  application moves what it keeps. A preview reads a file under any alias of the `FileProvider`.
- **The PHP is the reference.** The chunk paths, the clean name, the cast of the numbers, the natural order of the
  chunks, what a deletion deletes and refuses, what a preview answers: as in `blackcube/resumable`, and tested against
  what it was measured to answer (`tests/php-resumable.json`, `tests/php-resumable-preview.json`).
