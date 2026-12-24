/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { readFileSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileProvider, FileProviderAlias, FilesystemType } from '@blackcube/fileprovider';
import { phpNatsort } from '@blackcube/php-compat';
import { cleanFilename } from '../src/clean-filename';
import { isRefusal } from '../src/resumable.errors';
import { ResumableService } from '../src/resumable-service';

/**
 * THE SERVICE AGAINST THE PHP — `php-resumable.json` holds what `ResumableConfig` and `ResumableService` of
 * `blackcube/resumable` were measured to answer on their edges, on local filesystems, a group of cases on a `@bltmp`
 * and a `@blfs` of its own. Each case is played again here on a real `FileProvider` and compared with what the PHP
 * gave: a result, or the name and the message of an error. A measurement: never edited to make a test pass. No mock.
 *
 * Not played: the cases of `ResumableConfig` (`config*`), that this package has no class for, and the `requests` of
 * the handlers, played over HTTP by `@blackcube/nestjs-resumablejs`.
 */

interface IMeasuredError {
    name: string;
    message: string;
}

interface IMeasuredCase {
    result?: unknown;
    error?: IMeasuredError;
}

interface IMeasurement {
    cleanFilename: Array<{ filename: string; clean: string }>;
    extensions: Array<{ name: string; isImage: boolean; isSvg: boolean }>;
    naturalOrder: Array<{ set: string; names: string[]; sorted: string[] }>;
    cases: Record<string, IMeasuredCase>;
}

const source = readFileSync(new URL('./php-resumable.json', import.meta.url), 'utf8');
const measurement = JSON.parse(source) as IMeasurement;

/** The errors of this port, under the name the PHP raises them with. */
const PHP_ERRORS: Record<string, string> = {
    ResumableError: 'InvalidArgumentException',
};

/**
 * An error as the measurement writes it: its name and its message. A path that climbs out of its filesystem is the
 * `PathTraversalDetected` of Flysystem in the PHP; Flystorage raises its own as the CAUSE of the error it throws, and
 * words it `detected for: <path>` where Flysystem words it `detected: <path>`: it is told by its cause, the path
 * compared as it is.
 */
function describeError(error: unknown): IMeasuredError {
    let described: IMeasuredError = { name: typeof error, message: String(error) };

    if (error instanceof Error && error.cause instanceof Error && error.cause.constructor.name === 'PathTraversalDetected') {
        described = { name: error.cause.constructor.name, message: error.cause.message.replace('detected for: ', 'detected: ') };
    } else if (error instanceof Error) {
        described = { name: PHP_ERRORS[error.constructor.name] ?? error.constructor.name, message: error.message };
    }

    return described;
}

/**
 * The integers of the measurement, read from its text: `9223372036854775807` is more than a number of JavaScript
 * holds, `JSON.parse` would round it.
 */
function listIntegers(): Array<[string, string]> {
    const integers: Array<[string, string]> = [];

    for (const match of source.matchAll(/"value": ("(?:[^"\\]|\\.)*"),\s+"integer": (-?\d+)/g)) {
        integers.push([JSON.parse(match[1]) as string, match[2]]);
    }

    return integers;
}

/** What a call gave, as the measurement writes it: its result, or the name and the message of its error. */
async function outcome(call: () => Promise<unknown>): Promise<IMeasuredCase> {
    let given: IMeasuredCase;

    try {
        given = { result: await call() ?? null };
    } catch (error: unknown) {
        given = { error: describeError(error) };
    }

    return given;
}

/** A case against what the PHP gave: nothing when they are the same. */
function compare(name: string, given: IMeasuredCase): string[] {
    const measured = measurement.cases[name];
    const differences: string[] = [];

    if (measured === undefined) {
        differences.push(`${name}: not measured`);
    } else if (JSON.stringify(given) !== JSON.stringify(measured)) {
        differences.push(`${name}: ${JSON.stringify(given)}, the PHP ${JSON.stringify(measured)}`);
    }

    return differences;
}

/** The files and the folders (followed by `/`) of a folder, sorted as the measurement sorts them. */
async function listTree(folder: string, relative = ''): Promise<string[]> {
    const tree: string[] = [];

    for (const entry of await readdir(join(folder, relative), { withFileTypes: true })) {
        const path = relative === '' ? entry.name : `${relative}/${entry.name}`;

        if (entry.isDirectory() === true) {
            tree.push(`${path}/`, ...await listTree(folder, path));
        } else {
            tree.push(path);
        }
    }

    return tree.sort();
}

