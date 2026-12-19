# nodejs-resumablejs — Integration

## Split

- Package: `ResumableService`, `ResumableError`, `cleanFilename`. No route, no configuration, no container, no global
  state.
- `@blackcube/nodejs-fileprovider`: the temporary system (`@bltmp`), local or S3.
- Application: builds one `FileProvider` and one `ResumableService` on it and keeps them (providers under NestJS, a
  module-level instance elsewhere); writes the routes — paths, guards, validation, statuses, multipart; answers a
  `ResumableError` with a 403; moves the files it keeps out of `@bltmp`.

## Installation

```bash
npm install @blackcube/nodejs-resumablejs @blackcube/nodejs-fileprovider
```

Peer: `@blackcube/nodejs-fileprovider` ^1.0.0 (`package.json:44-46`). The `POST` needs a multipart parser: under
NestJS, Multer (`@nestjs/platform-express`).

## What the application provides

```typescript
const fileProvider = new FileProvider({
    filesystems: {
        '@blfs': { type: FilesystemType.LOCAL, path: '/srv/app/files' },
        '@bltmp': { type: FilesystemType.LOCAL, path: '/srv/app/tmp' },
    },
});
const resumableService = new ResumableService(fileProvider);
```

| Element | Note |
|---|---|
| the `FileProvider` | with the temporary alias among its filesystems; under NestJS a provider (`provide: FileProvider, useFactory`) |
| the `ResumableService` | under NestJS a provider: `provide: ResumableService, useFactory: (fileProvider) => new ResumableService(fileProvider), inject: [FileProvider]` |
| the input of the routes | the four fields of `IResumableChunk` as strings, the five others accepted |
| `GET` | `handleTestChunk`, 200 or 204 |
| `POST` | the chunk as `file` (`FileInterceptor('file')` under NestJS), `handleUploadChunk(chunk, file.buffer)` |
| `DELETE` | `deleteTmpFile(name)`, 204; a `ResumableError` answered 403 (`ForbiddenException` under NestJS) |
| the move | `FileProvider.move('@bltmp/<name>', …)` when the form is posted |

## Build

| Script (`package.json:47-54`) | Does |
|---|---|
| `npm run build` | `rimraf ./dist`, `tsc --emitDeclarationOnly`, `rollup -c` (`@blackcube/*`, `node:*` external): `dist/index.cjs`, `dist/index.es.js`, `dist/types/` |
| `npm publish` | `prepublishOnly`: `npm run build` first, so the published `dist/` is built from the published `src/` |
| `npm test` | Jest in ES-module mode (`node --experimental-vm-modules`) |

## Tests

- `tests/resumable-service.spec.ts`: a real `FileProvider` on two local folders of a temporary root, as the Cests of
  the PHP. No mock. On 2026-12-18: 8 passed.
- The client side: `@blackcube/aurelia-bridge-resumablejs` runs its browser tests against the PHP `blackcube/resumable`,
  not against this package.

## Differences of form with the PHP package

| PHP | Here |
|---|---|
| `ResumableService` found through the container, its handlers given | `new ResumableService(fileProvider)`; the routes are the application's |
| `InvalidArgumentException`, `PathTraversalDetected` in `deleteTmpFile` | `ResumableError` |
| the preview (`ResumablePreviewHandler`) | not ported |
