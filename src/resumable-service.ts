/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Readable } from 'node:stream';
import { FileProvider } from '@blackcube/nodejs-fileprovider';
import { cleanFilename } from './clean-filename';
import { ChunkName, ResumableDetail } from './resumable.enums';
import { ResumableError } from './resumable.errors';
import type { IResumableChunk, IResumableChunkResult } from './resumable.interfaces';

/**
 * THE CHUNKED UPLOAD of Resumable.js — the port of resumable's `ResumableService` (`blackcube/resumable`,
 * `src/ResumableService.php`), and of what its `ResumableUploadHandler` does without the HTTP: the chunks land in
 * `@bltmp/<identifier>/`, and once they are all there, they are assembled in `@bltmp/<clean name>` and the chunks
 * directory disappears. Everything goes through the `FileProvider` it is built with: this service never touches a
 * disk itself.
 *
 * The routes stay the application's: they read the request, call `handleTestChunk`, `handleUploadChunk` or
 * `deleteTmpFile`, and answer. No preview (`getPreview`): nobody asks for it.
 */
export class ResumableService {
    constructor(
        private readonly fileProvider: FileProvider,
    ) {
    }

    /** The test of a chunk (`GET`): already received — the route answers 200 — or not — 204, and Resumable sends it. */
    handleTestChunk(chunk: IResumableChunk): Promise<boolean> {
        return this.chunkExists(chunk.resumableIdentifier, cleanFilename(chunk.resumableFilename), Number.parseInt(chunk.resumableChunkNumber, 10));
    }

    /** The upload of a chunk (`POST`): saved when missing, the file assembled when the last one arrives. */
    async handleUploadChunk(chunk: IResumableChunk, contents: Buffer): Promise<IResumableChunkResult> {
        const filename = cleanFilename(chunk.resumableFilename);
        const chunkNumber = Number.parseInt(chunk.resumableChunkNumber, 10);
        let finalFilename: string | null = null;

        if (await this.chunkExists(chunk.resumableIdentifier, filename, chunkNumber) === false) {
            await this.saveChunk(chunk.resumableIdentifier, filename, chunkNumber, contents);
        }

        if (await this.isComplete(chunk.resumableIdentifier, filename, Number.parseInt(chunk.resumableTotalChunks, 10)) === true) {
            finalFilename = await this.assemble(chunk.resumableIdentifier, filename);
        }

        return { complete: finalFilename !== null && finalFilename !== '', finalFilename };
    }

    /** A chunk already received: Resumable skips it when resuming. `filename` is clean (`cleanFilename`). */
    chunkExists(identifier: string, filename: string, chunkNumber: number): Promise<boolean> {
        return this.fileProvider.fileExists(this.buildChunkPath(identifier, filename, chunkNumber));
    }

    /** `filename` is clean (`cleanFilename`). */
    async saveChunk(identifier: string, filename: string, chunkNumber: number, contents: Buffer): Promise<void> {
        const chunkDir = this.buildChunkDir(identifier);

        if (await this.fileProvider.directoryExists(chunkDir) === false) {
            await this.fileProvider.createDirectory(chunkDir);
        }

        await this.fileProvider.write(this.buildChunkPath(identifier, filename, chunkNumber), contents);
    }

    /** All the chunks are there. No chunk announced: never complete. */
    async isComplete(identifier: string, filename: string, totalChunks: number): Promise<boolean> {
        let complete = totalChunks > 0;

        for (let chunkNumber = 1; chunkNumber <= totalChunks && complete === true; chunkNumber += 1) {
            complete = await this.chunkExists(identifier, filename, chunkNumber);
        }

        return complete;
    }

    /**
     * The chunks put end to end, in NUMERIC order (the `natsort` of the PHP: `part10` after `part9`), as one stream
     * written to `@bltmp/<clean name>`. The chunks directory is deleted afterwards. Returns the name of the assembled
     * file.
     */
    async assemble(identifier: string, filename: string): Promise<string> {
        const chunkDir = this.buildChunkDir(identifier);
        const cleanName = cleanFilename(filename);
        const prefix = `${filename}${ChunkName.SUFFIX}`;
        const listing = await this.fileProvider.listContents(chunkDir);
        const chunks = listing
            .filter((entry) => {
                return entry.type === 'file' && extractBasename(entry.path).startsWith(prefix) === true;
            })
            .map((entry) => {
                return extractBasename(entry.path);
            })
            .sort((left, right) => {
                return extractChunkNumber(left, prefix) - extractChunkNumber(right, prefix);
            });
        const fileProvider = this.fileProvider;

        async function* concatenated(): AsyncGenerator<Buffer> {
            for (const chunk of chunks) {
                const stream = await fileProvider.readStream(`${chunkDir}/${chunk}`);

                for await (const piece of stream) {
                    yield piece as Buffer;
                }
            }
        }

        await this.fileProvider.writeStream(`${this.fileProvider.getTempAlias()}/${cleanName}`, Readable.from(concatenated()));
        await this.fileProvider.deleteDirectory(chunkDir);

        return cleanName;
    }

    /**
     * Deletes ONLY a file the upload left in `@bltmp`: another alias, a sub-folder or a climb is refused, as the PHP
     * refuses them (`isTempPath`, `PathTraversalDetected`), with a `ResumableError` the application answers with a 403.
     * A file already gone is no error.
     */
    async deleteTmpFile(name: string): Promise<void> {
        const [alias, relativePath] = this.fileProvider.extractPaths(name);

        if (alias !== this.fileProvider.getTempAlias() || relativePath !== cleanFilename(relativePath)) {
            throw new ResumableError(ResumableDetail.NOT_TEMPORARY);
        }

        if (await this.fileProvider.fileExists(name) === true) {
            await this.fileProvider.delete(name);
        }
    }

    private buildChunkDir(identifier: string): string {
        return `${this.fileProvider.getTempAlias()}/${cleanFilename(identifier)}`;
    }

    private buildChunkPath(identifier: string, filename: string, chunkNumber: number): string {
        return `${this.buildChunkDir(identifier)}/${filename}${ChunkName.SUFFIX}${chunkNumber}`;
    }
}

/** The name of a path, after its last `/`. */
function extractBasename(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1);
}

/** The number of a chunk, read after its prefix: `name.pptx.part12` → 12. */
function extractChunkNumber(chunk: string, prefix: string): number {
    return Number.parseInt(chunk.slice(prefix.length), 10);
}
