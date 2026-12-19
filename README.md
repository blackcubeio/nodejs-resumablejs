# @blackcube/nodejs-resumablejs

Node port of resumable (`blackcube/resumable`, PHP): the server side of Resumable.js, on the temporary storage of
`@blackcube/nodejs-fileprovider`. The chunks land in `@bltmp/<identifier>/`; once they are all there, the file is
assembled in `@bltmp/<clean name>` and the chunks disappear. The package gives the service of the routes, not the
routes: the application keeps its server, its paths, its guards and its validation. No framework.

Documentation: [docs/](docs/index.md) for developers, [llm-doc/](llm-doc/index.md) for LLMs — both shipped in the
package.

## Installation

```bash
npm install @blackcube/nodejs-resumablejs @blackcube/nodejs-fileprovider
```

## Usage

```typescript
import { FileProvider, FilesystemType } from '@blackcube/nodejs-fileprovider';
import { ResumableService } from '@blackcube/nodejs-resumablejs';

const fileProvider = new FileProvider({
    filesystems: {
        '@blfs': { type: FilesystemType.LOCAL, path: '/srv/app/files' },
        '@bltmp': { type: FilesystemType.LOCAL, path: '/srv/app/tmp' },
    },
});
const resumableService = new ResumableService(fileProvider);

const exists = await resumableService.handleTestChunk(chunk);             // GET: true → 200, false → 204
const result = await resumableService.handleUploadChunk(chunk, contents); // POST: { complete, finalFilename }
await resumableService.deleteTmpFile('@bltmp/cv.pdf');                     // DELETE: ResumableError outside @bltmp
```

| Route | Method | |
|---|---|---|
| `GET` | `handleTestChunk(chunk)` | [docs/routes.md](docs/routes.md) |
| `POST` | `handleUploadChunk(chunk, contents)` | [docs/routes.md](docs/routes.md) |
| `DELETE` | `deleteTmpFile(name)` | [docs/routes.md](docs/routes.md) |

The routes under NestJS, and what Resumable.js sends and reads: [docs/installation.md](docs/installation.md),
[docs/protocol.md](docs/protocol.md).

## Related packages

| Package | |
|---|---|
| [`blackcube/resumable`](https://packagist.org/packages/blackcube/resumable) ([GitHub](https://github.com/blackcubeio/resumable)) | the PHP original |
| [`@blackcube/aurelia-bridge-resumablejs`](https://www.npmjs.com/package/@blackcube/aurelia-bridge-resumablejs) ([GitHub](https://github.com/blackcubeio/aurelia-bridge-resumablejs)) | the client, Aurelia 2 |

## Tests

`npm test`: a real `FileProvider` on two local folders in a temporary folder, no mock.

## License

BSD-3-Clause, see [LICENSE.md](LICENSE.md).
