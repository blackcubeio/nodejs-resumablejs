import { Module } from '@nestjs/common';
import { ResumableService } from './resumable.service';

/**
 * The service of the upload routes, for the module that declares them. Its `FileProvider` is the application's, from
 * the global `FileProviderModule` (`@blackcube/nestjs-fileprovider`).
 */
@Module({
    providers: [
        ResumableService,
    ],
    exports: [
        ResumableService,
    ],
})
export class ResumableModule {}
