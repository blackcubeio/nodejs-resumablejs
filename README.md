# @blackcube/resumablejs

Node port of resumable (`blackcube/resumable`, PHP): the server side of Resumable.js, on the temporary storage of
`@blackcube/fileprovider`. The chunks land in `@bltmp/<identifier>/`; once they are all there, the file is
assembled in `@bltmp/<clean name>` and the chunks disappear; a stored file is previewed — a thumbnail, the file
itself, or the icon of its type. The package gives the service of the routes, not the routes: the application keeps
its server, its paths, its guards and its validation. No framework — under NestJS, `@blackcube/nestjs-resumablejs`
gives the module and the routes.

Documentation: [docs/](docs/index.md) for developers, [llm-doc/](llm-doc/index.md) for LLMs — both shipped in the
package.

## Installation

```bash
npm install @blackcube/resumablejs @blackcube/fileprovider
```

The thumbnails are made by `sharp`, an optional peer of `@blackcube/fileprovider`: `npm install sharp`. Without it an
image is previewed as it is stored.

## Usage

```typescript
import { FileProvider, FilesystemType } from '@blackcube/fileprovider';
import { ResumableService } from '@blackcube/resumablejs';

const fileProvider = new FileProvider({
    filesystems: {
        '@blfs': { type: FilesystemType.LOCAL, path: '/srv/app/files' },
        '@bltmp': { type: FilesystemType.LOCAL, path: '/srv/app/tmp' },
    },
});
const resumableService = new ResumableService(fileProvider);

const exists = await resumableService.handleTestChunk(chunk);             // GET: true → 200, false → 204
const result = await resumableService.handleUploadChunk(chunk, contents); // POST: { complete, finalFilename }
const preview = await resumableService.handlePreview('@bltmp/cv.pdf');    // GET: { stream, mimeType, filename }, null → 404
await resumableService.deleteTmpFile('@bltmp/cv.pdf');                     // DELETE: a refusal outside @bltmp, isRefusal(error) → 403
```

The PHP is the reference: the numbers Resumable.js sends are cast as its `(int)` casts them, the chunks are assembled
in the order of its `natsort()`, a deletion deletes and refuses what its `deleteTmpFile()` deletes and refuses.

| Route | Method | |
|---|---|---|
| `GET` | `handleTestChunk(chunk)` | [docs/routes.md](docs/routes.md) |
| `POST` | `handleUploadChunk(chunk, contents)` | [docs/routes.md](docs/routes.md) |
| `GET` (preview) | `handlePreview(name, original)` | [docs/routes.md](docs/routes.md) |
| `DELETE` | `deleteTmpFile(name)` | [docs/routes.md](docs/routes.md) |

The size of a thumbnail and the folder of the file type icons are options of the service:
`new ResumableService(fileProvider, { thumbnailWidth: 320, thumbnailHeight: 240 })` — 200 × 200 and the icons of
`@blackcube/fileprovider` by default.

The routes under NestJS, and what Resumable.js sends and reads: [docs/installation.md](docs/installation.md),
[docs/protocol.md](docs/protocol.md).

## Related packages

| Package | |
|---|---|
| [`blackcube/resumable`](https://packagist.org/packages/blackcube/resumable) ([GitHub](https://github.com/blackcubeio/resumable)) | the PHP original |
| [`@blackcube/nestjs-resumablejs`](https://www.npmjs.com/package/@blackcube/nestjs-resumablejs) ([GitHub](https://github.com/blackcubeio/nestjs-resumablejs)) | the module and the routes of this service for a NestJS application |
| [`@blackcube/fileprovider`](https://www.npmjs.com/package/@blackcube/fileprovider) ([GitHub](https://github.com/blackcubeio/nodejs-fileprovider)) | the filesystems under aliases, the thumbnails, the file type icons |
| [`@blackcube/php-compat`](https://www.npmjs.com/package/@blackcube/php-compat) ([GitHub](https://github.com/blackcubeio/nodejs-php-compat)) | the casts and the natural order of the PHP |
| [`@blackcube/aurelia-bridge-resumablejs`](https://www.npmjs.com/package/@blackcube/aurelia-bridge-resumablejs) ([GitHub](https://github.com/blackcubeio/aurelia-bridge-resumablejs)) | the client, Aurelia 2 |
| [`blackcube-resumablejs`](https://crates.io/crates/blackcube-resumablejs) ([GitHub](https://github.com/blackcubeio/rust-resumable)) | the same service in Rust |

## Tests

`npm test`: a real `FileProvider` on two local folders in a temporary folder, no mock. The service is played against
what the PHP was measured to answer: its cases of the chunks, the assembly, the deletion, the names and the numbers
(`tests/php-resumable.json`), and its preview (`tests/php-resumable-preview.json`) — 88 previews of its service and 97
answers of its handler, over 22 stored files.

## License

BSD-3-Clause, see [LICENSE.md](LICENSE.md).
