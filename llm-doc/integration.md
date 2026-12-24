# nodejs-resumablejs — Integration

## Split

- Package: `ResumableService`, `ResumableError`, `cleanFilename`. No route, no container, no global state.
- `@blackcube/fileprovider`: the temporary system (`@bltmp`), local or S3; the thumbnails (`cover`, with `sharp`); the
  file type icons (`CacheFile.FILETYPE_ICONS_PATH`).
- `@blackcube/nestjs-resumablejs`: for NestJS, the module that provides the service and the abstract controller of the
  four routes.
- Application: builds one `FileProvider` and one `ResumableService` on it and keeps them (providers under NestJS, a
  module-level instance elsewhere); writes the routes — paths, guards, validation, statuses, multipart; answers a
  `ResumableError` with a 403; moves the files it keeps out of `@bltmp`.

## Installation

```bash
npm install @blackcube/resumablejs @blackcube/fileprovider
```

Peer: `@blackcube/fileprovider` ^1.0 (`package.json:45-47`). The `POST` needs a multipart parser: under
NestJS, Multer (`@nestjs/platform-express`). The thumbnails need `sharp` (`npm install sharp`), an optional peer of
`@blackcube/fileprovider`: without it an image is previewed as it is stored.

## What the application provides

```typescript
const fileProvider = new FileProvider({
    filesystems: {
        '@blfs': { type: FilesystemType.LOCAL, path: '/srv/app/files' },
        '@bltmp': { type: FilesystemType.LOCAL, path: '/srv/app/tmp' },
    },
});
const resumableService = new ResumableService(fileProvider, { thumbnailWidth: 200, thumbnailHeight: 200 });
```

| Element | Note |
|---|---|
| the `FileProvider` | with the temporary alias among its filesystems; under NestJS a provider (`provide: FileProvider, useFactory`) |
| the `ResumableService` | under NestJS a provider: `provide: ResumableService, useFactory: (fileProvider) => new ResumableService(fileProvider), inject: [FileProvider]` |
| the options | `thumbnailWidth`, `thumbnailHeight` (200), `filetypeIconAlias` (a folder with its last `/`): all optional |
| the input of the routes | the four fields of `IResumableChunk` as strings, the five others accepted |
| `GET` | `handleTestChunk`, 200 or 204 |
| `POST` | the chunk as `file` (`FileInterceptor('file')` under NestJS), `handleUploadChunk(chunk, file.buffer)` |
| `GET` preview | `name` checked (400), `handlePreview(name, original === '1')`; `null` → 404; else the stream with `Content-Type: mimeType`, `Content-Disposition: inline; filename="<filename>"`, `Content-Length: length` when told (`StreamableFile` under NestJS) |
| `DELETE` | `deleteTmpFile(name)`, 204; a `ResumableError` answered 403 (`ForbiddenException` under NestJS) |
| the move | `FileProvider.move('@bltmp/<name>', …)` when the form is posted |

## Build

| Script (`package.json:48-55`) | Does |
|---|---|
| `npm run build` | `rimraf ./dist`, `tsc --emitDeclarationOnly`, `rollup -c` (`@blackcube/*`, `node:*` external): `dist/index.cjs`, `dist/index.es.js`, `dist/types/` |
| `npm publish` | `prepublishOnly`: `npm run build` first, so the published `dist/` is built from the published `src/` |
| `npm test` | Jest in ES-module mode (`node --experimental-vm-modules`) |

## Tests

- `tests/resumable-service.spec.ts`: a real `FileProvider` on two local folders of a temporary root, as the Cests of
  the PHP. No mock. 8 tests.
- `tests/resumable-preview.spec.ts`: the preview against `tests/php-resumable-preview.json`, measured on the PHP 8.5
  with GD — 88 calls of `ResumableService::getPreview()` played on `getPreview`, 97 answers of
  `ResumablePreviewHandler` played on `handlePreview`, over 22 stored files; the thumbnails by `sharp` (a development
  dependency). 2 tests. On 2026-12-24: 10 passed.
- The client side: `@blackcube/aurelia-bridge-resumablejs` runs its browser tests against the PHP `blackcube/resumable`,
  not against this package.

## Differences of form with the PHP package

| PHP | Here |
|---|---|
| `ResumableService` found through the container, its handlers given | `new ResumableService(fileProvider, options)`; the routes are the application's |
| `ResumableConfig` (chunk size, endpoints, thumbnail, icons) | `IResumableOptions`: the thumbnail and the icons; the chunk size and the endpoints are the client's and the routes' |
| `InvalidArgumentException`, `PathTraversalDetected` in `deleteTmpFile` | `ResumableError` |
| `ResumablePreviewHandler` | `handlePreview`, without the HTTP: `null` for its 404, its 400 left to the route |
| `filetypeIconAlias`, an alias of Yii | a folder of the disk |
| 404 when the folder of the icons has neither the icon nor `file.png` | the icon of `@blackcube/fileprovider` |
| `getPreview()` returns an array with a PHP stream | `IResumablePreview` with a `Readable` |
