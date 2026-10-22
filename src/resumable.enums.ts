/** The suffix of a chunk: `<name>.part<n>`, as in resumable. */
export enum ChunkName {
    Suffix = '.part',
}

/** The detail of a refused deletion — the message of the PHP exception. */
export enum ResumableDetail {
    NotTemporary = 'Can only delete temporary files',
}
