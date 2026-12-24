# Installation

## npm

```bash
npm install @blackcube/resumablejs @blackcube/fileprovider
```

Peer dependency: `@blackcube/fileprovider` `^1.1`. `@blackcube/php-compat` `^1.1` comes with the package. The upload
route reads a multipart body: under NestJS, `@nestjs/platform-express` (Multer), as any NestJS upload.

The thumbnails of the preview are made by `sharp`, an optional peer of `@blackcube/fileprovider`:

```bash
npm install sharp
```

Without it nothing is resized: an image is previewed as it is stored.

## Build the service

One `FileProvider` with a temporary system (`@bltmp` by default), one `ResumableService` on it:

```typescript
import { FileProvider, FilesystemType } from '@blackcube/fileprovider';
import { ResumableService } from '@blackcube/resumablejs';

const fileProvider = new FileProvider({
    filesystems: {
        '@blfs': { type: FilesystemType.LOCAL, path: '/var/app/files' },
        '@bltmp': { type: FilesystemType.LOCAL, path: '/var/app/runtime' },
    },
});
const resumableService = new ResumableService(fileProvider);
```

See the documentation of `@blackcube/fileprovider` for S3 and the other options.

The previews have three options, all with a default:

```typescript
const resumableService = new ResumableService(fileProvider, {
    thumbnailWidth: 320,                               // 200 by default
    thumbnailHeight: 240,                              // 200 by default
    filetypeIconAlias: '/var/app/resources/filetypes/', // the icons of @blackcube/fileprovider by default
});
```

`filetypeIconAlias` is a folder of the disk, written with its last `/`: `<extension>.png` for each file type the
application draws, `file.png` for the others.

## Under NestJS

`@blackcube/nestjs-resumablejs` gives the module (`ResumableModule.forRoot`) and an abstract controller with the four
routes: the application extends it under its path and its guards, and writes nothing below.

An application that writes its own routes provides the service itself:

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
import { type IResumableChunkResult, isRefusal, ResumableService } from '@blackcube/resumablejs';

@Controller('uploads')
export class UploadsController {
    constructor(
        private readonly resumableService: ResumableService,
    ) {
    }

    /** Resumable tests a chunk before sending it: 200 when it is already there, 204 otherwise. */
    @Get()
    async test(@Query() chunk: UploadChunk, @Res({ passthrough: true }) response: { status(code: number): unknown }): Promise<void> {
        response.status(await this.resumableService.handleTestChunk(chunk) === true ? HttpStatus.OK : HttpStatus.NO_CONTENT);
    }

    @Post()
    @UseInterceptors(FileInterceptor('file'))
    upload(@Body() chunk: UploadChunk, @UploadedFile() file: { buffer: Buffer }): Promise<IResumableChunkResult> {
        return this.resumableService.handleUploadChunk(chunk, file.buffer);
    }

    /** The preview of a file, `?name=@bltmp/…`: 400 without a name, 404 when the file does not exist. */
    @Get('preview')
    async preview(@Query('name') name?: string, @Query('original') original?: string): Promise<StreamableFile> {
        if (name === undefined || name === '') {
            throw new BadRequestException();
        }

        const preview = await this.resumableService.handlePreview(name, original === '1');

        if (preview === null) {
            throw new NotFoundException();
        }

        return new StreamableFile(preview.stream, {
            type: preview.mimeType,
            // The name as the PHP sends it: its UTF-8 bytes, that Node writes one by one.
            disposition: Buffer.from(`inline; filename="${preview.filename}"`, 'utf8').toString('latin1'),
            length: preview.length,
        });
    }

    /** The full name, `@bltmp/…`: 403 outside the temporary storage, and for a path that climbs out of it. */
    @Delete(':name')
    @HttpCode(HttpStatus.NO_CONTENT)
    async delete(@Param('name') name: string): Promise<void> {
        try {
            await this.resumableService.deleteTmpFile(name);
        } catch (error: unknown) {
            let raised = error;

            if (isRefusal(error) === true) {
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

With `@blackcube/aurelia-bridge-resumablejs` on the page, `endpoint: /uploads`,
`preview-endpoint: /uploads/preview?name=__name__` and `delete-endpoint: /uploads/__name__`: a file dropped ends in
the folder of `@bltmp` under its clean name, the `<identifier>` folder of its chunks gone, the value of the field
reads `@bltmp/<name>`, and the list shows its thumbnail — or the icon of its type.
