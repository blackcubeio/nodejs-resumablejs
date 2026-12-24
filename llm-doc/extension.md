# nodejs-resumablejs — Extension

## Extension points

| Where | Member | Use |
|---|---|---|
| routes | the routes of the application | any path, guard, validation, status; another field name for the chunk |
| steps | `chunkExists`, `saveChunk`, `isComplete`, `assemble` | a file received another way: one `saveChunk`, then `assemble` (`src/resumable-service.ts:87-149`) |
| names | `cleanFilename` | the same cleaning for names the application builds (`src/clean-filename.ts:12-18`) |
| storage | the options of the `FileProvider` | `@bltmp` local or S3, another `tempAlias` |
| the refusal | `ResumableError` | the status the application answers (`src/resumable.errors.ts:12-17`) |
| the thumbnail | `thumbnailWidth`, `thumbnailHeight` | the size of the box an image covers (`src/resumable-service.ts:35-36`, `:193`) |
| the icons | `filetypeIconAlias` | the folder of the application: `<extension>.png`, `file.png` (`:37`, `:219-224`) |
| the preview | `getPreview(name, original)` | the stream, the type and the name of any stored file, for a route that answers otherwise than `handlePreview` (`:184-202`) |

## Not extensible

| Element | Reason |
|---|---|
| the chunk paths | `buildChunkDir`, `buildChunkPath` private (`src/resumable-service.ts:241-247`); suffix `.part` (`src/resumable.enums.ts:8-10`) |
| the storage | always the temporary system of the `FileProvider` (`src/resumable-service.ts:145`, `:242`) |
| the refusal of `deleteTmpFile` | message fixed (`src/resumable.enums.ts:13-15`) |
| the order of assembly | numeric on the chunk suffix (`src/resumable-service.ts:130-132`, `:264-266`) |
| what is an image, what is an SVG | the extensions of `ImageExtension` and `SvgExtension` (`src/resumable.enums.ts:18-30`) |
| the icons of last resort | the folder of `@blackcube/fileprovider`, after the one of the application (`src/resumable-service.ts:222-223`) |
