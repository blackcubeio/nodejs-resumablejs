# nestjs-resumablejs — Extension

## Extension points

| Where | Member | Use |
|---|---|---|
| routes | the controller of the application | any path, guard, validation, status; another field name for the chunk (`FileInterceptor`) |
| steps | `chunkExists`, `saveChunk`, `isComplete`, `assemble` | a file received another way: one `saveChunk`, then `assemble` (`src/resumable.service.ts:47-109`) |
| names | `cleanFilename` | the same cleaning for names the application builds (`src/clean-filename.ts:6-12`) |
| storage | `FileProviderModule` options | `@bltmp` local or S3, another `tempAlias` |
| the preview | a route of the application | not in the port |

## Not extensible

| Element | Reason |
|---|---|
| the chunk paths | `buildChunkDir`, `buildChunkPath` private (`src/resumable.service.ts:127-133`); suffix `.part` (`src/resumable.enums.ts:2-4`) |
| the storage | always the temporary system of the `FileProvider` (`src/resumable.service.ts:105`, `:128`) |
| the refusal of `deleteTmpFile` | message fixed (`src/resumable.enums.ts:7-9`) |
| the order of assembly | numeric on the chunk suffix (`src/resumable.service.ts:90-92`, `:142-144`) |
