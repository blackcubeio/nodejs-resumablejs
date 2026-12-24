/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileProvider, FileProviderAlias, FilesystemType } from '@blackcube/fileprovider';
import type { IResumableChunk } from '../src/resumable.interfaces';
import { isRefusal, ResumableError } from '../src/resumable.errors';
import { ResumableService } from '../src/resumable-service';

/**
 * THE SERVICE ON A REAL FILE PROVIDER — two local folders of a temporary root, as resumable's Cests run them: no mock.
 */

/** A chunk as Resumable.js sends it: strings. */
function buildChunk(identifier: string, filename: string, chunkNumber: number, totalChunks: number): IResumableChunk {
    return {
        resumableIdentifier: identifier,
        resumableFilename: filename,
        resumableChunkNumber: String(chunkNumber),
        resumableTotalChunks: String(totalChunks),
    };
}

describe('ResumableService', () => {
    let root: string;
    let fileProvider: FileProvider;
    let service: ResumableService;

    beforeEach(async () => {
        root = await mkdtemp(join(tmpdir(), 'resumable-'));
        fileProvider = new FileProvider({
            filesystems: {
                [FileProviderAlias.TMP]: { type: FilesystemType.LOCAL, path: join(root, 'tmp') },
                [FileProviderAlias.FS]: { type: FilesystemType.LOCAL, path: join(root, 'fs') },
            },
        });
        service = new ResumableService(fileProvider);
    });

    afterEach(async () => {
        await rm(root, { recursive: true, force: true });
    });

    it('tests a chunk: absent before its upload, present after, the next one still absent', async () => {
        expect(await service.handleTestChunk(buildChunk('resume', 'test.txt', 1, 2))).toBe(false);

        await service.handleUploadChunk(buildChunk('resume', 'test.txt', 1, 2), Buffer.from('first'));

        expect(await service.handleTestChunk(buildChunk('resume', 'test.txt', 1, 2))).toBe(true);
        expect(await service.handleTestChunk(buildChunk('resume', 'test.txt', 2, 2))).toBe(false);
    });

    it('uploads a file in one chunk: assembled in @bltmp under its name, the chunks directory gone', async () => {
        const result = await service.handleUploadChunk(buildChunk('single', 'cv.pdf', 1, 1), Buffer.from('contents'));

        expect(result).toEqual({ complete: true, finalFilename: 'cv.pdf' });
        expect((await fileProvider.read('@bltmp/cv.pdf')).toString()).toBe('contents');
        expect(await fileProvider.directoryExists('@bltmp/single')).toBe(false);
    });

    it('assembles the chunks in numeric order, whatever their order of arrival: part10 after part9', async () => {
        const results = [];

        for (let chunkNumber = 10; chunkNumber >= 1; chunkNumber -= 1) {
            results.push(await service.handleUploadChunk(buildChunk('ordered', 'ordered.txt', chunkNumber, 10), Buffer.from(`[${chunkNumber}]`)));
        }

        expect(results.slice(0, 9).every((result) => {
            return result.complete === false && result.finalFilename === null;
        })).toBe(true);
        expect(results[9]).toEqual({ complete: true, finalFilename: 'ordered.txt' });
        expect((await fileProvider.read('@bltmp/ordered.txt')).toString()).toBe('[1][2][3][4][5][6][7][8][9][10]');
    });

    it('keeps the first copy of a chunk received twice', async () => {
        await service.handleUploadChunk(buildChunk('duplicate', 'dup.txt', 1, 2), Buffer.from('A'));
        await service.handleUploadChunk(buildChunk('duplicate', 'dup.txt', 1, 2), Buffer.from('B'));
        await service.handleUploadChunk(buildChunk('duplicate', 'dup.txt', 2, 2), Buffer.from('C'));

        expect((await fileProvider.read('@bltmp/dup.txt')).toString()).toBe('AC');
    });

    it('cleans the name sent by the browser: it stays in @bltmp', async () => {
        const result = await service.handleUploadChunk(buildChunk('../../escape', '../../../etc/passwd', 1, 1), Buffer.from('contents'));

        expect(result).toEqual({ complete: true, finalFilename: 'etc_passwd' });
        expect((await fileProvider.read('@bltmp/etc_passwd')).toString()).toBe('contents');
    });

    it('assembles only the chunks of its file', async () => {
        await service.saveChunk('shared', 'wanted.txt', 1, Buffer.from('WANTED-1'));
        await service.saveChunk('shared', 'wanted.txt', 2, Buffer.from('WANTED-2'));
        await service.saveChunk('shared', 'other.txt', 1, Buffer.from('OTHER-1'));

        expect(await service.assemble('shared', 'wanted.txt')).toBe('wanted.txt');
        expect((await fileProvider.read('@bltmp/wanted.txt')).toString()).toBe('WANTED-1WANTED-2');
    });

    it('deletes a temporary file, and again without error once it is gone', async () => {
        await fileProvider.write('@bltmp/todelete.txt', 'contents');

        await service.deleteTmpFile('@bltmp/todelete.txt');

        expect(await fileProvider.fileExists('@bltmp/todelete.txt')).toBe(false);
        await expect(service.deleteTmpFile('@bltmp/todelete.txt')).resolves.toBeUndefined();
    });

    it('refuses to delete outside @bltmp: another alias, no alias, the alias alone', async () => {
        await fileProvider.write('@blfs/protected.txt', 'contents');

        for (const name of ['@blfs/protected.txt', 'protected.txt', '@bltmp']) {
            await expect(service.deleteTmpFile(name)).rejects.toBeInstanceOf(ResumableError);
            await expect(service.deleteTmpFile(name)).rejects.toThrow('Can only delete temporary files');
        }

        expect(await fileProvider.fileExists('@blfs/protected.txt')).toBe(true);
    });

    it('lets through the error of a path that climbs out of @bltmp: a refusal too, isRefusal tells both', async () => {
        await fileProvider.write('@blfs/protected.txt', 'contents');

        const climbing = await service.deleteTmpFile('@bltmp/../fs/protected.txt').catch((error: unknown) => {
            return error;
        });
        const outside = await service.deleteTmpFile('@blfs/protected.txt').catch((error: unknown) => {
            return error;
        });

        expect(climbing).toBeInstanceOf(Error);
        expect(climbing).not.toBeInstanceOf(ResumableError);
        expect(isRefusal(climbing)).toBe(true);
        expect(isRefusal(outside)).toBe(true);
        expect(isRefusal(new Error('another error'))).toBe(false);
        expect(await fileProvider.fileExists('@blfs/protected.txt')).toBe(true);
    });

    it('deletes a file in a sub-folder of @bltmp, and leaves a folder as it is', async () => {
        await fileProvider.write('@bltmp/folder/gone.txt', 'contents');
        await fileProvider.write('@bltmp/folder/kept.txt', 'contents');

        await service.deleteTmpFile('@bltmp/folder/gone.txt');
        await service.deleteTmpFile('@bltmp/folder');

        expect(await fileProvider.fileExists('@bltmp/folder/gone.txt')).toBe(false);
        expect(await fileProvider.fileExists('@bltmp/folder/kept.txt')).toBe(true);
    });
});
