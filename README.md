# @blackcube/nodejs-resumablejs

Node port of resumable (`blackcube/resumable`, PHP): the server side of Resumable.js, on the temporary storage of
`@blackcube/nodejs-fileprovider`. The chunks land in `@bltmp/<identifier>/`; once they are all there, the file is
assembled in `@bltmp/<clean name>` and the chunks disappear. No framework.

The package gives the service of the routes, not the routes: the application keeps its server, its paths, its guards
and its validation.

Documentation: [docs/](docs/index.md) for developers, [llm-doc/](llm-doc/index.md) for LLMs.

## Installation

```bash
npm install @blackcube/nodejs-resumablejs @blackcube/nodejs-fileprovider
```

Peer dependency: `@blackcube/nodejs-fileprovider` `^1.0.0`.

## Quickstart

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
```

## The routes, under NestJS

The application provides the `FileProvider` and the `ResumableService`, and turns a `ResumableError` into a 403.
`UploadChunk` is its validated input, with the four `resumable*` fields of `IResumableChunk`.

```typescript
import { FileProvider, FilesystemType } from '@blackcube/nodejs-fileprovider';
import { type IResumableChunkResult, ResumableError, ResumableService } from '@blackcube/nodejs-resumablejs';

@Controller('uploads')
export class UploadsController {
    constructor(
        private readonly resumableService: ResumableService,
    ) {
    }

    /** Resumable tests a chunk before sending it: 200 when it is already there, 204 otherwise. */
    @Get()
    async test(@Query() chunk: UploadChunk, @Res({ passthrough: true }) response: Response): Promise<void> {
        response.status(await this.resumableService.handleTestChunk(chunk) === true ? HttpStatus.OK : HttpStatus.NO_CONTENT);
    }

    @Post()
    @UseInterceptors(FileInterceptor('file'))
    upload(@Body() chunk: UploadChunk, @UploadedFile() file: Express.Multer.File): Promise<IResumableChunkResult> {
        return this.resumableService.handleUploadChunk(chunk, file.buffer);
    }

    /** The full name, `@bltmp/…`: 403 outside the temporary storage. */
    @Delete(':name')
    @HttpCode(HttpStatus.NO_CONTENT)
    async delete(@Param('name') name: string): Promise<void> {
        try {
            await this.resumableService.deleteTmpFile(name);
        } catch (error: unknown) {
            let raised = error;

            if (error instanceof ResumableError) {
                raised = new ForbiddenException(error.message);
            }

            throw raised;
        }
    }
}

@Module({
    controllers: [
        UploadsController,
    ],
    providers: [
        {
            provide: FileProvider,
            useFactory: (): FileProvider => new FileProvider({
                filesystems: {
                    '@blfs': {
                        type: FilesystemType.LOCAL,
                        path: '/srv/app/files',
                    },
                    '@bltmp': {
                        type: FilesystemType.LOCAL,
                        path: '/srv/app/tmp',
                    },
                },
            }),
        },
        {
            provide: ResumableService,
            useFactory: (fileProvider: FileProvider): ResumableService => new ResumableService(fileProvider),
            inject: [
                FileProvider,
            ],
        },
    ],
})
export class UploadsModule {}
```

An application that already provides its `FileProvider` keeps that one: only the `ResumableService` provider is added.

On the client, `blak-upload` (`@blackcube/aurelia-bridge-resumablejs`): its `endpoint` is the route of the test and the
upload, its `delete-endpoint` carries `__name__`, replaced by the full name.

| | |
|---|---|
| `handleTestChunk(chunk)` | the `GET` of Resumable: `true` when the chunk is already there — 200 —, `false` otherwise — 204 |
| `handleUploadChunk(chunk, contents)` | the `POST`: the chunk saved when missing, the file assembled when the last one arrives — `{ complete, finalFilename }` |
| `deleteTmpFile(name)` | `@bltmp/<name>` deleted, no error when already gone; a `ResumableError` for another alias, a sub-folder or a climb |
| `saveChunk`, `chunkExists`, `isComplete`, `assemble` | the steps, for a file received in one piece: `saveChunk(identifier, name, 1, buffer)`, then `assemble(identifier, name)` — the name cleaned first |
| `cleanFilename(name)` | the directory climbs removed, everything but letters, digits, `_`, `-` and `.` replaced by `_` |

Not in the port: the preview (`getPreview`, the thumbnails).

## Related packages

| Package | |
|---|---|
| [`blackcube/resumable`](https://packagist.org/packages/blackcube/resumable) ([GitHub](https://github.com/blackcubeio/resumable)) | the PHP original: the same chunks, the same names, the same answers, and the preview |
| [`@blackcube/nodejs-fileprovider`](https://www.npmjs.com/package/@blackcube/nodejs-fileprovider) ([GitHub](https://github.com/blackcubeio/nodejs-fileprovider)) | the storage: the temporary system `@bltmp`, local or S3 |
| [`@blackcube/aurelia-bridge-resumablejs`](https://www.npmjs.com/package/@blackcube/aurelia-bridge-resumablejs) ([GitHub](https://github.com/blackcubeio/aurelia-bridge-resumablejs)) | the Aurelia 2 client: `blak-upload` sends the chunks with Resumable.js and reads `finalFilename` |

## Scripts

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # a real FileProvider on two local folders in a temporary folder, no mock
```

## License

BSD-3-Clause — see [LICENSE.md](LICENSE.md).
