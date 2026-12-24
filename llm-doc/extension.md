# nodejs-resumablejs — Extension

## Extension points

| Where | Member | Use |
|---|---|---|
| routes | the routes of the application | any path, guard, validation, status; another field name for the chunk |
| steps | `chunkExists`, `saveChunk`, `isComplete`, `assemble` | a file received another way: one `saveChunk`, then `assemble` (`src/resumable-service.ts:88-147`) |
| names | `cleanFilename` | the same cleaning for names the application builds (`src/clean-filename.ts:12-18`) |
| storage | the options of the `FileProvider` | `@bltmp` local or S3, another `tempAlias` |
| the refusal | `ResumableError`, `isRefusal` | the status the application answers (`src/resumable.errors.ts:14-34`) |
| the thumbnail | `thumbnailWidth`, `thumbnailHeight` | the size of the box an image covers (`src/resumable-service.ts:36-37`, `:190`) |
| the icons | `filetypeIconAlias` | the folder of the application: `<extension>.png`, `file.png` (`:38`, `:216-221`) |
| the preview | `getPreview(name, original)` | the stream, the type and the name of any stored file, for a route that answers otherwise than `handlePreview` (`:181-199`) |

## Not extensible

| Element | Reason |
|---|---|
| the chunk paths | `buildChunkDir`, `buildChunkPath` private (`src/resumable-service.ts:238-244`); suffix `.part` (`src/resumable.enums.ts:8-10`) |
| the storage | always the temporary system of the `FileProvider` (`src/resumable-service.ts:143`, `:239`) |
| the refusal of `deleteTmpFile` | message fixed (`src/resumable.enums.ts:13-15`) |
| the cast of the numbers | `(int)` of the PHP (`src/resumable-service.ts:251-253`) |
| the order of assembly | the natural order of the names of the chunks, `phpNatsort` (`:124-130`) |
| what is an image, what is an SVG | the extensions of `ImageExtension` and `SvgExtension` (`src/resumable.enums.ts:26-38`) |
| the icons of last resort | the folder of `@blackcube/fileprovider`, after the one of the application (`src/resumable-service.ts:219-220`) |
