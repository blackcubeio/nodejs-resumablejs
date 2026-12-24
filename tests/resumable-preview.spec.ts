/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { FileProvider, FileProviderAlias, FilesystemType } from '@blackcube/fileprovider';
import sharp from 'sharp';
import type { IResumableOptions, IResumablePreview } from '../src/resumable.interfaces';
import { ResumableService } from '../src/resumable-service';

/**
 * THE PREVIEW AGAINST THE PHP — `php-resumable-preview.json` holds what `blackcube/resumable` gave, PHP 8.5 and GD
 * 2.3.3, over 22 stored files (images under several extensions, an SVG, a PDF, texts, a text named as an image) and
 * over names nothing answers to: `previews`, what `ResumableService::getPreview()` returned for 88 calls; `requests`,
 * what `ResumablePreviewHandler` answered to 97 requests under six configurations. Each is played again here on a real
 * `FileProvider`, the stored files on local filesystems as the measurement was taken. A measurement: never edited to
 * make a test pass. No mock.
 *
 * What is compared: the MIME type and the name as they are; a content that comes as it is stored and an icon byte for
 * byte, by their length and their SHA-1; a thumbnail by its format and its size, its pixels being the matter of
 * `@blackcube/fileprovider`.
 */

interface IMeasuredContent {
    length: number;
    sha1: string;
    head: string;
    width?: number;
    height?: number;
}

interface IMeasuredError {
    name: string;
    message: string;
}

interface IMeasuredPreview {
    config: string;
    name: string;
    original: boolean;
    result?: (IMeasuredContent & { mimeType: string; filename: string }) | null;
    error?: IMeasuredError;
}

interface IMeasuredRequest {
    config: string;
    query: Record<string, string> | [];
    answer?: IMeasuredContent & { status: number; headers: Record<string, string> | [] };
    error?: IMeasuredError;
}

interface IMeasurement {
    files: Record<string, string>;
    contents: Record<string, string>;
    icons: Record<string, string>;
    configs: Record<string, { thumbnailWidth: number; thumbnailHeight: number; filetypeIconAlias: string | null }>;
    previews: IMeasuredPreview[];
    requests: IMeasuredRequest[];
}

const measurement = JSON.parse(readFileSync(new URL('./php-resumable-preview.json', import.meta.url), 'utf8')) as IMeasurement;

/** The folders of the disk the aliases of the measurement stand for: the ones it names its icons under, and for
 * `@missingIcons/` a folder that does not exist. */
const ICON_FOLDERS: Record<string, string> = {
    '@icons/': 'icons/',
    '@iconsWithoutDefault/': 'icons-without-default/',
    '@missingIcons/': 'missing-icons/',
};

/** The signatures an image starts with, in hexadecimal. */
const SIGNATURES: Record<string, string> = {
    png: '89504e47',
    jpeg: 'ffd8ff',
    gif: '47494638',
    webp: '52494646',
};

/** `sha1()` of the PHP. */
function sha1(contents: Buffer): string {
    return createHash('sha1').update(contents).digest('hex');
}

/** The format of an image, read in its first bytes; `null` when it is none. */
function readFormat(head: string): string | null {
    let format: string | null = null;

    for (const [name, signature] of Object.entries(SIGNATURES)) {
        if (head.startsWith(signature) === true) {
            format = name;
        }
    }

    return format;
}

/** The SHA-1 of what is answered as it is stored: the contents of the files, the icons of the application. */
function listUntouched(): string[] {
    return [...Object.values(measurement.contents), ...Object.values(measurement.icons)].map((written) => {
        return sha1(Buffer.from(written, 'hex'));
    });
}

/** The content of a preview, its stream read to its end. */
async function readContents(preview: IResumablePreview): Promise<Buffer> {
    const pieces: Buffer[] = [];

    for await (const piece of preview.stream) {
        pieces.push(Buffer.from(piece as Uint8Array));
    }

    return Buffer.concat(pieces);
}

