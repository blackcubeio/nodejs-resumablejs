import 'reflect-metadata';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { FileProvider, FileProviderAlias, FileProviderModule, FilesystemType } from '@blackcube/nestjs-fileprovider';
import { ForbiddenException } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import type { IResumableChunk } from './resumable.interfaces';
import { ResumableModule } from './resumable.module';
import { ResumableService } from './resumable.service';

/**
 * THE SERVICE IN A REAL APPLICATION — the global `FileProviderModule` on two local folders of a temporary root, the
 * `ResumableModule` beside it, as resumable's Cests run them: no mock.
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
    let moduleRef: TestingModule;
    let service: ResumableService;
    let fileProvider: FileProvider;

    beforeEach(async () => {
        root = await mkdtemp(join(tmpdir(), 'resumable-'));
        moduleRef = await Test.createTestingModule({
            imports: [
                FileProviderModule.forRoot({
                    filesystems: {
                        [FileProviderAlias.Tmp]: { type: FilesystemType.Local, path: join(root, 'tmp') },
                        [FileProviderAlias.Fs]: { type: FilesystemType.Local, path: join(root, 'fs') },
                    },
                }),
                ResumableModule,
            ],
        }).compile();
        service = moduleRef.get(ResumableService);
        fileProvider = moduleRef.get(FileProvider);
    });

    afterEach(async () => {
        await moduleRef.close();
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
        expect(await text(await fileProvider.read('@bltmp/cv.pdf'))).toBe('contents');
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
        expect(await text(await fileProvider.read('@bltmp/ordered.txt'))).toBe('[1][2][3][4][5][6][7][8][9][10]');
    });

    it('keeps the first copy of a chunk received twice', async () => {
        await service.handleUploadChunk(buildChunk('duplicate', 'dup.txt', 1, 2), Buffer.from('A'));
        await service.handleUploadChunk(buildChunk('duplicate', 'dup.txt', 1, 2), Buffer.from('B'));
        await service.handleUploadChunk(buildChunk('duplicate', 'dup.txt', 2, 2), Buffer.from('C'));

        expect(await text(await fileProvider.read('@bltmp/dup.txt'))).toBe('AC');
    });

    it('cleans the name sent by the browser: it stays in @bltmp', async () => {
        const result = await service.handleUploadChunk(buildChunk('../../escape', '../../../etc/passwd', 1, 1), Buffer.from('contents'));

        expect(result).toEqual({ complete: true, finalFilename: 'etc_passwd' });
        expect(await text(await fileProvider.read('@bltmp/etc_passwd'))).toBe('contents');
    });

    it('assembles only the chunks of its file', async () => {
        await service.saveChunk('shared', 'wanted.txt', 1, Buffer.from('WANTED-1'));
        await service.saveChunk('shared', 'wanted.txt', 2, Buffer.from('WANTED-2'));
        await service.saveChunk('shared', 'other.txt', 1, Buffer.from('OTHER-1'));

        expect(await service.assemble('shared', 'wanted.txt')).toBe('wanted.txt');
        expect(await text(await fileProvider.read('@bltmp/wanted.txt'))).toBe('WANTED-1WANTED-2');
    });

    it('deletes a temporary file, and again without error once it is gone', async () => {
        await fileProvider.write('@bltmp/todelete.txt', 'contents');

        await service.deleteTmpFile('@bltmp/todelete.txt');

        expect(await fileProvider.fileExists('@bltmp/todelete.txt')).toBe(false);
        await expect(service.deleteTmpFile('@bltmp/todelete.txt')).resolves.toBeUndefined();
    });

    it('refuses to delete outside @bltmp: another alias, no alias, a climb, a sub-folder', async () => {
        await fileProvider.write('@blfs/protected.txt', 'contents');
        await fileProvider.write('@bltmp/folder/kept.txt', 'contents');

        for (const name of ['@blfs/protected.txt', 'protected.txt', '@bltmp/../fs/protected.txt', '@bltmp/folder/kept.txt']) {
            await expect(service.deleteTmpFile(name)).rejects.toBeInstanceOf(ForbiddenException);
        }

        expect(await fileProvider.fileExists('@blfs/protected.txt')).toBe(true);
        expect(await fileProvider.fileExists('@bltmp/folder/kept.txt')).toBe(true);
    });
});
