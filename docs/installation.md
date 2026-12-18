# Installation

## npm

```bash
npm install @blackcube/nestjs-resumablejs @blackcube/nestjs-fileprovider
```

Peer dependencies: `@blackcube/nestjs-fileprovider` `^1.0.0`, `@nestjs/common` `^12.1.3`. The upload route reads a
multipart body: `@nestjs/platform-express` (Multer), as any NestJS upload.

## Import the modules

`FileProviderModule` once, in the root module, with a temporary system (`@bltmp` by default); `ResumableModule` in
the module of the upload controller.

```typescript
@Module({
    imports: [
        FileProviderModule.forRoot({
            filesystems: {
                [FileProviderAlias.Tmp]: { type: FilesystemType.Local, path: '/var/app/runtime' },
                [FileProviderAlias.Fs]: { type: FilesystemType.Local, path: '/var/app/files' },
            },
        }),
        UploadsModule,
    ],
})
export class AppModule {}
```

See the documentation of `@blackcube/nestjs-fileprovider` for S3 and the options read from the configuration.

## Write the controller

`UploadChunk` is the application's validated input, with the four `resumable*` fields of `IResumableChunk`.

```typescript
import { type IResumableChunkResult, ResumableModule, ResumableService } from '@blackcube/nestjs-resumablejs';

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
    delete(@Param('name') name: string): Promise<void> {
        return this.resumableService.deleteTmpFile(name);
    }
}

@Module({
    imports: [
        ResumableModule,
    ],
    controllers: [
        UploadsController,
    ],
})
export class UploadsModule {}
```

Resumable.js sends more `resumable*` fields than the four the service reads (see [protocol.md](protocol.md)): a
validation that refuses unknown fields (`forbidNonWhitelisted`) must declare them or let them through.

## Verifying the installation

With `@blackcube/aurelia-bridge-resumablejs` on the page, `endpoint: /uploads` and
`delete-endpoint: /uploads/__name__`: a file dropped ends in the folder of `@bltmp` under its clean name, the
`<identifier>` folder of its chunks gone, and the value of the field reads `@bltmp/<name>`.
