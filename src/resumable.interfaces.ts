/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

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
