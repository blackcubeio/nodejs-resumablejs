/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import type { Readable } from 'node:stream';

/** A chunk as Resumable.js sends it — in the query of its test (`GET`), in the multipart body of its upload (`POST`):
 * strings, as they arrive. */
export interface IResumableChunk {
    resumableIdentifier: string;
    resumableFilename: string;
    resumableChunkNumber: string;
    resumableTotalChunks: string;
}

/** The answer of an upload: `complete` once the last chunk is in, with the name of the assembled file in `@bltmp`. */
export interface IResumableChunkResult {
    complete: boolean;
    finalFilename: string | null;
}

/**
 * What the application sets for the previews — the part of the `ResumableConfig` of the PHP the service reads: the
 * size of a thumbnail (200 × 200 by default) and the folder of its file type icons, a folder of the disk written with
 * its last `/` (the icons of `@blackcube/fileprovider` by default).
 */
export interface IResumableOptions {
    thumbnailWidth?: number;
    thumbnailHeight?: number;
    filetypeIconAlias?: string;
}

/**
 * The preview of a file — the array `getPreview()` of the PHP returns: its content as a stream the caller reads or
 * closes, its MIME type and its name. `length` is the size of the content when the service knows it: an icon.
 */
export interface IResumablePreview {
    stream: Readable;
    mimeType: string;
    filename: string;
    length?: number;
}
