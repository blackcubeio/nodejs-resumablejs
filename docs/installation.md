# Installation

## npm

```bash
npm install @blackcube/nodejs-resumablejs @blackcube/nodejs-fileprovider
```

Peer dependency: `@blackcube/nodejs-fileprovider` `^1.0.0`. The upload route reads a multipart body: under NestJS,
`@nestjs/platform-express` (Multer), as any NestJS upload.

## Build the service

One `FileProvider` with a temporary system (`@bltmp` by default), one `ResumableService` on it:

```typescript
import { FileProvider, FilesystemType } from '@blackcube/nodejs-fileprovider';
import { ResumableService } from '@blackcube/nodejs-resumablejs';

const fileProvider = new FileProvider({
    filesystems: {
        '@blfs': { type: FilesystemType.LOCAL, path: '/var/app/files' },
        '@bltmp': { type: FilesystemType.LOCAL, path: '/var/app/runtime' },
    },
});
const resumableService = new ResumableService(fileProvider);
```

See the documentation of `@blackcube/nodejs-fileprovider` for S3 and the other options.

Under NestJS, both are providers of the application:

```typescript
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
                        path: '/var/app/files',
                    },
                    '@bltmp': {
                        type: FilesystemType.LOCAL,
                        path: '/var/app/runtime',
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

## Write the routes

`UploadChunk` is the application's validated input, with the four `resumable*` fields of `IResumableChunk`.

```typescript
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
```

Resumable.js sends more `resumable*` fields than the four the service reads (see [protocol.md](protocol.md)): a
validation that refuses unknown fields (`forbidNonWhitelisted`) must declare them or let them through.

## Verifying the installation

With `@blackcube/aurelia-bridge-resumablejs` on the page, `endpoint: /uploads` and
`delete-endpoint: /uploads/__name__`: a file dropped ends in the folder of `@bltmp` under its clean name, the
`<identifier>` folder of its chunks gone, and the value of the field reads `@bltmp/<name>`.
