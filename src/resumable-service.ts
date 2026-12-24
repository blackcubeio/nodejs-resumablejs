/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { CacheFile, FileProvider } from '@blackcube/fileprovider';
import { phpInteger, phpNatsort, phpStrtolower } from '@blackcube/php-compat';
import { cleanFilename } from './clean-filename';
import { ChunkName, FiletypeIcon, ImageExtension, PreviewMimeType, ResumableDetail, SvgExtension, ThumbnailSize } from './resumable.enums';
import { ResumableError } from './resumable.errors';
import type { IResumableChunk, IResumableChunkResult, IResumableOptions, IResumablePreview } from './resumable.interfaces';

/**
 * THE CHUNKED UPLOAD of Resumable.js — the port of resumable's `ResumableService` (`blackcube/resumable`,
 * `src/ResumableService.php`), and of what its handlers do without the HTTP: the chunks land in
 * `@bltmp/<identifier>/`, and once they are all there, they are assembled in `@bltmp/<clean name>` and the chunks
 * directory disappears; a stored file is previewed — a thumbnail, the file itself or the icon of its type.
 * Everything goes through the `FileProvider` it is built with: this service never touches a disk itself, but to read
 * a file type icon.
 *
 * The routes stay the application's: they read the request, call `handleTestChunk`, `handleUploadChunk`,
 * `handlePreview` or `deleteTmpFile`, and answer.
 */
export class ResumableService {
    private readonly thumbnailWidth: number;
    private readonly thumbnailHeight: number;
    private readonly filetypeIconAlias: string;

    constructor(
        private readonly fileProvider: FileProvider,
        options: IResumableOptions = {},
    ) {
        this.thumbnailWidth = options.thumbnailWidth ?? ThumbnailSize.WIDTH;
        this.thumbnailHeight = options.thumbnailHeight ?? ThumbnailSize.HEIGHT;
        this.filetypeIconAlias = options.filetypeIconAlias ?? CacheFile.FILETYPE_ICONS_PATH;
    }

    /** The test of a chunk (`GET`): already received — the route answers 200 — or not — 204, and Resumable sends it. */
    handleTestChunk(chunk: IResumableChunk): Promise<boolean> {
        return this.chunkExists(chunk.resumableIdentifier, cleanFilename(chunk.resumableFilename), castInteger(chunk.resumableChunkNumber));
    }

    /** The upload of a chunk (`POST`): saved when missing, the file assembled when the last one arrives. */
    async handleUploadChunk(chunk: IResumableChunk, contents: Buffer): Promise<IResumableChunkResult> {
        const filename = cleanFilename(chunk.resumableFilename);
        const chunkNumber = castInteger(chunk.resumableChunkNumber);
        let finalFilename: string | null = null;

        if (await this.chunkExists(chunk.resumableIdentifier, filename, chunkNumber) === false) {
            await this.saveChunk(chunk.resumableIdentifier, filename, chunkNumber, contents);
        }

        if (await this.isComplete(chunk.resumableIdentifier, filename, Number(castInteger(chunk.resumableTotalChunks))) === true) {
            finalFilename = await this.assemble(chunk.resumableIdentifier, filename);
        }

        return { complete: finalFilename !== null && finalFilename !== '', finalFilename };
    }

    /**
     * The preview of a file (`GET`) — what the `ResumablePreviewHandler` of the PHP answers, without the HTTP: an SVG as
     * it is, under the SVG type; an image as a thumbnail, as it is stored when `original` is asked; any other file
     * that exists as the icon of its extension, a PNG named `icon.png` whose `length` is told. `null` when the file
     * does not exist: the route answers 404.
     */
    async handlePreview(name: string, original = false): Promise<IResumablePreview | null> {
        let preview: IResumablePreview | null = null;

        if (this.isSvg(name) === true) {
            preview = await this.getPreview(name, true);

            if (preview !== null) {
                preview = { ...preview, mimeType: PreviewMimeType.SVG };
            }
        } else if (this.isImage(name) === true) {
            preview = await this.getPreview(name, original);
        } else if (await this.fileExists(name) === true) {
            preview = await this.getFiletypeIcon(extractExtension(name));
        }

        return preview;
    }

    /** A chunk already received: Resumable skips it when resuming. `filename` is clean (`cleanFilename`). */
    chunkExists(identifier: string, filename: string, chunkNumber: number | bigint): Promise<boolean> {
        return this.fileProvider.fileExists(this.buildChunkPath(identifier, filename, chunkNumber));
    }