describe('ResumableService against the measurement of the PHP', () => {
    let root: string;
    let fileProvider: FileProvider;
    let service: ResumableService;
    let differences: string[];

    const check = (name: string, given: IMeasuredCase): void => {
        differences.push(...compare(name, given));
    };
    const listTmp = (): Promise<string[]> => {
        return listTree(join(root, 'tmp'));
    };
    const readText = async (path: string): Promise<string> => {
        return (await fileProvider.read(path)).toString('utf8');
    };
    const save = (identifier: string, filename: string, chunkNumber: number, contents: string): Promise<void> => {
        return service.saveChunk(identifier, filename, chunkNumber, Buffer.from(contents));
    };

    beforeEach(async () => {
        root = await mkdtemp(join(tmpdir(), 'resumable-measures-'));
        fileProvider = new FileProvider({
            filesystems: {
                [FileProviderAlias.TMP]: { type: FilesystemType.LOCAL, path: join(root, 'tmp') },
                [FileProviderAlias.FS]: { type: FilesystemType.LOCAL, path: join(root, 'fs') },
            },
        });
        service = new ResumableService(fileProvider);
        differences = [];
    });

    afterEach(async () => {
        await rm(root, { recursive: true, force: true });
    });

    it('cleans the 43 names as the PHP cleans them', () => {
        expect(measurement.cleanFilename.length).toBe(43);

        for (const { filename, clean } of measurement.cleanFilename) {
            if (cleanFilename(filename) !== clean) {
                differences.push(`${JSON.stringify(filename)}: ${JSON.stringify(cleanFilename(filename))}, the PHP ${JSON.stringify(clean)}`);
            }
        }

        expect(differences).toEqual([]);
    });

    it('tells the images and the SVG of the 26 names as the PHP tells them', () => {
        expect(measurement.extensions.length).toBe(26);

        for (const { name, isImage, isSvg } of measurement.extensions) {
            if (service.isImage(name) !== isImage || service.isSvg(name) !== isSvg) {
                differences.push(`${name}: image ${service.isImage(name)}, SVG ${service.isSvg(name)}, the PHP ${isImage}, ${isSvg}`);
            }
        }

        expect(differences).toEqual([]);
    });

    /** The order the chunks are assembled in: `phpNatsort` of `@blackcube/php-compat`, on the names measured here. */
    it('sorts the 4 sets of names as the natsort of the PHP sorts them', () => {
        expect(measurement.naturalOrder.length).toBe(4);

        for (const { set, names, sorted } of measurement.naturalOrder) {
            if (JSON.stringify(phpNatsort(names)) !== JSON.stringify(sorted)) {
                differences.push(`${set}: ${JSON.stringify(phpNatsort(names))}, the PHP ${JSON.stringify(sorted)}`);
            }
        }

        expect(differences).toEqual([]);
    });

    it('casts the 24 numbers of a chunk and of the chunks as the PHP casts them', async () => {
        const integers = listIntegers();

        expect(integers.length).toBe(24);

        for (const [index, [value, integer]] of integers.entries()) {
            const chunk = { resumableIdentifier: `number-${index}`, resumableFilename: 'f.txt', resumableChunkNumber: value, resumableTotalChunks: '0' };

            await service.handleUploadChunk(chunk, Buffer.from('x'));

            const saved = await listTree(join(root, 'tmp', `number-${index}`));

            if (JSON.stringify(saved) !== JSON.stringify([`f.txt.part${integer}`]) || await service.handleTestChunk(chunk) !== true) {
                differences.push(`chunk number ${JSON.stringify(value)}: ${JSON.stringify(saved)}, the PHP f.txt.part${integer}`);
            }

            // The first chunk alone: the file is complete when one chunk is announced, and only then.
            const result = await service.handleUploadChunk(
                { resumableIdentifier: `total-${index}`, resumableFilename: `total-${index}.txt`, resumableChunkNumber: '1', resumableTotalChunks: value },
                Buffer.from('x'),
            );

            if (result.complete !== (integer === '1')) {
                differences.push(`total chunks ${JSON.stringify(value)}: complete ${result.complete}, the PHP casts it to ${integer}`);
            }
        }

        expect(differences).toEqual([]);
    });

    it('saves the chunks where the PHP saves them', async () => {
        const exists = (identifier: string, filename: string, chunkNumber: number): Promise<IMeasuredCase> => {
            return outcome(() => {
                return service.chunkExists(identifier, filename, chunkNumber);
            });
        };

        check('getTmpPrefix', { result: fileProvider.getTempAlias() });
        check('chunkExistsMissing', await exists('id-1', 'f.txt', 1));

        await save('id-1', 'f.txt', 1, 'AAA');
        check('saveChunk', await outcome(listTmp));
        check('chunkExistsPresent', await exists('id-1', 'f.txt', 1));
        check('chunkExistsOtherNumber', await exists('id-1', 'f.txt', 2));
        check('chunkExistsOtherFilename', await exists('id-1', 'g.txt', 1));

        await save('my id/../x', 'f.txt', 1, 'B');
        check('saveChunkDirtyIdentifier', await outcome(listTmp));
        check('chunkExistsDirtyIdentifier', await exists('my id/../x', 'f.txt', 1));

        await save('id-2', 'f.txt', 0, 'Z');
        await save('id-2', 'f.txt', -1, 'N');
        check('saveChunkZeroAndNegative', await outcome(listTmp));

        await save('id-1', 'f.txt', 1, 'CCCC');
        check('saveChunkOverwrites', await outcome(() => {
            return readText('@bltmp/id-1/f.txt.part1');
        }));

        await save('id-3', 'my file (1).txt', 1, 'R');
        check('saveChunkRawFilename', await outcome(listTmp));

        await save('id-4', 'sub/f.txt', 1, 'S');
        check('saveChunkFilenameWithSlash', await outcome(listTmp));

        await save('id-5', '../escape.txt', 1, 'T');
        check('saveChunkFilenameClimbingOnce', await outcome(listTmp));

        check('saveChunkFilenameClimbingOut', await outcome(() => {
            return save('id-6', '../../escape.txt', 1, 'U');
        }));
        check('saveChunkFilenameClimbingOutTree', await outcome(listTmp));

        await save('', 'f.txt', 1, 'E');
        check('saveChunkEmptyIdentifier', await outcome(listTmp));
        check('chunkExistsEmptyIdentifier', await exists('', 'f.txt', 1));

        expect(differences).toEqual([]);
    });

    it('tells a file complete when the PHP tells it complete', async () => {
        const isComplete = (identifier: string, filename: string, totalChunks: number): Promise<IMeasuredCase> => {
            return outcome(() => {
                return service.isComplete(identifier, filename, totalChunks);
            });
        };

        check('isCompleteZero', await isComplete('c-1', 'f.bin', 0));
        check('isCompleteNegative', await isComplete('c-1', 'f.bin', -1));
        check('isCompleteNothing', await isComplete('c-1', 'f.bin', 3));

        await save('c-1', 'f.bin', 1, '1');
        await save('c-1', 'f.bin', 2, '2');
        check('isCompleteTwoOfThree', await isComplete('c-1', 'f.bin', 3));
        check('isCompleteTwoOfTwo', await isComplete('c-1', 'f.bin', 2));

        await save('c-1', 'f.bin', 3, '3');
        check('isCompleteThreeOfThree', await isComplete('c-1', 'f.bin', 3));

        await save('c-2', 'f.bin', 2, '2');
        await save('c-2', 'f.bin', 3, '3');
        check('isCompleteWithoutTheFirst', await isComplete('c-2', 'f.bin', 3));
        check('isCompleteOtherFilename', await isComplete('c-1', 'g.bin', 3));

        expect(differences).toEqual([]);
    });

    it('assembles what the PHP assembles', async () => {
        await save('ordered-identifier', 'ordered.txt', 1, 'FIRST-');
        await save('ordered-identifier', 'ordered.txt', 2, 'SECOND-');
        await save('ordered-identifier', 'ordered.txt', 10, 'TENTH');
        check('assembleOrdered', await outcome(async () => {
            return [await service.assemble('ordered-identifier', 'ordered.txt'), await readText('@bltmp/ordered.txt'), await listTmp()];
        }));

        await save('shared-identifier', 'wanted.txt', 1, 'WANTED-1');
        await save('shared-identifier', 'wanted.txt', 2, 'WANTED-2');
        await save('shared-identifier', 'other.txt', 1, 'OTHER-1');
        check('assembleIgnoresOther', await outcome(async () => {
            return [await service.assemble('shared-identifier', 'wanted.txt'), await readText('@bltmp/wanted.txt'), await listTmp()];
        }));

        for (const chunkNumber of [100, 11, 2, -1, 10, 0, 1, -2, 12, 9, 3]) {
            await save('numbers', 'n.txt', chunkNumber, `${chunkNumber}|`);
        }

        check('assembleNumbers', await outcome(async () => {
            return [await service.assemble('numbers', 'n.txt'), await readText('@bltmp/n.txt')];
        }));

        check('assembleNoChunks', await outcome(async () => {
            return [
                await service.assemble('nothing', 'empty.txt'),
                await fileProvider.fileExists('@bltmp/empty.txt'),
                await fileProvider.fileSize('@bltmp/empty.txt'),
                await listTmp(),
            ];
        }));

        await save('dirty', 'my file (1).txt', 1, 'MY-');
        await save('dirty', 'my file (1).txt', 2, 'FILE');
        check('assembleDirtyFilename', await outcome(async () => {
            return [await service.assemble('dirty', 'my file (1).txt'), await readText('@bltmp/my_file_1_.txt'), await listTmp()];
        }));

        await fileProvider.write('@bltmp/over.txt', 'OLD CONTENT, LONGER THAN THE NEW ONE');
        await save('over', 'over.txt', 1, 'NEW');
        check('assembleOverExisting', await outcome(async () => {
            return [await service.assemble('over', 'over.txt'), await readText('@bltmp/over.txt')];
        }));

        await save('share', 'a.txt', 1, 'A1|');
        await save('share', 'a.txt', 2, 'A2|');
        await save('share', 'a.txt.part1', 1, 'X1|');
        await save('share', 'a.txt.part1', 2, 'X2|');
        await save('share', 'a.txt.partial', 1, 'P1|');
        check('assemblePrefixSharing', await outcome(async () => {
            return [await service.assemble('share', 'a.txt'), await readText('@bltmp/a.txt')];
        }));

        await save('slash', 'sub/f.txt', 1, 'S1');
        await save('slash', 'sub/f.txt', 2, 'S2');
        check('assembleFilenameWithSlash', await outcome(async () => {
            return [await service.assemble('slash', 'sub/f.txt'), await fileProvider.fileSize('@bltmp/sub_f.txt'), await listTmp()];
        }));

        check('assembleTwice', await outcome(async () => {
            return [await service.assemble('ordered-identifier', 'ordered.txt'), await fileProvider.fileSize('@bltmp/ordered.txt')];
        }));

        await save('an id/../here', 'd.txt', 1, 'D1');
        check('assembleDirtyIdentifier', await outcome(async () => {
            return [await service.assemble('an id/../here', 'd.txt'), await readText('@bltmp/d.txt'), await listTmp()];
        }));

        const first = Buffer.from(Array.from({ length: 256 }, (_, byte) => {
            return byte;
        }));
        const second = Buffer.from(first).reverse();

        await service.saveChunk('binary', 'b.bin', 1, first);
        await service.saveChunk('binary', 'b.bin', 2, second);
        check('assembleBinary', await outcome(async () => {
            return [await service.assemble('binary', 'b.bin'), (await fileProvider.read('@bltmp/b.bin')).equals(Buffer.concat([first, second]))];
        }));

        // A name cleaned to nothing: the final file is the temporary storage itself, that no filesystem writes. Flysystem
        // and Flystorage raise the same error, each ending its message with what its system answered: the name is
        // compared, and the chunks left behind.
        await save('void', '', 1, 'V1');

        const nothing = await outcome(() => {
            return service.assemble('void', '');
        });

        check('assembleEmptyFilenameTree', await outcome(listTmp));

        expect(nothing.error?.name).toBe('UnableToWriteFile');
        expect(nothing.error?.name).toBe(measurement.cases.assembleEmptyFilename.error?.name);
        expect(differences).toEqual([]);
    });

    it('deletes and finds the files the PHP deletes and finds', async () => {
        const exists = (name: string): Promise<IMeasuredCase> => {
            return outcome(() => {
                return service.fileExists(name);
            });
        };
        const remove = (name: string): Promise<IMeasuredCase> => {
            return outcome(() => {
                return service.deleteTmpFile(name);
            });
        };
        /** A file deleted, then looked for: whether it is still there. */
        const removeAndFind = (name: string, path: string): Promise<IMeasuredCase> => {
            return outcome(async () => {
                await service.deleteTmpFile(name);

                return fileProvider.fileExists(path);
            });
        };

        await fileProvider.write('@bltmp/present.txt', 'here');
        await fileProvider.write('@bltmp/sub/file.txt', 'sub');
        await fileProvider.write('@bltmp/dir/inside.txt', 'inside');
        await fileProvider.write('@blfs/important.txt', 'important');
        await fileProvider.write('@blfs/present.txt', 'storage');

        for (const [name, path] of [
            ['fileExistsPresent', '@bltmp/present.txt'],
            ['fileExistsMissing', '@bltmp/missing.txt'],
            ['fileExistsUnknownAlias', '@unknown/present.txt'],
            ['fileExistsWithoutAlias', 'present.txt'],
            ['fileExistsAliasAlone', '@bltmp'],
            ['fileExistsDirectory', '@bltmp/dir'],
            ['fileExistsOtherAlias', '@blfs/important.txt'],
            ['fileExistsClimbingOut', '@bltmp/../outside.txt'],
        ]) {
            check(name, await exists(path));
        }

        check('deleteTmpFile', await removeAndFind('@bltmp/present.txt', '@bltmp/present.txt'));

        for (const [name, path] of [
            ['deleteTmpFileMissing', '@bltmp/missing.txt'],
            ['deleteTmpFileOtherAlias', '@blfs/important.txt'],
            ['deleteTmpFileWithoutAlias', 'present.txt'],
            ['deleteTmpFileAliasAlone', '@bltmp'],
            ['deleteTmpFileAliasAndSlash', '@bltmp/'],
            ['deleteTmpFileLongerAlias', '@bltmpx/present.txt'],
            ['deleteTmpFileUnknownAlias', '@unknown/present.txt'],
            ['deleteTmpFileClimbingOut', '@bltmp/../outside.txt'],
            ['deleteTmpFileEmpty', ''],
        ]) {
            check(name, await remove(path));
        }

        check('deleteTmpFileOtherAliasKept', { result: await fileProvider.fileExists('@blfs/important.txt') });
        check('deleteTmpFileWithoutAliasKept', { result: await fileProvider.fileExists('@blfs/present.txt') });
        check('deleteTmpFileClimbingInside', await removeAndFind('@bltmp/sub/../sub/file.txt', '@bltmp/sub/file.txt'));

        await fileProvider.write('@bltmp/sub/other.txt', 'other');
        check('deleteTmpFileInSubfolder', await removeAndFind('@bltmp/sub/other.txt', '@bltmp/sub/other.txt'));

        check('deleteTmpFileDirectory', await outcome(async () => {
            await service.deleteTmpFile('@bltmp/dir');

            return [await fileProvider.directoryExists('@bltmp/dir'), await fileProvider.fileExists('@bltmp/dir/inside.txt')];
        }));
        check('deleteTree', await outcome(listTmp));

        // What the deletion handler of the PHP answers with a 403: the two exceptions it catches, and no other.
        const raise = (call: () => Promise<unknown>): Promise<unknown> => {
            return call().catch((error: unknown) => {
                return error;
            });
        };

        expect(measurement.cases.deleteTmpFileOtherAlias.error?.name).toBe('InvalidArgumentException');
        expect(isRefusal(await raise(() => {
            return service.deleteTmpFile('@blfs/important.txt');
        }))).toBe(true);
        expect(measurement.cases.deleteTmpFileClimbingOut.error?.name).toBe('PathTraversalDetected');
        expect(isRefusal(await raise(() => {
            return service.deleteTmpFile('@bltmp/../outside.txt');
        }))).toBe(true);
        expect(isRefusal(await raise(() => {
            return fileProvider.read('@bltmp/missing.txt');
        }))).toBe(false);
        expect(isRefusal(new Error('another error'))).toBe(false);
        expect(differences).toEqual([]);
    });
});
