# nodejs-resumablejs — Extension

## Extension points

| Where | Member | Use |
|---|---|---|
| routes | the routes of the application | any path, guard, validation, status; another field name for the chunk |
| steps | `chunkExists`, `saveChunk`, `isComplete`, `assemble` | a file received another way: one `saveChunk`, then `assemble` (`src/resumable-service.ts:53-115`) |
| names | `cleanFilename` | the same cleaning for names the application builds (`src/clean-filename.ts:12-18`) |
| storage | the options of the `FileProvider` | `@bltmp` local or S3, another `tempAlias` |
| the refusal | `ResumableError` | the status the application answers (`src/resumable.errors.ts:12-17`) |
| the preview | a route of the application | not in the port |

## Not extensible

| Element | Reason |
|---|---|
| the chunk paths | `buildChunkDir`, `buildChunkPath` private (`src/resumable-service.ts:134-140`); suffix `.part` (`src/resumable.enums.ts:8-10`) |
| the storage | always the temporary system of the `FileProvider` (`src/resumable-service.ts:111`, `:135`) |
| the refusal of `deleteTmpFile` | message fixed (`src/resumable.enums.ts:13-15`) |
| the order of assembly | numeric on the chunk suffix (`src/resumable-service.ts:96-98`, `:149-151`) |
