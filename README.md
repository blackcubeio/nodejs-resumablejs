# @blackcube/nestjs-resumablejs

NestJS port of resumable (`blackcube/resumable`, PHP): the server side of Resumable.js, on the temporary storage of
`@blackcube/nestjs-fileprovider`. The chunks land in `@bltmp/<identifier>/`; once they are all there, the file is
assembled in `@bltmp/<clean name>` and the chunks disappear.

The package gives the services of the routes, not the routes: the application keeps its controllers, their paths, their
guards and their validation.

Documentation: [docs/](docs/index.md) for developers, [llm-doc/](llm-doc/index.md) for LLMs.

## Installation

```bash
npm install @blackcube/nestjs-resumablejs
```

Peer dependencies: `@blackcube/nestjs-fileprovider` `^1.0.0` — its global `FileProviderModule` imported in the root
module —, `@nestjs/common` `^12.1.3`.

## The routes

Import `ResumableModule` in the module of the upload controller. `UploadChunk` is the application's validated input,
with the four `resumable*` fields of `IResumableChunk`.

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

On the client, `blak-upload` (`@blackcube/aurelia-bridge-resumablejs`): its `endpoint` is the route of the test and the
upload, its `delete-endpoint` carries `__name__`, replaced by the full name.

| | |
|---|---|
| `handleTestChunk(chunk)` | the `GET` of Resumable: `true` when the chunk is already there — 200 —, `false` otherwise — 204 |
| `handleUploadChunk(chunk, contents)` | the `POST`: the chunk saved when missing, the file assembled when the last one arrives — `{ complete, finalFilename }` |
| `deleteTmpFile(name)` | `@bltmp/<name>` deleted, no error when already gone; a `ForbiddenException` for another alias, a sub-folder or a climb |
| `saveChunk`, `chunkExists`, `isComplete`, `assemble` | the steps, for a file received in one piece: `saveChunk(identifier, name, 1, buffer)`, then `assemble(identifier, name)` — the name cleaned first |
| `cleanFilename(name)` | the directory climbs removed, everything but letters, digits, `_`, `-` and `.` replaced by `_` |

Not in the port: the preview (`getPreview`, the thumbnails).

## Related packages

| Package | |
|---|---|
| [`blackcube/resumable`](https://packagist.org/packages/blackcube/resumable) ([GitHub](https://github.com/blackcubeio/resumable)) | the PHP original: the same chunks, the same names, the same answers, and the preview |
| [`@blackcube/nestjs-fileprovider`](https://www.npmjs.com/package/@blackcube/nestjs-fileprovider) ([GitHub](https://github.com/blackcubeio/nestjs-fileprovider)) | the storage: the temporary system `@bltmp`, local or S3 |
| [`@blackcube/aurelia-bridge-resumablejs`](https://www.npmjs.com/package/@blackcube/aurelia-bridge-resumablejs) ([GitHub](https://github.com/blackcubeio/aurelia-bridge-resumablejs)) | the Aurelia 2 client: `blak-upload` sends the chunks with Resumable.js and reads `finalFilename` |

## Scripts

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # a real FileProvider on two local folders in a temporary folder, no mock
```

## License

BSD-3-Clause — see [LICENSE.md](LICENSE.md).
