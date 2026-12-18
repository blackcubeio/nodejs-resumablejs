/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * The error of a refused deletion: the file is not a temporary file of the upload — another alias, a sub-folder or a
 * climb. The role of the `InvalidArgumentException` of resumable (`ResumableService::deleteTmpFile`), that its
 * `ResumableDeleteHandler` answers with a 403: the application does the same.
 */
export class ResumableError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = 'ResumableError';
    }
}
