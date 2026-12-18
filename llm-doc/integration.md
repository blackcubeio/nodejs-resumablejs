# nestjs-resumablejs — Integration

## Split

- Package: `ResumableModule`, `ResumableService`, `cleanFilename`. No route, no configuration.
- `@blackcube/nestjs-fileprovider`: the temporary system (`@bltmp`), local or S3.
- Application: imports `FileProviderModule` (root) and `ResumableModule` (module of the controller); writes the
  controller — paths, guards, validation, statuses, Multer; moves the files it keeps out of `@bltmp`.

## Installation

```bash
npm install @blackcube/nestjs-resumablejs @blackcube/nestjs-fileprovider
```

Peers: `@blackcube/nestjs-fileprovider` ^1.0.0, `@nestjs/common` ^12.1.3 (`package.json:49-52`). The `POST` needs
Multer: `@nestjs/platform-express`.

## What the application provides

| Element | Note |
|---|---|
| `FileProviderModule.forRoot()` / `forRootAsync()` | with the temporary alias among its filesystems |
| the input of the routes | the four fields of `IResumableChunk` as strings, the five others accepted |
| `GET` | `handleTestChunk`, 200 or 204 |
| `POST` | `FileInterceptor('file')`, `handleUploadChunk(chunk, file.buffer)` |
| `DELETE` | `deleteTmpFile(name)`, `@HttpCode(204)`; the `ForbiddenException` answers 403 |
| the move | `FileProvider.move('@bltmp/<name>', …)` when the form is posted |

## Build

| Script (`package.json:53-59`) | Does |
|---|---|
| `npm run build` | `rimraf ./dist`, `tsc --emitDeclarationOnly`, `rollup -c` (`@nestjs/*`, `@blackcube/*`, `node:*` external): `dist/index.cjs`, `dist/index.es.js`, `dist/types/` |
| `npm test` | Jest in ES-module mode (`node --experimental-vm-modules`) |

## Tests

- `src/resumable.service.spec.ts`: a NestJS testing module with the global `FileProviderModule` on two local folders
  of a temporary root and `ResumableModule`, as the Cests of the PHP. No mock. On 2026-12-18: 8 passed.
- The client side: `@blackcube/aurelia-bridge-resumablejs` runs its browser tests against the PHP `blackcube/resumable`,
  not against this package.
