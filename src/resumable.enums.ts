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

/**
 * The name of the error of Flystorage for a path that climbs out of its filesystem.
 * @deprecated not read any more: `isRefusal` tells it by its class, `PathTraversalDetected` of `@blackcube/fileprovider`.
 */
export enum RefusalCause {
    PATH_TRAVERSAL = 'PathTraversalDetected',
}

/** The extensions of the files previewed as images: a thumbnail, or the image itself — `IMAGE_EXTENSIONS` of the PHP. */
export enum ImageExtension {
    PNG = 'png',
    JPG = 'jpg',
    JPEG = 'jpeg',
    GIF = 'gif',
    WEBP = 'webp',
    AVIF = 'avif',
}

/** The extensions of the files previewed as they are, under the SVG type — `SVG_EXTENSIONS` of the PHP. */
export enum SvgExtension {
    SVG = 'svg',
}

/** The size of a thumbnail when the application sets none, in pixels — the defaults of `ResumableConfig` in the PHP. */
export enum ThumbnailSize {
    WIDTH = 200,
    HEIGHT = 200,
}

/** The types a preview is forced to: an SVG whatever its stored file is told to be, an icon. */
export enum PreviewMimeType {
    SVG = 'image/svg+xml',
    ICON = 'image/png',
}

/** The file type icons: `<extension>.png` in their folder, `file.png` for the others; a preview names one `icon.png`. */
export enum FiletypeIcon {
    DEFAULT = 'file',
    EXTENSION = 'png',
    FILENAME = 'icon.png',
}
