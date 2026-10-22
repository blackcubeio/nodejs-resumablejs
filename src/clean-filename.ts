/**
 * A cleaned file name — `ResumableConfig::cleanFilename` of resumable, identical: the directory climbs removed,
 * everything that is neither a letter, a digit, `_`, `-` nor `.` replaced by `_`. This is what keeps a name sent by the
 * browser inside `@bltmp`.
 */
export function cleanFilename(filename: string): string {
    return filename
        .replace(/\.\.\//gu, '')
        .replace(/\.\.\\/gu, '')
        .replace(/\.\./gu, '')
        .replace(/[^a-z0-9_\-.]+/giu, '_');
}