    /** `filename` is clean (`cleanFilename`). */
    async saveChunk(identifier: string, filename: string, chunkNumber: number | bigint, contents: Buffer): Promise<void> {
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
     * The chunks put end to end, in the NATURAL order of their names (the `natsort` of the PHP: `part10` after `part9`),
     * as one stream written to `@bltmp/<clean name>`. The chunks directory is deleted afterwards. Returns the name of
     * the assembled file.
     */
    async assemble(identifier: string, filename: string): Promise<string> {
        const chunkDir = this.buildChunkDir(identifier);
        const cleanName = cleanFilename(filename);
        const prefix = `${filename}${ChunkName.SUFFIX}`;
        const listing = await this.fileProvider.listContents(chunkDir);
        const chunks = phpNatsort(listing
            .filter((entry) => {
                return entry.type === 'file' && extractBasename(entry.path).startsWith(prefix) === true;
            })
            .map((entry) => {
                return extractBasename(entry.path);
            }));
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
     * Deletes a file of the temporary storage, as the PHP does: a name that does not start with `@bltmp/` (`isTempPath`)
     * is refused with a `ResumableError`; a path that climbs out of the storage is refused by the `FileProvider`, whose
     * error comes through as it is. The application answers both with a 403: `isRefusal` tells them. A file of a
     * sub-folder is deleted; a file already gone and a folder are no error, and nothing is deleted.
     */
    async deleteTmpFile(name: string): Promise<void> {
        if (this.fileProvider.isTempPath(name) === false) {
            throw new ResumableError(ResumableDetail.NOT_TEMPORARY);
        }

        if (await this.fileProvider.fileExists(name) === true) {
            await this.fileProvider.delete(name);
        }
    }

    /** A file that exists on a filesystem of the `FileProvider`: `false` for a name that carries none of its aliases. */
    async fileExists(name: string): Promise<boolean> {
        let exists = this.fileProvider.canHandle(name);

        if (exists === true) {
            exists = await this.fileProvider.fileExists(name);
        }

        return exists;
    }

    /**
     * The preview of a file, in `@bltmp` or under any other alias: its content as a stream, the MIME type of the stored
     * file and its name. An image is covered to the size of a thumbnail, unless `original` is asked; any other file
     * comes as it is stored. `null` when the file does not exist.
     */
    async getPreview(name: string, original = false): Promise<IResumablePreview | null> {
        let preview: IResumablePreview | null = null;

        if (await this.fileExists(name) === true) {
            const mimeType = await this.fileProvider.mimeType(name);
            const needsThumbnail = original === false && this.isImage(name) === true;
            let stream: Readable;

            if (needsThumbnail === true) {
                stream = await this.fileProvider.cover(this.thumbnailWidth, this.thumbnailHeight).readStream(name);
            } else {
                stream = await this.fileProvider.readStream(name);
            }

            preview = { stream, mimeType, filename: extractBasename(name) };
        }

        return preview;
    }

    /** An image, by its extension. */
    isImage(name: string): boolean {
        return (Object.values(ImageExtension) as string[]).includes(extractExtension(name));
    }

    /** An SVG, by its extension. */
    isSvg(name: string): boolean {
        return (Object.values(SvgExtension) as string[]).includes(extractExtension(name));
    }

    /**
     * The icon of an extension: `<extension>.png` of the folder of the application, its `file.png` otherwise; then the
     * ones of `@blackcube/fileprovider`, where the PHP answers a 404 for a folder that has neither.
     */
    private async getFiletypeIcon(extension: string): Promise<IResumablePreview | null> {
        const paths = [
            `${this.filetypeIconAlias}${extension}.${FiletypeIcon.EXTENSION}`,
            `${this.filetypeIconAlias}${FiletypeIcon.DEFAULT}.${FiletypeIcon.EXTENSION}`,
            `${CacheFile.FILETYPE_ICONS_PATH}${extension}.${FiletypeIcon.EXTENSION}`,
            `${CacheFile.FILETYPE_ICONS_PATH}${FiletypeIcon.DEFAULT}.${FiletypeIcon.EXTENSION}`,
        ];
        let icon: Buffer | null = null;

        for (const path of paths) {
            if (icon === null) {
                icon = await readIcon(path);
            }
        }

        return icon === null ? null : {
            stream: Readable.from([icon]),
            mimeType: PreviewMimeType.ICON,
            filename: FiletypeIcon.FILENAME,
            length: icon.length,
        };
    }

    private buildChunkDir(identifier: string): string {
        return `${this.fileProvider.getTempAlias()}/${cleanFilename(identifier)}`;
    }

    private buildChunkPath(identifier: string, filename: string, chunkNumber: number | bigint): string {
        return `${this.buildChunkDir(identifier)}/${filename}${ChunkName.SUFFIX}${chunkNumber}`;
    }
}

/**
 * A number Resumable.js sent, as `(int)` of the PHP casts its string: `abc` gives 0, `1abc` 1, `1e3` 1000. All its
 * digits are kept: a number of JavaScript holds 53 bits of the 64 of the PHP.
 */
function castInteger(value: string): bigint {
    return BigInt(phpInteger(value));
}

/** `basename()` of the PHP: what follows the last `/` of a path, the ones it ends with aside. */
function extractBasename(path: string): string {
    const trimmed = path.replace(/\/+$/, '');

    return trimmed.slice(trimmed.lastIndexOf('/') + 1);
}

/**
 * `strtolower(pathinfo($name, PATHINFO_EXTENSION))` of the PHP: what follows the last `.` of the basename, in lower
 * case; empty when it has none.
 */
function extractExtension(path: string): string {
    const basename = extractBasename(path);
    const position = basename.lastIndexOf('.');

    return position === -1 ? '' : phpStrtolower(basename.slice(position + 1));
}

/** The content of an icon; `null` when it is not there. */
async function readIcon(path: string): Promise<Buffer | null> {
    let icon: Buffer | null = null;

    try {
        icon = await readFile(path);
    } catch {
        icon = null;
    }

    return icon;
}