/** What differs between a content and what the PHP measured of its own; `exact` asks for it byte for byte. */
async function compareContents(measured: IMeasuredContent, contents: Buffer, exact: boolean): Promise<string[]> {
    const differences: string[] = [];

    if (exact === true) {
        if (sha1(contents) !== measured.sha1 || contents.length !== measured.length) {
            differences.push(`${contents.length} bytes ${sha1(contents)}, the PHP ${measured.length} bytes ${measured.sha1}`);
        }
    } else {
        const format = readFormat(contents.toString('hex'));

        if (format === null || format !== readFormat(measured.head)) {
            differences.push(`format ${format}, head of the PHP ${measured.head}`);
        } else {
            const metadata = await sharp(contents).metadata();

            if (metadata.width !== measured.width || metadata.height !== measured.height) {
                differences.push(`size ${metadata.width}x${metadata.height}, the PHP ${measured.width}x${measured.height}`);
            }
        }
    }

    return differences;
}

describe('ResumableService, the preview against the measurement of the PHP', () => {
    const untouched = listUntouched();
    let root: string;
    let fileProvider: FileProvider;

    /** The service under a configuration of the measurement, by its name. */
    function buildService(config: string): ResumableService {
        const measured = measurement.configs[config];
        const options: IResumableOptions = {
            thumbnailWidth: measured.thumbnailWidth,
            thumbnailHeight: measured.thumbnailHeight,
        };

        if (measured.filetypeIconAlias !== null) {
            options.filetypeIconAlias = join(root, ICON_FOLDERS[measured.filetypeIconAlias]) + '/';
        }

        return new ResumableService(fileProvider, options);
    }

    beforeAll(async () => {
        root = await mkdtemp(join(tmpdir(), 'resumable-preview-'));
        fileProvider = new FileProvider({
            filesystems: {
                [FileProviderAlias.TMP]: { type: FilesystemType.LOCAL, path: join(root, 'tmp') },
                [FileProviderAlias.FS]: { type: FilesystemType.LOCAL, path: join(root, 'fs') },
            },
        });

        for (const [path, kind] of Object.entries(measurement.files)) {
            await fileProvider.write(path, Buffer.from(measurement.contents[kind], 'hex'));
        }

        for (const [path, written] of Object.entries(measurement.icons)) {
            await mkdir(dirname(join(root, path)), { recursive: true });
            await writeFile(join(root, path), Buffer.from(written, 'hex'));
        }
    });

    afterAll(async () => {
        await rm(root, { recursive: true, force: true });
    });

    it('gives every preview of the measurement as the PHP gives it', async () => {
        const differences: string[] = [];

        for (const [index, measured] of measurement.previews.entries()) {
            const label = `#${index} ${measured.config} ${JSON.stringify(measured.name)} original ${measured.original}`;
            const service = buildService(measured.config);
            let preview: IResumablePreview | null = null;
            let raised: Error | null = null;
            let contents = Buffer.alloc(0);

            try {
                preview = await service.getPreview(measured.name, measured.original);

                if (preview !== null) {
                    contents = await readContents(preview);
                }
            } catch (error: unknown) {
                raised = error as Error;
            }

            if (measured.error !== undefined) {
                if (raised === null) {
                    differences.push(`${label}: a preview or none, the PHP raises ${measured.error.name}`);
                }
            } else if (raised !== null) {
                differences.push(`${label}: raises ${raised.name}: ${raised.message}, the PHP raises none`);
            } else if (measured.result === null || measured.result === undefined) {
                if (preview !== null) {
                    differences.push(`${label}: ${preview.mimeType} ${preview.filename}, the PHP gives none`);
                }
            } else if (preview === null) {
                differences.push(`${label}: none, the PHP gives ${measured.result.mimeType} ${measured.result.filename}`);
            } else {
                const found = await compareContents(measured.result, contents, untouched.includes(measured.result.sha1));

                if (preview.mimeType !== measured.result.mimeType) {
                    found.push(`MIME type ${preview.mimeType}, the PHP ${measured.result.mimeType}`);
                }
                if (preview.filename !== measured.result.filename) {
                    found.push(`name ${preview.filename}, the PHP ${measured.result.filename}`);
                }

                differences.push(...found.map((difference) => {
                    return `${label}: ${difference}`;
                }));
            }
        }

        expect(measurement.previews.length).toBe(88);
        expect(Object.keys(measurement.files).length).toBe(22);
        expect(differences).toEqual([]);
    });

    /**
     * `handlePreview` is what the handler of the PHP does once it has a name: a request without one is the route's
     * (400), and is not asked to the service. `original` is asked with `1` and nothing else. Two answers are not the
     * ones of the PHP, and the measurement is left as it was taken: where the PHP raises, the service rejects; where
     * the folder of the icons of the application has neither the icon of the extension nor `file.png`, the PHP answers
     * 404 and the service gives the icon of `@blackcube/fileprovider` — the one the PHP was measured to answer to the
     * same request without a folder of icons.
     */
    it('answers every request of the measurement as the handler of the PHP answers it', async () => {
        const differences: string[] = [];
        let withoutName = 0;
        let raisedByPhp = 0;
        let withoutIcon = 0;

        for (const [index, measured] of measurement.requests.entries()) {
            const label = `#${index} ${measured.config} ${JSON.stringify(measured.query)}`;
            const query = Array.isArray(measured.query) === true ? {} : measured.query as Record<string, string>;
            const name = query.name ?? '';
            const service = buildService(measured.config);

            if (name === '') {
                withoutName += 1;

                if (measured.answer?.status !== 400) {
                    differences.push(`${label}: no name, and the PHP answers ${measured.answer?.status}`);
                }
            } else if (measured.error !== undefined) {
                raisedByPhp += 1;

                await expect(service.handlePreview(name, query.original === '1')).rejects.toBeInstanceOf(Error);
            } else {
                const isStored = measurement.files[name] !== undefined;
                const hasFolder = measurement.configs[measured.config].filetypeIconAlias !== null;
                let answer = measured.answer as NonNullable<IMeasuredRequest['answer']>;

                if (hasFolder === true && isStored === true && answer.status === 404) {
                    withoutIcon += 1;
                    answer = measurement.requests.find((other) => {
                        return other.config === 'default' && JSON.stringify(other.query) === JSON.stringify(measured.query);
                    })?.answer as NonNullable<IMeasuredRequest['answer']>;
                }

                const headers = Array.isArray(answer.headers) === true ? {} : answer.headers as Record<string, string>;
                const preview = await service.handlePreview(name, query.original === '1');
                const found: string[] = [];

                if (preview === null) {
                    if (answer.status !== 404) {
                        found.push(`none, the PHP answers ${answer.status}`);
                    }
                } else if (answer.status !== 200) {
                    found.push(`${preview.mimeType} ${preview.filename}, the PHP answers ${answer.status}`);
                } else {
                    const contents = await readContents(preview);
                    const length = preview.length === undefined ? undefined : String(preview.length);
                    const exact = untouched.includes(answer.sha1) === true || headers['content-length'] !== undefined;

                    found.push(...await compareContents(answer, contents, exact));

                    if (preview.mimeType !== headers['content-type']) {
                        found.push(`MIME type ${preview.mimeType}, the PHP ${headers['content-type']}`);
                    }
                    if (`inline; filename="${preview.filename}"` !== headers['content-disposition']) {
                        found.push(`name ${preview.filename}, the PHP ${headers['content-disposition']}`);
                    }
                    if (length !== headers['content-length']) {
                        found.push(`length ${length}, the PHP ${headers['content-length']}`);
                    }
                }

                differences.push(...found.map((difference) => {
                    return `${label}: ${difference}`;
                }));
            }
        }

        expect(measurement.requests.length).toBe(97);
        expect(withoutName).toBe(4);
        expect(raisedByPhp).toBe(1);
        expect(withoutIcon).toBe(6);
        expect(differences).toEqual([]);
    });
});
