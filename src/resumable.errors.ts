/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { RefusalCause } from './resumable.enums';

/**
 * The error of a refused deletion: the file is not in the temporary storage — another alias, no alias, the alias
 * alone. The role of the `InvalidArgumentException` of resumable (`ResumableService::deleteTmpFile`), that its
 * `ResumableDeleteHandler` answers with a 403: the application does the same.
 */
export class ResumableError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = 'ResumableError';
    }
}

/**
 * What a deletion answers with a 403 — the two exceptions the `ResumableDeleteHandler` of the PHP catches
 * (`\InvalidArgumentException|PathTraversalDetected`): a `ResumableError`, or an error of the `FileProvider` whose
 * cause is the path traversal Flystorage detected (`@bltmp/../outside.txt`). Any other error is not a refusal.
 */
export function isRefusal(error: unknown): error is Error {
    let refusal = error instanceof ResumableError;

    if (refusal === false && error instanceof Error && error.cause instanceof Error) {
        refusal = error.cause.constructor.name === RefusalCause.PATH_TRAVERSAL;
    }

    return refusal;
}
