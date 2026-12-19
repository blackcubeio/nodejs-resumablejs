/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/** The suffix of a chunk: `<name>.part<n>`, as in resumable. */
export enum ChunkName {
    SUFFIX = '.part',
}

/** The detail of a refused deletion — the message of the PHP exception. */
export enum ResumableDetail {
    NOT_TEMPORARY = 'Can only delete temporary files',
}
